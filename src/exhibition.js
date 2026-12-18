import DOMPurify from 'dompurify'
import { readContent, readSections } from './sections.js'

const contentFiles = import.meta.glob('./content/*.html', {
  eager: true,
  query: '?raw',
  import: 'default',
})

function sanitize(content) {
  return {
    ...content,
    html: DOMPurify.sanitize(content.html, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'form'],
      FORBID_ATTR: ['style'],
    }),
  }
}

export const introduction = sanitize(readContent(contentFiles, 'intro'))
export const exhibit = readSections(contentFiles).map(sanitize)
