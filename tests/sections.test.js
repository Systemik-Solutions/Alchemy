import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { canvasFor, readSections } from '../src/sections.js'

const example = readFileSync(new URL('../examples/section.html', import.meta.url), 'utf8')
const manifestUrl = 'https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications/image-sets/abc/manifest'
const other = 'https://museum.example/art/manifest.json'
const manifest = { items: [{ id: 'https://museum.example/first' }, { id: 'https://museum.example/40990' }] }
const files = {
  './content/01.html': '<p>Original</p>',
  './content/02.html': '<p>Next</p>',
  './content/intro.html': '<p>Start</p>',
}
const list = `defaultManifest: "${manifestUrl}"
slides:
  - file: 01.html
    canvas: "40985"
  - file: 02.html
    canvas: "43126"
`

test('edit the list first, then add HTML without exposing an empty slide', () => {
  const updated = list + `  - file: 12.html
    manifest: "${other}"
    page: 2
`
  const original = readSections(files, list)
  const warnings = []
  assert.deepEqual(readSections(files, updated, text => warnings.push(text)), original)
  assert.match(warnings[0], /12\.html/)
  const content = { ...files, './content/12.html': example }
  assert.deepEqual(readSections(content, list), original)
  const slides = readSections(content, updated)
  assert.deepEqual(slides.slice(0, 2), original)
  const extra = slides.at(-1)
  assert.equal(extra.file, '12.html')
  assert.equal(extra.manifest, other)
  assert.equal(extra.title, 'Alchemy in full')
  assert.match(extra.html, /complete painting/)
  assert.equal(extra.outline, undefined)
  assert.equal(canvasFor(extra, manifest), manifest.items[1])
})

test('additional pictures follow list order and share publications, including in the kiosk build', () => {
  const updated = list + `  - file: study.html
    manifest: "${other}"
  - file: 12.html
    manifest: "${other}"
    canvas: "https://museum.example/40990"
  - file: 13.html
    manifest: "https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications/image-sets/abc"
  - file: 14.html
    canvas: 40990
`
  const [first, second, third, fourth] = readSections({
    ...files,
    './content/12.html': '<p>Second picture</p>',
    './content/study.html': '<!--\ncredit: "Museum"\n-->\n<p>Study</p>',
    './content/13.html': example,
    './content/14.html': example,
  }, updated).slice(2)
  assert.equal(first.file, 'study.html')
  assert.equal(first.credit, 'Museum')
  assert.equal(second.credit, '')
  assert.equal(third.manifest, manifestUrl)
  assert.equal(fourth.manifest, manifestUrl)
  assert.deepEqual([first, second, third, fourth].map(s => s.directory), ['03', '03', '', ''])
  assert.equal(canvasFor(first, manifest), manifest.items[0])
  assert.equal(canvasFor(second, manifest), manifest.items[1])
  assert.equal(canvasFor(fourth, manifest), manifest.items[1])
  assert.equal(canvasFor({ page: 3 }, manifest), undefined)
})

test('the list controls image selection and the original panorama keeps its alignment', () => {
  const [original, second] = readSections(files, list)
  assert.equal(original.canvas, '40985')
  const [remaining] = readSections({
    './content/02.html': '<!--\nmanifest: "https://ignored.example/manifest"\npage: 2\n-->\n<p>Text</p>',
  }, list)
  assert.equal(remaining.column, second.column)
  assert.deepEqual(remaining.outline, second.outline)
  assert.equal(remaining.manifest, manifestUrl)
  assert.equal(remaining.canvas, '43126')
})

test('the build reports invalid entries even before the HTML is created', () => {
  for (const field of ['page: 0', 'page: 1.5', 'page: 1\n    canvas: 40990', 'manifest: "javascript:void(0)"', 'manfiest: typo']) {
    assert.throws(() => readSections(files, list + `  - file: 12.html\n    ${field}`), /slides\.yml.*12\.html/)
  }
  for (const file of ['01.html', '../outside.html', 'intro.html', 'missing-extension']) {
    assert.throws(() => readSections(files, list + `  - file: ${file}`), /slides\.yml/)
  }
  assert.throws(() => readSections(files, 'slides: ['), /slides\.yml/)
})
