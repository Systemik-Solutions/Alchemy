import { readdirSync, readFileSync } from 'node:fs'
import { readContent, readSections } from '../src/sections.js'

// Catch invalid editor input before GitHub Pages replaces the working site.
const content = new URL('../src/content/', import.meta.url)
const files = Object.fromEntries(readdirSync(content)
  .filter(name => name.endsWith('.html'))
  .map(name => [`./content/${name}`, readFileSync(new URL(encodeURIComponent(name), content), 'utf8')]))
readContent(files, 'intro')
export const sections = readSections(files)
console.log(`Validated ${sections.length} exhibition sections.`)
