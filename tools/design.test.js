import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { draw, files, respond } from './design.js'
import { fakeLooks } from './fake-looks.js'
import { mixText, mixTokens, parseMix } from './system.js'

const write = (all) => { for (const [f, text] of Object.entries(all)) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) } }
before(() => {
  process.chdir(mkdtempSync(join(tmpdir(), 'design-test-')))
  write({
    ...fakeLooks({ screen: 'one/home', spec: 'ONE-1.1' }),
    'design/one/old.html': '<!doctype html><title>Old</title><h1>A screen without React</h1>',
    'design/one/broken.html': '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="broken.jsx"></script></body></html>',
    'design/one/broken.jsx': "import { createRoot } from 'react-dom/client'\nconst Page = () => <p>{nobody.knows}</p>\ncreateRoot(document.getElementById('root')).render(<Page />)\n",
    'secret.txt': 'secret',
  })
})
const get = async (address) => { const [path, query] = address.split('?'); const r = await respond(files(), path, new URLSearchParams(query)); return { ...r, body: String(r.body) } }

test('a mix is one line of text', () => {
  const mix = parseMix('look-a,logo=look-c button=look-b card=look-a')
  assert.deepEqual(mix, { base: 'look-a', from: { logo: 'look-c', button: 'look-b', card: 'look-a' } })
  assert.equal(mixText(mix), 'look-a logo=look-c button=look-b')
})

test('colours and fonts can come from another look, and everything else stays', () => {
  const [a, b] = [':root { --page: #fff; --own: 3px; --font-body: A; --fs-body: 16px; }', '@font-face { font-family: B }\n:root { --page: #000; --glow: color-mix(in oklab, #fff, #000); --font-body: B; --fs-body: 18px; }']
  const colours = mixTokens(a, { colours: b })
  assert.ok(colours.includes('--page: #000') && colours.includes('--glow: color-mix') && colours.includes('--font-body: A') && colours.includes('--own: 3px'))
  const fonts = mixTokens(a, { fonts: b })
  assert.ok(fonts.includes('--page: #fff') && fonts.includes('--font-body: B') && fonts.includes('--fs-body: 18px') && fonts.includes('font-family: B'))
})

test('a page of a mix gets every part from its own look', async () => {
  const { body } = await get('design/looks/page.html?mix=look-a,logo=look-c')
  assert.ok(body.includes('/design/looks/look-c/parts/logo.css') && body.includes('/design/looks/look-a/parts/card.css') && !body.includes('look-c/parts/card.css'))
  assert.ok((await get('design/looks/tokens.css?mix=look-a,colours=look-b')).body.includes('--accent: #06c'))
  assert.ok((await get('design/looks/look-a/parts/logo.jsx')).body.includes('jsx-runtime'))
})

test('nothing outside the design is given away', async () => {
  for (const path of ['secret.txt', 'design/../secret.txt', 'design/none.html', 'product/brief.md', '.git/config']) assert.equal((await get(path)).status, 404, path)
})

test('a real browser draws it, and says what is wrong when it does not', async () => {
  const picture = 'picture.png'
  const [mix, system, old, broken, missing] = await draw([
    { page: 'design/looks/page.html?mix=look-a,logo=look-c', out: picture, size: '390,300,2000' }, { page: 'design/looks/system.html?mix=look-b', size: '1000,900' },
    { page: 'design/one/old.html' }, { page: 'design/one/broken.html' }, { page: 'design/looks/page.html?mix=look-z' }])
  assert.deepEqual([mix, system, old], [undefined, undefined, undefined])
  assert.match(broken, /design\/one\/broken\.html does not draw: .*nobody is not defined/)
  assert.match(missing, /does not draw/)
  const png = readFileSync(picture)
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20) > 300], [390, true]) // as wide as a phone, and longer than its screen
})

test('what comes in while you scroll is on the picture too, also with eight pages at once', async () => {
  write({ 'design/one/long.html': `<!doctype html><title>Long</title>${'<p style="height:120px">Later</p>'.repeat(60)}<script>
    document.documentElement.dataset.broken = 'not everything came in'
    const left = new Set(document.querySelectorAll('p'))
    const o = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) left.delete(e.target); if (!left.size) delete document.documentElement.dataset.broken })
    left.forEach((p) => o.observe(p))
  </script>` })
  assert.deepEqual(await draw(Array.from({ length: 8 }, () => ({ page: 'design/one/long.html', size: '390,400' }))), Array(8).fill(undefined))
})
