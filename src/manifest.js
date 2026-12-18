import { shallowReactive } from 'vue'
import DOMPurify from 'dompurify'
import { TemplateManager } from 'glycerine-viewer'
import { api, glycerineId, resolveImageUrl } from './publication.js'
import { canvasFor } from './sections.js'

const offline = import.meta.env.MODE === 'kiosk'
const publications = new Map()

// Several sections can point at the same manifest. Share the request and
// retry state, while keeping failures in other publications independent.
export function publicationFor({ manifest, directory }) {
  if (publications.has(manifest)) return publications.get(manifest)
  const path = directory ? `${directory}/manifest.json` : 'manifest.json'
  const source = offline ? new URL(`./iiif/${path}`, document.baseURI) : manifest
  const publication = shallowReactive({
    data: null,
    status: 'idle',
    async load() {
      if (publication.status === 'loading' || publication.data) return
      publication.status = 'loading'
      try {
        const data = await loadPublication(source)
        await prepareAnnotations(data, source)
        publication.data = data
        publication.status = 'ready'
      } catch (error) {
        publication.status = 'error'
        console.warn(`Could not load ${source}`, error)
      }
    },
  })
  publications.set(manifest, publication)
  return publication
}

async function readJson(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(25000) })
  if (!response.ok) throw new Error(`IIIF request returned ${response.status} for ${url}`)
  return response.json()
}

function prepareBody(body, source) {
  if (body?.type !== 'TextualBody' || body.format !== 'text/html') return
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

export function painting(canvas) {
  return canvas?.items?.[0]?.items?.[0]?.body
}

export function thumbnailFor(section) {
  const manifest = section.publication.data
  const canvas = canvasFor(section, manifest)
  const image = painting(canvas)
  if (!image?.id || offline) return image?.id
  const thumb = canvas.thumbnail?.[0] ?? (manifest.items.length === 1 ? manifest.thumbnail?.[0] : null)
  if (thumb?.id) return resolveImageUrl(thumb.id)
  const service = image.service?.[0]
  const base = service?.id ?? service?.['@id']
  // Size the short edge so a landscape painting stays sharp after cropping.
  const size = image.width > image.height ? ',240' : '300,'
  return base ? `${base}/full/${size}/0/default.jpg` : image.id
}

async function loadPublication(source) {
  const manifest = await readJson(source)
  if (manifest.type !== 'Manifest' || !Array.isArray(manifest.items) || !manifest.items.length) {
    throw new Error('Expected a IIIF Presentation 3 manifest with image canvases')
  }

  for (const image of [...manifest.items.map(painting), ...(manifest.thumbnail ?? [])]) {
    if (!image?.id) continue
    image.id = offline ? new URL(image.id, source).href : resolveImageUrl(image.id)
    for (const service of image.service ?? []) {
      if (service.id) service.id = resolveImageUrl(service.id)
      if (service['@id']) service['@id'] = resolveImageUrl(service['@id'])
    }
  }

  return manifest
}

async function prepareAnnotations(manifest, source) {
  const pages = manifest.items.flatMap(canvas => canvas.annotations ?? [])
  const collections = new Map()
  const templates = new Map()
  for (const page of pages) {
    const collection = page.partOf
    const setId = glycerineId(collection?.id, 'annotation-sets')
    if (!offline && setId && !collection.first && !collections.has(collection.id)) {
      collections.set(collection.id, readJson(`${api}/annotation-sets/${setId}`))
    }
    for (const annotation of page.items ?? []) {
      const id = glycerineId(annotation.generator, 'annotation-template')
      if (offline && typeof annotation.generator === 'string' && annotation.generator.startsWith('./templates/')) {
        annotation.generator = new URL(annotation.generator, source).href
        templates.set(annotation.generator, annotation.generator)
      } else if (id && !offline) {
        templates.set(annotation.generator, `${api}/annotation-template/${id}`)
      } else {
        // A generic IIIF generator describes software, not a Glycerine template.
        delete annotation.generator
      }
      const bodies = Array.isArray(annotation.body) ? annotation.body : [annotation.body]
      for (const body of bodies) prepareBody(body, source)
    }
  }

  await Promise.all([
    ...pages.map(async page => {
      const collection = collections.get(page.partOf?.id)
      if (collection) page.partOf = await collection
    }),
    ...Array.from(templates, async ([id, url]) => {
      if (TemplateManager.hasTemplate(id)) return
      const template = await readJson(url)
      TemplateManager.addTemplate({ ...template, id })
    }),
  ])
}
