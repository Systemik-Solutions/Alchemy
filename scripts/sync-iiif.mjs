import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { api, glycerineId, resolveImageUrl } from '../src/publication.js';
import { sections } from './read-sections.mjs';

const buildDirectory = fileURLToPath(new URL('../dist/', import.meta.url));
const output = join(buildDirectory, 'iiif');

const imageExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

async function request(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (response.ok) return response;
      throw new Error(`${response.status} ${response.statusText}`);
    } catch (error) {
      if (attempt === 3) throw new Error(`Could not download ${url}: ${error.message}`, { cause: error });
    }
  }
}

async function readJson(url) {
  return (await request(url)).json();
}

async function saveImage(stage, url, name) {
  const response = await request(resolveImageUrl(url.replaceAll('&amp;', '&')));
  const contentType = response.headers.get('content-type')?.split(';')[0];
  const extension = imageExtensions[contentType];
  if (!extension) throw new Error(`Expected an image at ${url}, received ${contentType}`);
  const path = `images/${name}${extension}`;
  await writeFile(join(stage, path), Buffer.from(await response.arrayBuffer()));
  return `./${path}`;
}

async function inlineResources(stage, manifest) {
  const templates = new Map();
  const collections = new Map();
  const supportingImages = new Map();
  const omittedImages = new Set();
  let annotationCount = 0;
  let videoCount = 0;

  async function localizeMarkup(html) {
    const images = [...html.matchAll(/(<img\b[^>]*?\s+src\s*=\s*)(["'])(https?:\/\/[^"']+)\2([^>]*>)/gi)];
    for (const [tag, prefix, quote, url, suffix] of images) {
      if (!supportingImages.has(url)) {
        const hash = createHash('sha256').update(url).digest('hex').slice(0, 12);
        supportingImages.set(url, saveImage(stage, url, `note-${hash}`).catch(() => null));
      }
      const path = await supportingImages.get(url);
      if (!path) omittedImages.add(url);
      html = html.replace(tag, path ? `${prefix}${quote}${path}${quote}${suffix}` : '<p>Supporting image unavailable in this edition.</p>');
    }

    // A hosted video cannot be included in the offline bundle as a watch-page URL.
    return html.replace(/<video\b[^>]*?\s+src\s*=\s*(["'])(https?:\/\/[^"']+)\1[^>]*>[\s\S]*?<\/video>/gi, (_, quote, url) => {
      videoCount += 1;
      return `<p><a href=${quote}${url}${quote}>Open the original video online</a></p>`;
    });
  }

  const thumbnail = manifest.thumbnail?.[0];
  if (thumbnail?.id) {
    thumbnail.id = await saveImage(stage, thumbnail.id, 'overview-thumbnail');
    delete thumbnail.service;
  }

  await Promise.all(manifest.items.map(async (canvas, index) => {
    const image = canvas.items?.[0]?.items?.[0]?.body;
    if (!image?.id) throw new Error(`Missing painting image on canvas ${canvas.id}`);
    // Remote canvas IDs can repeat across collections or contain unsafe path characters.
    image.id = await saveImage(stage, image.id, `canvas-${index + 1}`);
    delete image.service;

    for (const page of canvas.annotations ?? []) {
      const collectionId = glycerineId(page.partOf?.id, 'annotation-sets');
      if (collectionId && !page.partOf.first) {
        if (!collections.has(collectionId)) {
          collections.set(collectionId, readJson(`${api}/annotation-sets/${collectionId}`));
        }
        page.partOf = await collections.get(collectionId);
      }

      for (const annotation of page.items ?? []) {
        annotationCount += 1;
        const templateId = glycerineId(annotation.generator, 'annotation-template');
        if (templateId) {
          const templatePath = `templates/${templateId}.json`;
          if (!templates.has(templateId)) {
            const task = readJson(`${api}/annotation-template/${templateId}`)
              .then((template) => writeFile(join(stage, templatePath), JSON.stringify(template, null, 2) + '\n'));
            templates.set(templateId, task);
          }
          await templates.get(templateId);
          annotation.generator = `./${templatePath}`;
        }

        const bodies = Array.isArray(annotation.body) ? annotation.body : [annotation.body];
        for (const body of bodies) {
          if (body?.type === 'TextualBody' && body.format === 'text/html') {
            body.value = await localizeMarkup(body.value);
          }
        }
      }
    }
  }));

  return { annotationCount, supportingImages: supportingImages.size, omittedImages: [...omittedImages], videoCount };
}

async function exportPublication(directory, url) {
  const manifest = await readJson(url);
  if (manifest.type !== 'Manifest' || !Array.isArray(manifest.items) || !manifest.items.length) {
    throw new Error(`No IIIF canvases in ${url}`);
  }
  await Promise.all(['images', 'templates'].map((name) => mkdir(join(directory, name), { recursive: true })));
  const report = await inlineResources(directory, manifest);
  await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Exported ${manifest.items.length} canvases and ${report.annotationCount} annotations.`);
  console.log(`Bundled ${report.supportingImages - report.omittedImages.length} supporting images.`);
  if (report.videoCount) console.log(`Converted ${report.videoCount} hosted video embed(s) into source links.`);
  if (report.omittedImages.length) console.warn('Unavailable supporting images:', report.omittedImages);
}

// Keep the original manifest at iiif/manifest.json. Each extra publication
// gets its own folder shared by every section that uses the same URL.
const publications = new Map(sections.map(({ manifest, directory }) => [manifest, directory]));
await mkdir(buildDirectory, { recursive: true });
const stage = await mkdtemp(join(buildDirectory, '.iiif-stage-'));
const previous = `${stage}-previous`;
try {
  for (const [url, directory] of publications) {
    if (!/^\d*$/.test(directory)) throw new Error(`Invalid section directory: ${directory}`);
    await exportPublication(join(stage, directory), url);
  }

  let hasPrevious = false;
  try {
    await rename(output, previous);
    hasPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(stage, output);
  } catch (error) {
    if (hasPrevious) await rename(previous, output);
    throw error;
  }
  if (hasPrevious) await rm(previous, { recursive: true, force: true });
} finally {
  await rm(stage, { recursive: true, force: true });
}
