import DOMPurify from 'dompurify'
import { parse } from 'yaml'

const contentFiles = import.meta.glob('./content/*.html', {
  eager: true,
  query: '?raw',
  import: 'default',
})

// From right to left. Each touch area is contiguous, but Figma's blue
// outlines overlap their neighbours. Units are from the 4346px wireframe.
// Panel label, touch width, canvas, outline x, outline width, artwork height.
const sections = [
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

function readContent(id) {
  const content = contentFiles[`./content/${id}.html`]
  const fields = content?.match(/^\s*<!--\s*\r?\n([\s\S]*?)\r?\n-->\s*([\s\S]*)$/)
  const metadata = fields ? parse(fields[1]) : {}
  return {
    title: metadata?.title,
    panels: metadata?.panels,
    html: DOMPurify.sanitize(fields?.[2] ?? content ?? '', {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'form'],
      FORBID_ATTR: ['style'],
    }),
  }
}

export const introduction = readContent('intro')

export const exhibit = sections.map(([panels, width, canvas, x, outlineWidth, artHeight], index) => {
  const id = String(index + 1).padStart(2, '0')
  const content = readContent(id)
  const outline = { left: `${x / 4346 * 100}%`, width: `${outlineWidth / 4346 * 100}%` }
  return { id, width, canvas, outline, artHeight, ...content, title: content.title || panels, panels: content.panels || panels }
})
