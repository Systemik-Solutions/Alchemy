import DOMPurify from 'dompurify'
import { TemplateManager } from 'glycerine-viewer'
import { api, manifestUrl, resolveImageUrl } from './publication.js'

const offline = import.meta.env.MODE === 'kiosk'
const source = offline ? new URL('./iiif/manifest.json', document.baseURI) : manifestUrl

async function readJson(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(25000) })
  if (!response.ok) throw new Error(`IIIF request returned ${response.status} for ${url}`)
  return response.json()
}

function prepareBody(body) {
  if (body.type !== 'TextualBody' || body.format !== 'text/html') return
  const html = DOMPurify.sanitize(body.value, {
    RETURN_DOM: true,
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form'],
    FORBID_ATTR: ['style', 'srcset'],
  })
  for (const image of html.querySelectorAll('img[src]')) {
    const src = image.getAttribute('src')
    image.src = offline ? new URL(src, source).href : resolveImageUrl(src)
  }
  // A YouTube watch URL in this publication is a web page, not a video stream.
  for (const video of html.querySelectorAll('video[src^="https://www.youtube.com/watch"]')) {
    const link = document.createElement('a')
    link.href = video.src
    link.textContent = 'Open the original video online'
    video.replaceWith(link)
  }
  body.value = html.innerHTML
}

export async function loadPublication() {
  const manifest = await readJson(source)
  if (manifest.type !== 'Manifest' || !Array.isArray(manifest.items) || !manifest.items.length) {
    throw new Error('Missing IIIF canvases')
  }

  const images = manifest.items.map(canvas => canvas.items?.[0]?.items?.[0]?.body)
  for (const image of [...images, ...(manifest.thumbnail ?? [])]) {
    if (!image?.id) continue
    image.id = offline ? new URL(image.id, source).href : resolveImageUrl(image.id)
    for (const service of image.service ?? []) service.id = resolveImageUrl(service.id)
  }

  return manifest
}

export async function prepareAnnotations(manifest) {
  // Several panels reuse the same sets and templates. Resolve each once, in
  // parallel, before handing a single panel to the viewer.
  const pages = manifest.items.flatMap(canvas => canvas.annotations ?? [])
  const collections = new Map()
  const templates = new Set()
  for (const page of pages) {
    const collection = page.partOf
    if (!offline && collection?.id && !collection.first && !collections.has(collection.id)) {
      collections.set(collection.id, readJson(`${api}/annotation-sets/${collection.id.split('/').at(-1)}`))
    }
    for (const annotation of page.items ?? []) {
      if (annotation.generator) {
        if (offline) annotation.generator = new URL(annotation.generator, source).href
        templates.add(annotation.generator)
      }
      for (const body of annotation.body ?? []) prepareBody(body)
    }
  }

  await Promise.all([
    ...pages.map(async page => {
      const collection = collections.get(page.partOf?.id)
      if (collection) page.partOf = await collection
    }),
    ...Array.from(templates, async id => {
      if (TemplateManager.hasTemplate(id)) return
      const template = await readJson(offline ? id : `${api}/annotation-template/${id.split('/').at(-1)}`)
      TemplateManager.addTemplate({ ...template, id })
    }),
  ])
}
