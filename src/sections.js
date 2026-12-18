import { parse } from 'yaml'
import { publicationUrl } from './publication.js'

// The 11 original files line up with fixed positions in the 4346px panorama.
// Panel label, touch width, outline x, outline width, artwork height.
const panorama = [
  ['Panels 1–2', 412, 3930, 416, 1493],
  ['Panels 3–4', 444, 3484, 474, 1427],
  ['Panels 5–6', 440, 3042, 462, 1477],
  ['Panels 7–8', 440, 2588, 467, 1454],
  ['Panel 9', 437, 2183, 439, 1446],
  ['Panel 10', 219, 1954, 241, 1499],
  ['Panels 11–12', 426, 1512, 462, 1543],
  ['Panels 13–14', 443, 1066, 467, 1553],
  ['Panels 15–16', 433, 638, 453, 1569],
  ['Panel 17', 339, 300, 349, 1569],
  ['Panel 18', 313, -7, 349, 1572],
]

export const stripColumns = panorama.map(([, width]) => `${width}fr`).reverse().join(' ')
const frames = new Map(panorama.map(([panels, , x, width, artHeight], index) => {
  const file = `${String(index + 1).padStart(2, '0')}.html`
  const outline = { left: `${x / 4346 * 100}%`, width: `${width / 4346 * 100}%` }
  return [file, { panels, column: panorama.length - index, outline, artHeight }]
}))

export function readContent(files, file) {
  const content = files[`./content/${file}`] ?? ''
  const fields = content.match(/^\s*<!--\s*\r?\n([\s\S]*?)\r?\n-->\s*([\s\S]*)$/)
  try {
    const data = fields ? parse(fields[1]) : {}
    return { ...data, html: fields?.[2] ?? content }
  } catch (error) {
    throw new Error(`${file} — ${error.message}`)
  }
}

function manifestLink(value, field) {
  try {
    return publicationUrl(value)
  } catch {
    throw new Error(`slides.yml — ${field} needs a public HTTPS image-set or manifest URL`)
  }
}

function picture(slide, defaultManifest) {
  const { file, manifest, page, canvas } = slide
  const unknown = Object.keys(slide).find(key => !['file', 'manifest', 'page', 'canvas'].includes(key))
  if (unknown) throw new Error(`slides.yml — unknown field "${unknown}" for ${file}`)
  const source = manifest ? manifestLink(manifest, file) : defaultManifest
  const id = String(canvas ?? '').trim()
  if (page != null && page !== '') {
    if (id) throw new Error(`slides.yml — choose either page or canvas for ${file}`)
    if (!/^\d+$/.test(page) || !Number.isSafeInteger(Number(page)) || Number(page) < 1) {
      throw new Error(`slides.yml — use a whole page number starting at 1 for ${file}`)
    }
  }
  return id ? { manifest: source, canvas: id } : { manifest: source, page: Number(page) || 1 }
}

export function readSections(files, source, warn = () => {}) {
  let config
  try {
    config = parse(source)
  } catch (error) {
    throw new Error(`slides.yml — ${error.message}`)
  }
  if (!Array.isArray(config?.slides)) throw new Error('slides.yml — expected a list of slides')
  const defaultManifest = manifestLink(config.defaultManifest, 'defaultManifest')
  const directories = new Map([[defaultManifest, '']])
  const names = new Set()
  const sections = []
  for (const [index, slide] of config.slides.entries()) {
    const file = slide?.file
    if (typeof file !== 'string' || !/^[^/\\]+\.html$/.test(file) || file === 'intro.html') {
      throw new Error(`slides.yml — entry ${index + 1} needs a slide filename such as 12.html`)
    }
    if (names.has(file)) throw new Error(`slides.yml — duplicate filename ${file}`)
    names.add(file)
    const image = picture(slide, defaultManifest)

    // Editors can commit the list first. Do not create a thumbnail, viewer or
    // offline download for this entry until the HTML arrives.
    if (!files[`./content/${file}`]?.trim()) {
      warn(`slides.yml — waiting for src/content/${file}. Skipping this slide for now.`)
      continue
    }

    const id = String(index + 1).padStart(2, '0')
    if (!directories.has(image.manifest)) directories.set(image.manifest, id)
    const content = readContent(files, file)
    const frame = frames.get(file)
    const panels = content.panels || frame?.panels || ''
    const alchemy = image.manifest === defaultManifest
    sections.push({
      id, file, ...frame, panels, ...image, alchemy,
      directory: directories.get(image.manifest),
      title: content.title || panels || `Section ${id}`,
      html: content.html,
      credit: content.credit || (alchemy ? '© Wendy Whiteley/Copyright Agency' : ''),
    })
  }
  if (!sections.length) throw new Error('slides.yml — no listed slide has matching HTML content')
  return sections
}

export function canvasFor(section, manifest) {
  if (!manifest) return
  if (!section.canvas) return manifest.items[section.page - 1]
  return manifest.items.find(item => item.id === section.canvas ||
    item.id?.replace(/\/$/, '').split('/').at(-1) === section.canvas)
}
