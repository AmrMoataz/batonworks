import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { LOOKS } from './rules.js'
import { fakeLooks } from './fake-looks.js'
import { drawingProblem, looksProblem, pickLook, planProblem, startPages, systemProblem } from './start.js'

const write = (files) => { for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) } }
const read = (file) => readFileSync(file, 'utf8')
const face = (look) => `@font-face { font-family: ${look}; src: url(../fonts/${look}-latin-wght-normal.woff2) }\n`

beforeEach(() => {
  process.chdir(mkdtempSync(join(tmpdir(), 'start-')))
  const looks = fakeLooks({ screen: 'borrow/items', spec: 'BOR-1.1' })
  for (const l of LOOKS) looks[`design/looks/${l}/tokens.css`] = face(l) + looks[`design/looks/${l}/tokens.css`].replace('sans-serif', `${l}, sans-serif`)
  write({
    'product/plan.md': '# Plan\n\n## Main screen\n\nItems.\n',
    'features.json': '{ "borrow": { "code": "BOR", "owner": "A", "login": "a", "uses": ["items"] }, "lend": { "code": "LEN", "owner": "B", "login": "b", "uses": [] } }',
    'agreements/items.json': '{ "from": "lend" }',
    'openspec/changes/v1-borrow/specs/borrow/ask/spec.md': '## ADDED Requirements\n### Requirement: BOR-1 Ask\n#### Scenario: BOR-1.1 Asking\n', 'openspec/changes/v1-lend/specs/lend/items/spec.md': '',
    'design/looks/references.md': LOOKS.map((l) => `## ${l}\n\n| Inspo | about ${l} |\n`).join('\n'),
    'design/looks/assets/photo.png': 'a photo',
    ...looks,
  })
  for (const l of LOOKS) write({ [`design/looks/fonts/${l}-latin-wght-normal.woff2`]: l, [`design/looks/fonts/${l}-LICENSE.txt`]: '' })
})

test('a plan and looks that fit together are fine', () => { assert.equal(planProblem(), undefined); assert.equal(looksProblem(), undefined) })

test('a plan that does not fit together is refused', () => {
  const before = readFileSync('features.json', 'utf8'); writeFileSync('features.json', before.replace('LEN', 'BOR')); assert.match(planProblem(), /its own "code"/); writeFileSync('features.json', before)
  write({ 'agreements/items.json': '{ "from": "borrow" }' }); assert.match(planProblem(), /its own agreement/)
  rmSync('agreements/items.json'); assert.match(planProblem(), /agreements\/items\.json is missing/)
  write({ 'agreements/items.json': '{ "from": "lend" }', 'openspec/changes/v1-extra/specs/extra/a/spec.md': '' }); assert.match(planProblem(), /not in features\.json/)
  rmSync('openspec/changes/v1-extra', { recursive: true })
  write({ 'openspec/changes/v1-lend/specs/borrow/a/spec.md': '' }); assert.match(planProblem(), /and no other/)
})

test('a look that can not become the real one is refused', () => {
  const refuses = (file, change, why) => { const f = `design/looks/${file}`, before = read(f); writeFileSync(f, change(before)); assert.match(looksProblem() ?? 'nothing is wrong', why); writeFileSync(f, before) }
  const swap = (a, b) => (text) => { assert.ok(text.includes(a)); return text.replace(a, b) }
  refuses('page.html', swap('borrow/items', 'nobody/items'), /feature from features\.json/)
  refuses('page.html', swap('BOR-1.1', 'BOR-9.9'), /BOR-9\.9, which is not in the spec/)
  refuses('page.html', swap('tokens.css', 'look-a/tokens.css'), /must link tokens\.css, and nothing else/)
  refuses('page.jsx', swap('<h1>', '<h1 style={{ color: "red" }}><img src="https://x.test/a.png" />'), /another website/)
  refuses('page.jsx', swap("from 'parts'", "from './look-a/parts/logo'"), /It can use/)
  refuses('look-c/tokens.css', swap('--soft', '--other'), /look-c\/tokens\.css does not set --soft/)
  refuses('look-c/tokens.css', swap('look-c-latin', 'other-latin'), /which does not exist/)
  refuses('look-b/parts/button.css', swap('var(--accent)', '#e01'), /a colour of its own \(#e01\)/)
  refuses('look-b/parts/logo.jsx', swap('<div', '<svg fill="#fff" /><div'), /a colour of its own/)
  refuses('look-b/parts/button.css', swap('var(--accent)', 'var(--only-here)'), /--only-here, which is not in the tokens\.css of every look/)
  refuses('look-b/parts/button.css', swap('var(--accent)', 'url(../../assets/none.png)'), /which does not exist/)
  refuses('look-b/parts/button.jsx', swap('// Button: a fake one', '// a button'), /must start with a line/)
  refuses('look-b/parts/button.jsx', swap('export const examples', 'const examples'), /no "export const examples"/)
  refuses('look-b/parts/button.jsx', swap('export const Button', 'export const Knob'), /do not have the same parts/)
  refuses('look-b/parts/button.jsx', swap("import './button.css'", "import './button.css'\nimport x from 'lodash'"), /imports "lodash"/)
  rmSync('design/looks/look-b/parts/card.jsx'); assert.match(looksProblem(), /look-b\/parts\/ has no card\.jsx/)
})

test('a colour in an address or a comment is no colour of its own', () => {
  const f = 'design/looks/look-a/parts/logo.css'
  writeFileSync(f, `/* was #fff */\n.logo { background: url(../../assets/photo.png) var(--card); --own: 2px; padding: var(--own) var(--maybe, 3px); }\n#add { top: 0 }\n`.replace('#add', '.add'))
  assert.equal(looksProblem(), undefined)
})

test('the picked look becomes the design system and the first screen, and the others are gone', () => {
  const [html, jsx, logo] = ['page.html', 'page.jsx', 'look-b/parts/logo.jsx'].map((f) => read(`design/looks/${f}`))
  assert.equal(pickLook('look-b').status, 'picked')
  assert.ok(read('design/tokens.css').includes('url(fonts/look-b-latin-wght-normal.woff2)') && read('design/tokens.css').includes('#06c'))
  assert.equal(read('design/parts/logo.jsx'), logo)
  assert.equal(read('design/borrow/items.jsx'), jsx)
  assert.equal(read('design/borrow/items.html'), html.replace('<meta name="screen" content="borrow/items">\n', '').replace('tokens.css', '../tokens.css').replace('page.jsx', 'items.jsx'))
  assert.equal(read('design/borrow/references.md'), '## items\n\n| Inspo | about look-b |\n')
  assert.deepEqual(readdirSync('design/fonts').sort(), ['look-b-LICENSE.txt', 'look-b-latin-wght-normal.woff2'])
  assert.ok(existsSync('design/assets/photo.png') && !existsSync('design/looks'))
  assert.equal(systemProblem('design'), undefined)
  assert.deepEqual(startPages().map((p) => p.name), ['items', 'items-wide', 'parts'])
})

test('a mix takes every part from the look the owner says', () => {
  const [logo, card] = ['look-c/parts/logo.css', 'look-a/parts/card.css'].map((f) => read(`design/looks/${f}`))
  const r = pickLook('look-a', 'Keep it calm', 'logo=look-c, colours=look-b fonts=look-c')
  assert.equal(r.status, 'mixed')
  assert.match(r.summary, /look-a, with colours from look-b, and logo, fonts from look-c/)
  assert.match(r.details, /Keep it calm/)
  const tokens = read('design/tokens.css')
  assert.ok(tokens.includes('--accent: #06c') && tokens.includes('url(fonts/look-c-latin') && !tokens.includes('look-a-latin'))
  assert.deepEqual([read('design/parts/logo.css'), read('design/parts/card.css')], [logo, card])
  assert.match(read('design/borrow/references.md'), /about look-a \|\n\n### colours: from look-b\n\n\| Inspo \| about look-b/)
  assert.equal(systemProblem('design'), undefined)
})

test('a later screen uses the parts and values of the product, and nothing of its own', () => {
  pickLook('look-a')
  const screen = (text) => { write({ 'design/borrow/late.jsx': text, 'design/borrow/frame.jsx': '' }); return drawingProblem('design/borrow/late.jsx', ['--accent'], ['react', 'react-dom/client', 'motion/react', 'parts']) }
  assert.equal(screen("import { Button } from 'parts'\nimport { Frame } from './frame'\nimport photo from '../assets/photo.png'\n<Frame style={{ color: 'var(--accent)' }} href=\"https://example.com\" />"), undefined)
  assert.match(screen("import { Frame } from './nowhere'"), /which does not exist/)
  assert.match(screen("<p style={{ color: '#f00' }} />"), /a colour of its own/)
  assert.match(screen("<p style={{ color: 'var(--mine)' }} />"), /--mine/)
})

test('a mix that makes no sense changes nothing', () => {
  for (const mix of ['logo=look-x', 'tail=look-b', 'logo', 'logo=../../secret']) assert.equal(pickLook('look-a', '', mix).status, 'failed', mix)
  assert.ok(existsSync('design/looks/page.html') && !existsSync('design/parts'))
})

test('the owner can ask for something else, but not for nothing', () => {
  assert.deepEqual([pickLook('none', 'Warmer, please').status, pickLook('none', 'Warmer, please').details], ['sent-back', 'Warmer, please'])
  assert.equal(pickLook('none', ' ').status, 'failed')
  assert.ok(existsSync('design/looks/page.html'))
})
