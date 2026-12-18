import { parse } from 'yaml'
import { manifestUrl, publicationUrl } from './publication.js'

// From right to left. Each touch area is contiguous, but Figma's blue
// outlines overlap their neighbours. Units are from the 4346px wireframe.
// Panel label, touch width, canvas, outline x, outline width, artwork height.
const panorama = [
  ['Panels 1–2', 412, '40985', 3930, 416, 1493],
  ['Panels 3–4', 444, '43126', 3484, 474, 1427],
  ['Panels 5–6', 440, '40987', 3042, 462, 1477],
  ['Panels 7–8', 440, '40988', 2588, 467, 1454],
  ['Panel 9', 437, '40989', 2183, 439, 1446],
  ['Panel 10', 219, '40990', 1954, 241, 1499],
  ['Panels 11–12', 426, '40991', 1512, 462, 1543],
  ['Panels 13–14', 443, '40992', 1066, 467, 1553],
  ['Panels 15–16', 433, '40993', 638, 453, 1569],
  ['Panel 17', 339, '40994', 300, 349, 1569],
  ['Panel 18', 313, '40995', -7, 349, 1572],
]

export function readContent(files, name) {
  const content = files[`./content/${name}.html`] ?? ''
  const fields = content.match(/^\s*<!--\s*\r?\n([\s\S]*?)\r?\n-->\s*([\s\S]*)$/)
  try {
    const data = fields ? parse(fields[1]) : {}
    return { ...data, html: fields?.[2] ?? content }
  } catch (error) {
    throw new Error(`${name}.html — ${error.message}`)
  }
}

function picture(name, content, defaultCanvas) {
  try {
    if (!defaultCanvas && !content.manifest && !content.canvas && content.page == null) {
      throw new Error('Add a manifest URL or select a page of the Alchemy manifest')
    }
    const manifest = content.manifest ? publicationUrl(content.manifest) : manifestUrl
    const page = content.page == null || content.page === '' ? undefined : Number(content.page)
    if (page != null && (!Number.isSafeInteger(page) || page < 1)) {
      throw new Error('The page number must be a whole number starting at 1')
    }
    const canvas = String(content.canvas ?? '').trim()
    if (canvas && page) throw new Error('Choose either page or canvas')
    if (canvas) return { manifest, canvas }
    if (!page && defaultCanvas && manifest === manifestUrl) return { manifest, canvas: defaultCanvas }
    return { manifest, page: page ?? 1 }
  } catch (error) {
    throw new Error(`${name}.html — ${error.message}`)
  }
}

export function readSections(files) {
  // Only the painted panorama needs fixed geometry. Every other content file
  // gets a separate thumbnail, without changing the original touch targets.
  const names = new Set(Object.keys(files).map(path => path.split('/').pop().slice(0, -5)))
  names.delete('intro')
  const directories = new Map([[manifestUrl, '']])
  function section(name, number, defaultLabel, defaultCanvas) {
    const id = String(number).padStart(2, '0')
    const content = readContent(files, name)
    const image = picture(name, content, defaultCanvas)
    if (!directories.has(image.manifest)) directories.set(image.manifest, id)
    const panels = content.panels || defaultLabel || ''
    const alchemy = image.manifest === manifestUrl
    return {
      id, panels, ...image, alchemy,
      directory: directories.get(image.manifest),
      title: content.title || panels || `Section ${id}`,
      html: content.html,
      credit: content.credit || (alchemy ? '© Wendy Whiteley/Copyright Agency' : ''),
    }
  }

  const sections = panorama.map(([label, width, canvas, x, outlineWidth, artHeight], index) => {
    const name = String(index + 1).padStart(2, '0')
    names.delete(name)
    const outline = { left: `${x / 4346 * 100}%`, width: `${outlineWidth / 4346 * 100}%` }
    return { ...section(name, index + 1, label, canvas), width, outline, artHeight }
  })

  // Pages CMS can also create a title-based filename. List those after the
  // numbered files, with an automatic display number.
  let last = panorama.length
  const numbered = [...names].filter(name => /^\d+$/.test(name)).sort((a, b) => a - b)
  for (const name of numbered) {
    const number = Number(name)
    if (number <= last || !Number.isSafeInteger(number)) throw new Error(`Invalid or duplicate section number in ${name}.html`)
    last = number
    sections.push(section(name, number))
    names.delete(name)
  }
  for (const name of [...names].sort()) sections.push(section(name, ++last))
  return sections
}

export function canvasFor(section, manifest) {
  if (!manifest) return
  if (!section.canvas) return manifest.items[section.page - 1]
  return manifest.items.find(item => item.id === section.canvas ||
    item.id?.replace(/\/$/, '').split('/').at(-1) === section.canvas)
}
