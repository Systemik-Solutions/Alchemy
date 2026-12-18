import DOMPurify from 'dompurify'
import slides from './content/slides.yml?raw'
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

export const introduction = sanitize(readContent(contentFiles, 'intro.html'))
export const exhibit = readSections(contentFiles, slides).map(sanitize)
