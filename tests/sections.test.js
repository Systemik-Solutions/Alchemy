import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { manifestUrl } from '../src/publication.js'
import { canvasFor, readSections } from '../src/sections.js'

const example = readFileSync(new URL('../examples/section.html', import.meta.url), 'utf8')
const slide = fields => `<!--\ntitle: "A picture"\n${fields}\n-->\n<p>Text</p>`
const other = 'manifest: "https://museum.example/art/manifest.json"'
const manifest = { items: [{ id: 'https://museum.example/first' }, { id: 'https://museum.example/40990' }] }

test('a single new HTML file adds a picture without changing the 11 touch targets', () => {
  const sections = readSections({ './content/12.html': example, './content/intro.html': '<p>Start</p>' })
  assert.equal(sections.length, 12)
  assert.deepEqual(sections.slice(0, 11), readSections({}))
  assert.equal(sections[0].canvas, '40985')
  const extra = sections.at(-1)
  assert.equal(extra.id, '12')
  assert.equal(extra.manifest, manifestUrl)
  assert.equal(extra.title, 'Alchemy in full')
  assert.match(extra.html, /complete painting/)
  assert.equal(extra.outline, undefined)
  assert.equal(canvasFor(extra, manifest), manifest.items[0])
})

test('order is numeric, each manifest is shared and each section selects its own canvas', () => {
  const [first, second, third, named] = readSections({
    './content/100.html': slide('canvas: 40990'),
    './content/13.html': slide(`${other}\ncanvas: "https://museum.example/first"`),
    './content/12.html': slide(`${other}\npage: 2\ncredit: "Museum"`),
    './content/new-picture.html': slide(other),
  }).slice(11)
  assert.deepEqual([first, second, third, named].map(s => s.id), ['12', '13', '100', '101'])
  assert.deepEqual([first, second, third, named].map(s => s.directory), ['12', '12', '', '12'])
  assert.equal(first.credit, 'Museum')
  assert.equal(second.credit, '')
  assert.equal(third.manifest, manifestUrl)
  assert.equal(canvasFor(first, manifest), manifest.items[1])
  assert.equal(canvasFor(second, manifest), manifest.items[0])
  assert.equal(canvasFor(third, manifest), manifest.items[1])
  assert.equal(canvasFor({ page: 3 }, manifest), undefined)
})

test('invalid section metadata identifies the file before deployment', () => {
  for (const fields of ['page: 0', 'page: 1.5', 'page: 1\ncanvas: 40990', 'manifest: "javascript:void(0)"', 'manifest: "bad', '']) {
    assert.throws(() => readSections({ './content/12.html': slide(fields) }), /12\.html/)
  }
})
