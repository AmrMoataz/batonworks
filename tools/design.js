// Draws the design, the same way on GitHub, on your own computer and on the dashboard. A screen is HTML, or React in a .jsx file. Nothing is
// installed or built for it, and what the product itself is made with does not matter.
//   baton design serve [port]                              open http://localhost:8200/design/<feature>/<screen>.html
//   baton design picture <page> <file.png> [width,height[,tallest]]  makes a picture, and says what is wrong when the page does not draw.
//                                                              390,780 is a phone. With 390,780,3000 it also shows what is further down.
// A page is a file such as design/shop/home.html. Two pages are made here: design/system.html shows the whole design system, and for the looks of
// a new project it is design/looks/system.html?mix=look-a. design/looks/page.html?mix=look-a,logo=look-c shows a mix.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { VALUES, aboutPart, allValues, lookOf, mixText, mixTokens, parseMix, valuesOf } from './system.js'
import { transform } from './vendor/jsx.js'

const TEXT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jsx': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' }
const MEDIA = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm' }
const OWN = fileURLToPath(new URL('../design/player/', import.meta.url))
const LOOKS = 'design/looks'
const safe = (value) => JSON.stringify(value).replaceAll('<', '\\u003c') // inside a <script>

// A project is { read(path), list(folder) }: the files on this computer here, and the files of one commit on the dashboard.
export const files = (dir = '.') => ({
  read: (path) => readFile(join(dir, path)).catch(() => undefined),
  list: async (folder) => (await readdir(join(dir, folder), { recursive: true }).catch(() => [])).map((f) => `${folder}/${f.replaceAll('\\', '/')}`),
})

// The files a design system is made of. For a mix they come from more than one look.
export async function systemFiles(project, root, mix = parseMix('look-a')) {
  const home = (part) => (root === LOOKS ? `${LOOKS}/${lookOf(mix, part)}` : 'design')
  const all = await project.list(`${home('')}/parts`)
  const names = all.filter((f) => /\/parts\/[\w-]+\.jsx$/.test(f)).map((f) => posix.basename(f, '.jsx')).sort()
  const parts = await Promise.all(names.map(async (name) => {
    const file = `${home(name)}/parts/${name}.jsx`
    const source = String((await project.read(file)) ?? '')
    return { ...aboutPart(name, source), file, look: root === LOOKS ? lookOf(mix, name) : '', css: /import\s*['"]\.\/[\w-]+\.css['"]/.test(source) ? file.replace(/jsx$/, 'css') : '' }
  }))
  const read = async (look) => String((await project.read(`${LOOKS}/${look}/tokens.css`)) ?? '')
  const other = async (value) => (lookOf(mix, value) === mix.base ? undefined : read(lookOf(mix, value)))
  const tokens = root !== LOOKS ? String((await project.read('design/tokens.css')) ?? '')
    : mixTokens(await read(mix.base), Object.fromEntries(await Promise.all(VALUES.map(async (v) => [v, await other(v)])))).replaceAll('../fonts/', 'fonts/')
  return { tokens, parts }
}

// On the canvas of the dashboard a page is as tall as its content, so "100vh" would grow for ever. There --vh is the height of a real screen.
const css = (text) => text.replace(/\b(\d*\.?\d+)([sld]?vh)\b/g, (_, n, unit) => `calc(${n} * var(--vh, 1${unit}))`)

// Says on the page itself what is wrong, so a broken screen never looks like an empty one.
const BROKEN = `addEventListener('error', (e) => {
  const what = e.message ?? (e.target.src || e.target.href || '').split('/design/').pop() + ' is missing or does not load'
  if (!what || /ResizeObserver loop/.test(what)) return
  document.documentElement.dataset.broken ??= what
  const show = () => { if (!document.getElementById('broken')) document.body.insertAdjacentElement('afterbegin', Object.assign(document.createElement('pre'), { id: 'broken', textContent: 'This does not draw yet: ' + what, style: 'margin:0;padding:16px;background:#fff1f0;color:#8a1c12;font:14px/1.5 monospace;white-space:pre-wrap' })) }
  document.body ? show() : addEventListener('DOMContentLoaded', show)
}, true)
addEventListener('unhandledrejection', (e) => reportError(e.reason))`

async function page(project, path, html, { at, query, extra }) {
  const root = path.startsWith(`${LOOKS}/`) ? LOOKS : 'design'
  const mix = parseMix(query.get('mix') || 'look-a')
  if (/\.jsx["']/.test(html)) {
    const q = root === LOOKS ? `?mix=${encodeURIComponent(mixText(mix, ','))}` : ''
    const { parts } = await systemFiles(project, root, mix)
    const player = `${at}/design/player`
    const map = { imports: { react: `${player}/react.js`, 'react-dom': `${player}/react.js`, 'react-dom/client': `${player}/react.js`, 'react/jsx-runtime': `${player}/react.js`, 'motion/react': `${player}/react.js`, parts: `${at}/${root}/parts.js${q}` } }
    const head = `<script>${BROKEN}</script><script type="importmap">${safe(map)}</script><script type="module" src="${player}/play.js"></script>`
    const sheets = parts.filter((p) => p.css).map((p) => `<link rel="stylesheet" href="${at}/${p.css}">`).join('')
    html = html.replace(/<head[^>]*>|(?=<(?:meta|title|link|script)\b)/i, (m) => m + head)
    html = html.replace(/(<link\b[^>]*href=["'](?:\.\.\/)*tokens\.css)(["'][^>]*>)/, (_, start, end) => start + q + end + sheets)
  }
  return html + extra
}

const script = (project, path, source, at) => {
  try {
    const { code } = transform(source, { transforms: ['jsx'], jsxRuntime: 'automatic', production: true, filePath: posix.basename(path) })
    // import './button.css' and import photo from '../assets/satin.jpg' work as they do in Vite.
    return code.replace(/((?:from|import)\s*)(['"])(\.{1,2}\/[^'"]+?)\2/g, (all, start, _q, file) => (/\.jsx?$/.test(file) ? all : `${start}"${file}${extname(file) ? '?module' : '.jsx'}"`))
  } catch (e) { return `throw new Error(${JSON.stringify(e.message)})` }
}

// What the address gives back: { status, type, body }. at is what comes before design/ in the address, and extra goes at the end of every page.
export async function respond(project, path, query = new URLSearchParams(), { at = '', extra = '' } = {}) {
  const missing = { status: 404, type: 'text/plain; charset=utf-8', body: `${path} does not exist.` }
  const type = TEXT[extname(path)] ?? MEDIA[extname(path)]
  const good = (body, t = type) => ({ status: 200, type: t, body })
  if (!type || path.includes('..') || !(path.startsWith('design/') || (path.startsWith('product/') && MEDIA[extname(path)]))) return missing
  const root = path.startsWith(`${LOOKS}/`) ? LOOKS : 'design'
  const mix = parseMix(query.get('mix') || 'look-a')

  if (path === `${root}/parts.js`) {
    const { parts } = await systemFiles(project, root, mix)
    return good(`${parts.map((p, i) => `import * as p${i} from "${at}/${p.file}"\nexport * from "${at}/${p.file}"`).join('\n')}
globalThis.designParts = () => new Map([${parts.map((p, i) => `[p${i}, ${JSON.stringify({ part: p.name, title: p.title, look: p.look })}]`).join(', ')}].flatMap(([m, about]) => Object.values(m).filter((v) => typeof v === 'function').map((v) => [v, about])))\n`)
  }
  if (path === `${root}/system.html`) {
    const { parts, tokens } = await systemFiles(project, root, mix)
    if (!tokens) return missing
    const pictures = (await project.list(`${root}/assets`)).filter((f) => /\.(svg|png|jpe?g|webp|avif|gif)$/.test(f) || (f.endsWith('.json') && !f.endsWith('.states.json')))
    const data = { from: root === LOOKS ? Object.fromEntries(VALUES.map((v) => [v, lookOf(mix, v)])) : undefined, values: valuesOf(tokens), all: allValues(tokens), parts: parts.map(({ file, ...p }) => ({ ...p, url: `${at}/${file}` })), pictures: pictures.map((p) => `${at}/${p}`) }
    return good(await page(project, path, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Design system</title><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="${at}/design/player/system.css"></head><body class="ds"><div id="root"></div><script type="application/json" id="system">${safe(data)}</script><script type="module" src="${at}/design/player/system.jsx"></script></body></html>`, { at, query, extra }))
  }
  if (path === `${LOOKS}/tokens.css`) return good(css((await systemFiles(project, root, mix)).tokens))

  const body = (await project.read(path)) ?? (path.startsWith('design/player/') ? await readFile(join(OWN, path.slice('design/player/'.length))).catch(() => undefined) : undefined)
  if (!body) return missing
  const js = TEXT['.js']
  if (query.has('module')) return good(extname(path) !== '.css' ? `export default ${JSON.stringify(`${at}/${path}`)}`
    : `const href = new URL(${JSON.stringify(`${at}/${path}`)}, import.meta.url).href
if (![...document.querySelectorAll('link')].some((l) => l.href.split('?')[0] === href)) await new Promise((done) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: done, onerror: done })))`, js)
  if (path.endsWith('.jsx')) return good(script(project, path, String(body), at))
  if (path.endsWith('.css')) return good(css(String(body)))
  if (path.endsWith('.html')) return good(await page(project, path, String(body), { at, query, extra }))
  return good(body)
}

export const serve = (port = 0, dir = '.') => new Promise((done) => {
  const project = files(dir)
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const { status, type, body } = await respond(project, decodeURIComponent(url.pathname).slice(1), url.searchParams).catch((e) => ({ status: 500, type: 'text/plain', body: e.message }))
    response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
  }).listen(port, 'localhost', () => done({ url: `http://localhost:${server.address().port}`, stop: () => server.close() }))
})

const CHROME = [process.env.CHROME, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map((d) => `${d}\\Google\\Chrome\\Application\\chrome.exe`)].find((p) => p && existsSync(p)) ?? 'google-chrome'

const atMost = (ms) => new Promise((done) => setTimeout(done, ms).unref()) // does not keep the program running when the work is done
// In the page: wait for the fonts, scroll past everything that comes in on the way, wait for the pictures and for every movement that ends by itself.
// Then say how tall it is, and what is wrong when something is.
const READY = `(async () => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const page = document.documentElement
  // Until the browser has told the page what is in view now. A fixed time is too short when it draws several pages at once.
  const seen = () => Promise.race([wait(2000), new Promise((done) => { const o = new IntersectionObserver(() => { o.disconnect(); done() }); o.observe(page) })])
  await document.fonts.ready
  await wait(600)
  for (let y = 0; y < Math.min(page.scrollHeight, 9000); y += innerHeight / 2) { scrollTo({ top: y, behavior: 'instant' }); await seen() }
  scrollTo({ top: 0, behavior: 'instant' })
  await wait(600)
  for (let i = 0; i < 20 && document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < 5000); i++) await wait(100)
  await Promise.race([wait(3000), Promise.all([...document.images].map((i) => i.decode().catch(() => {})))])
  const root = document.getElementById('root')
  return { height: page.scrollHeight, wrong: page.dataset.broken ?? (root && !root.childElementCount ? 'the page stays empty' : '') }
})()`

// A real browser: { picture, close }. picture opens a page and returns what is wrong with it, or nothing. With a file it also saves a picture.
// People who ask for less movement see the last picture of every animation at once, and so does the camera.
export async function openBrowser(env = process.env) {
  const profile = await mkdtemp(join(tmpdir(), 'design-'))
  const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { env, stdio: ['ignore', 'ignore', 'pipe'] })
  const socket = new WebSocket(await new Promise((done, failed) => {
    let text = ''
    chrome.stderr.on('data', (d) => { text += d; const found = text.match(/DevTools listening on (ws:\S+)/); if (found) done(found[1]) })
    chrome.on('error', failed).on('close', () => failed(new Error(`Chrome does not start. ${text.slice(-300)}`)))
  }))
  await new Promise((done, failed) => { socket.onopen = done; socket.onerror = () => failed(new Error('Chrome does not answer.')) })
  const answers = new Map(), loaded = new Map()
  socket.onmessage = ({ data }) => {
    const { id, result, error, method, sessionId } = JSON.parse(data)
    if (method === 'Page.loadEventFired') loaded.get(sessionId)?.()
    const [done, failed] = answers.get(id) ?? []
    answers.delete(id)
    error ? failed?.(new Error(error.message)) : done?.(result)
  }
  let last = 0
  const send = (method, params = {}, sessionId) => new Promise((done, failed) => { answers.set(++last, [done, failed]); socket.send(JSON.stringify({ id: last, method, params, sessionId })) })

  const picture = async (address, out, size = '390,780') => {
    const [width, height, tallest = height] = size.split(',').map(Number)
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    try {
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
      const here = (method, params) => send(method, params, sessionId)
      await here('Page.enable')
      await here('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
      await here('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      const load = new Promise((done) => loaded.set(sessionId, done))
      const { errorText } = await here('Page.navigate', { url: address })
      if (errorText) return `the page does not open: ${errorText}`
      await Promise.race([load, atMost(20_000)])
      const { result } = await here('Runtime.evaluate', { expression: READY, awaitPromise: true, returnByValue: true })
      const { height: full = height, wrong } = result.value ?? {}
      const clip = { x: 0, y: 0, width, height: Math.max(height, Math.min(full, tallest)), scale: 1 }
      if (out) {
        // A busy browser can give a picture while it is still painting, with parts of the page missing. So it is only good when two in a row are the same.
        const shoot = async () => (await here('Page.captureScreenshot', { format: 'png', captureBeyondViewport: clip.height > height, clip })).data
        let shot = await shoot()
        for (let tries = 0, last; shot !== last && tries < 10; tries++) { await atMost(100); last = shot; shot = await shoot() }
        await writeFile(out, Buffer.from(shot, 'base64'))
      }
      return wrong || undefined
    } finally { await send('Target.closeTarget', { targetId }).catch(() => {}) }
  }
  const close = async () => {
    const gone = new Promise((done) => chrome.once('close', done))
    await Promise.race([send('Browser.close').catch(() => {}), atMost(3000)])
    await Promise.race([gone, atMost(3000)])
    chrome.kill()
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}) // a folder for temporary files, so leaving it does no harm
  }
  return { picture: (...args) => Promise.race([picture(...args), atMost(45_000).then(() => 'it takes longer than 45 seconds')]), close }
}

// Draws pages of this project, eight at a time: [{ page, out, size }]. Returns what is wrong with each one, or nothing.
export async function draw(pages, env) {
  const [site, browser] = await Promise.all([serve(), openBrowser(env)])
  try {
    const found = [], todo = pages.entries()
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (const [i, { page, out, size }] of todo) {
        const wrong = await browser.picture(/^https?:/.test(page) ? page : `${site.url}/${page}`, out, size).catch((e) => e.message)
        found[i] = wrong && `${page} does not draw: ${wrong}`
      }
    }))
    return found
  } finally { site.stop(); await browser.close() }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, ...rest] = process.argv.slice(2)
  if (what === 'serve') console.log(`${(await serve(Number(rest[0] ?? 8200))).url}/design/`)
  else if (what === 'picture' && rest[1]) {
    const [problem] = await draw([{ page: /^https?:/.test(rest[0]) ? rest[0] : rest[0].replaceAll('\\', '/').replace(/^\.?\//, ''), out: rest[1], size: rest[2] }])
    console.log(problem ?? `Saved ${rest[1]}`)
    process.exit(problem ? 1 : 0)
  } else console.log('Use: baton design serve [port]   or   baton design picture <page> <file.png> [width,height]')
}
