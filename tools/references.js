// Searches every design source that is on in skills.json, all at the same time, so none is skipped.
// Search:   baton references --screen "what is on the screen" --style "two or three words for the look"
// Pictures: baton references --pictures design/booking/references.md --for no-free-times,free-times
// Prepare:  baton references --prepare   (Awwwards has no search of its own: this builds its list of sites, about 5 minutes)
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const DIR = '.references' // not in git: the pictures belong to their makers, so only links and notes are kept
const AWWWARDS = 'awwwards-mcp@1.24.0'
const PER_SOURCE = 4
// A project only writes down what it wants in another way. The limits here are for testing the process, so a project has none until it sets them.
export const settings = () => {
  const project = JSON.parse(readFileSync('skills.json', 'utf8'))
  const ours = JSON.parse(readFileSync(new URL('../skills.json', import.meta.url), 'utf8'))
  return { ...ours, ...project, skills: { ...ours.skills, ...project.skills }, references: { ...ours.references, ...project.references } }
}
export const sourcesOn = () => Object.entries(settings().references).filter(([, on]) => on).map(([name]) => name)

// The Awwwards program is somebody else's, so it never gets to see our keys.
const cleanEnv = Object.fromEntries(['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'APPDATA', 'LOCALAPPDATA', 'TEMP'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]))
const shell = process.platform === 'win32'

const hello = { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'batonworks', version: '1' } }

async function askServer(url, name, args) {
  let session
  const post = async (body) => {
    const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(60_000), body: JSON.stringify({ jsonrpc: '2.0', ...body }),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(session && { 'Mcp-Session-Id': session }) } })
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
    session = r.headers.get('mcp-session-id') ?? session
    const text = await r.text()
    const answers = text.trimStart().startsWith('{') ? [text] : text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5))
    return answers.map((a) => JSON.parse(a)).find((a) => a.result || a.error)
  }
  await post({ id: 1, method: 'initialize', params: hello })
  await post({ method: 'notifications/initialized' })
  const a = await post({ id: 2, method: 'tools/call', params: { name, arguments: args } })
  if (!a?.result || a.result.isError) throw new Error(a?.error?.message ?? a?.result?.content?.[0]?.text ?? 'no answer')
  return a.result.content
}

async function askAwwwards(searches) {
  const p = spawn('npx', ['-y', AWWWARDS], { env: { ...cleanEnv, AWWWARDS_MCP_PROFILE: 'core' }, stdio: ['pipe', 'pipe', 'ignore'], shell })
  const waiting = new Map()
  createInterface({ input: p.stdout }).on('line', (l) => { try { const a = JSON.parse(l); waiting.get(a.id)?.(a) } catch { /* not an answer */ } })
  const ask = (id, method, params) => new Promise((ok, no) => {
    waiting.set(id, ok)
    setTimeout(() => no(new Error('no answer in time')), 90_000).unref()
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  })
  try {
    await ask(1, 'initialize', hello)
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
    const all = []
    for (const [i, query] of searches.entries()) all.push((await ask(i + 2, 'tools/call', { name: 'search_sites', arguments: { query, count: PER_SOURCE } })).result)
    return all
  } finally { shell ? spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F']) : p.kill() } // Windows only stops the outer program by itself
}

const short = (s = '') => String(s).replace(/\s+/g, ' ').slice(0, 420)

export const sources = {
  // The best screen of four different products, not four screens of the same one.
  Screenrove: async ({ screen }) => {
    const { screens } = JSON.parse((await askServer('https://screenrove.com/mcp', 'search_screens', { q: screen, limit: 20 }))[0].text)
    return screens.filter((s, i) => screens.findIndex((o) => o.product === s.product) === i).slice(0, PER_SOURCE)
      .map((s) => ({ title: `${s.productName}: ${s.title}`, link: s.url, picture: s.imageUrl, notes: s.notes }))
  },

  Inspo: async ({ style }) => JSON.parse((await askServer('https://inspomcp.dev/api/mcp', 'search_screens', { query: style, device: 'mobile', limit: PER_SOURCE }))[0].text)
    .results.map((s) => ({ title: s.title, link: s.mobile.split('?')[0], picture: s.mobile, notes: `${s.northstar} ${s.tags}. ${s.autopsy}` })),

  // Its search wants every word to match, so also try the words one by one, and put sites that match most words first.
  Awwwards: async ({ style }) => {
    const words = [...new Set(style.toLowerCase().match(/[a-z]{4,}/g) ?? [])].slice(0, 5)
    const sites = new Map()
    for (const { content, isError } of await askAwwwards([style, ...words])) {
      if (isError) continue
      const pictures = content.filter((c) => c.type === 'image')
      const cards = [...content[0].text.matchAll(/^- (.+?) \(slug: ([\w-]+)\).*\n\s+live: (\S+)\n\s+awwwards: (\S+)\n\s+tags: (.*)/gm)]
      cards.forEach(([, title, slug, live, link, tags], i) => {
        const s = sites.get(slug) ?? { title, link, notes: `Live site: ${live}. Tags: ${tags}`, data: pictures.length === cards.length ? pictures[i].data : undefined, hits: 0 }
        sites.set(slug, { ...s, hits: s.hits + 1 })
      })
    }
    return [...sites.values()].sort((a, b) => b.hits - a.hits).slice(0, PER_SOURCE)
  },

  // Off until there is a team account: needs "Mobbin": true in skills.json and the secret MOBBIN_API_KEY. Not tried yet.
  Mobbin: async ({ screen }) => {
    if (!process.env.MOBBIN_API_KEY) throw new Error('MOBBIN_API_KEY is missing')
    const r = await fetch('https://api.mobbin.com/v1/screens/search', { method: 'POST', signal: AbortSignal.timeout(60_000),
      headers: { Authorization: `Bearer ${process.env.MOBBIN_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: screen, platform: 'ios', mode: 'standard', limit: PER_SOURCE }) })
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
    return (await r.json()).screens.map((s) => ({ title: s.app_name, link: s.mobbin_url, picture: s.image_url, notes: '' }))
  },
}

async function save(name, { picture, data }) {
  if (data) { writeFileSync(`${DIR}/${name}.jpg`, Buffer.from(data, 'base64')); return `${DIR}/${name}.jpg` }
  if (!picture) return
  const r = await fetch(picture, { signal: AbortSignal.timeout(30_000) }).catch(() => null)
  const type = r?.headers.get('content-type')?.match(/^image\/(jpeg|png|webp)/)?.[1]
  if (!r?.ok || !type) return
  const file = `${DIR}/${name}.${type.replace('jpeg', 'jpg')}`
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  return file
}

// One picture with all examples of a search. Comparing is easier that way, and an agent pays for one picture instead of twelve.
function sheet(n, files) {
  const cards = files.map((f) => `<figure><figcaption>${f.slice(DIR.length + 1)}</figcaption><img src="${f.slice(DIR.length + 1)}"></figure>`).join('')
  writeFileSync(`${DIR}/all-${n}.html`, `<!doctype html><style>body{margin:8px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font:14px sans-serif}figure{margin:0}img{width:100%;height:330px;object-fit:contain;object-position:top;background:#ddd}</style>${cards}`)
  spawnSync('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--window-size=1500,1090', `--screenshot=${DIR}/all-${n}.png`, pathToFileURL(`${DIR}/all-${n}.html`).href], { env: cleanEnv, timeout: 60_000 })
  return existsSync(`${DIR}/all-${n}.png`) ? `${DIR}/all-${n}.png` : undefined
}

// Searches add up, so a designer can look in several directions and still use what an earlier search found.
async function search(query) {
  mkdirSync(DIR, { recursive: true })
  const earlier = existsSync(`${DIR}/found.json`) ? JSON.parse(readFileSync(`${DIR}/found.json`, 'utf8')) : []
  const n = new Set(earlier.map((f) => f.search)).size + 1
  const found = await Promise.all(sourcesOn().map(async (source) => {
    for (let tries = 1; ; tries++) {
      try {
        const examples = await sources[source](query)
        return { search: n, source, examples: await Promise.all(examples.map(async ({ data, ...e }, i) => ({ ...e, file: await save(`${n}-${source}-${i + 1}`, { ...e, data }) }))) }
      } catch (e) { if (tries === 2) return { search: n, source, examples: [], problem: short(e.message) } }
    }
  }))
  writeFileSync(`${DIR}/found.json`, JSON.stringify([...earlier, ...found]))
  const together = sheet(n, found.flatMap((f) => f.examples.map((e) => e.file)).filter(Boolean))
  if (together) console.log(`\nLook at all of them side by side first: ${together}`)
  for (const { source, examples, problem } of found) {
    console.log(`\n## ${source}: ${problem ? `did not answer (${problem})` : `${examples.length} examples`}`)
    for (const e of examples) console.log(`\n${short(e.title)}\n  link: ${e.link}${e.picture ? `\n  picture link: ${e.picture}` : ''}\n  look at: ${e.file ?? 'no picture'}\n  notes: ${short(e.notes)}`)
  }
}

// The part of references.md about one screen, and the table rows in it.
export const partOf = (markdown, screen) => markdown.split(/^## /m).slice(1).find((s) => s.split('\n')[0].trim() === screen) ?? ''
const rowsOf = (markdown, screen) => partOf(markdown, screen)
  .split('\n').filter((l) => l.split('|')[1]?.trim() in sources)
const sourceOf = (row) => row.split('|')[1].trim()

// Only other words, or something taken away? Then there is nothing new in the screen that has to be as good as an example.
export function onlyWords(before, after) {
  const shape = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/\s(?:aria-label|alt|title|placeholder)=(?:"[^"]*"|'[^']*')/g, '')
    .match(/<(style|script)\b[\s\S]*?<\/\1>|<(?!w?br\b|meta\b)[^>]+>/g) ?? []
  const now = shape(after)
  let i = 0
  for (const tag of shape(before)) if (tag === now[i]) i++
  return now.length > 0 && i === now.length
}

// Every source must be in the notes of a screen, with an example that was really found. Returns what is wrong, or nothing.
export function missing(markdown, screen, on, found = []) {
  for (const source of on) {
    const rows = rowsOf(markdown, screen).filter((r) => sourceOf(r) === source)
    if (!rows.length) return `references.md has no example from ${source} for the screen "${screen}".`
    const links = found.filter((f) => f.source === source).flatMap((f) => f.examples.map((e) => e.link))
    if (links.length && !rows.some((r) => links.some((l) => r.includes(`(${l})`)))) return `The ${source} example for "${screen}" is not one the search found.`
  }
}

// The reviewer works on another machine, so it gets the pictures of the chosen examples again from their links.
const HOSTS = /^https:\/\/(screenrove\.com|[a-z0-9]+\.public\.blob\.vercel-storage\.com|www\.awwwards\.com|assets\.awwwards\.com|mobbin\.com)\//
async function pictures(file, screens) {
  rmSync(DIR, { recursive: true, force: true })
  mkdirSync(DIR)
  if (!existsSync(file)) return
  const markdown = readFileSync(file, 'utf8')
  for (const [screen, row] of screens.flatMap((s) => rowsOf(markdown, s).map((row) => [s, row]))) {
    const links = [...row.matchAll(/\]\((https:[^)\s]+)\)/g)].map((m) => m[1]).filter((l) => HOSTS.test(l))
    let picture = links.at(-1)
    if (picture?.startsWith('https://www.awwwards.com/')) {
      const page = await fetch(picture, { signal: AbortSignal.timeout(30_000) }).then((r) => r.text()).catch(() => '')
      picture = page.match(/property="og:image" content="([^"]+)"/)?.[1]
    }
    if (picture && HOSTS.test(picture)) console.log(await save(`${screen}-${sourceOf(row)}`, { picture }) ?? `no picture: ${row.slice(0, 80)}`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: v } = parseArgs({ options: { screen: { type: 'string' }, style: { type: 'string' }, pictures: { type: 'string' }, for: { type: 'string', default: '' }, prepare: { type: 'boolean' } } })
  if (v.prepare) {
    if (sourcesOn().includes('Awwwards') && !existsSync(`${homedir()}/.awwwards-mcp`))
      process.exitCode = spawnSync('npx', ['-y', '-p', AWWWARDS, 'awwwards-index'], { env: cleanEnv, stdio: 'inherit', shell, timeout: 12 * 60_000 }).status ?? 1
  } else if (v.pictures) await pictures(v.pictures, v.for.split(','))
  else if (v.screen && v.style) await search(v)
  else { console.error('Give both --screen "..." and --style "..."'); process.exitCode = 1 }
}
