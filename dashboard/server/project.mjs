// Reads a project straight from its Git branches. It stores nothing itself: a change to the design system goes to the project, see save.mjs.
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename } from 'node:path'
import { getFont, pick, Problem, save, tidy, turn } from './save.mjs'
import { fontsOf, isSystem, missingParts, sheet } from './system.mjs'
import { respond } from '../../tools/design.js'
import { aboutPart, valuesOf } from '../../tools/system.js'
import { who } from '../../tools/who.js'

export const git = (repo, args, input, env) => new Promise((resolve, reject) => {
  const child = execFile('git', ['-C', repo, ...args], { encoding: 'buffer', maxBuffer: 1 << 28, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...env } },
    (error, out) => (error ? reject(error) : resolve(out)))
  child.stdin.on('error', () => {}) // git may stop reading early, and then the callback above says why
  child.stdin.end(input)
})
const text = async (...args) => (await git(...args)).toString('utf8')

// The dashboard's own branch holds no product.
const OWN_BRANCH = 'dashboard'

let fetched = 0
export async function listBranches(repo, look = false) {
  let online = true
  if (look || Date.now() - fetched > 15_000) {
    fetched = Date.now()
    await git(repo, ['fetch', '--quiet', '--prune', 'origin']).catch(() => { online = false })
  }
  const out = await text(repo, ['for-each-ref', '--sort=-committerdate', '--format=%(refname:lstrip=3)%09%(objectname)%09%(committerdate:iso-strict)', 'refs/remotes/origin'])
  const branches = out.split('\n').filter(Boolean).map((l) => l.split('\t')).map(([name, commit, at]) => ({ name, commit, at }))
    .filter((b) => b.name !== 'HEAD' && b.name !== OWN_BRANCH)
  return { online, branches }
}

// Many files of one commit in one go: { path: text }
async function readAll(repo, commit, paths) {
  const out = await git(repo, ['cat-file', '--batch'], paths.map((p) => `${commit}:${p}\n`).join(''))
  const files = {}
  let at = 0
  for (const path of paths) {
    const end = out.indexOf(10, at)
    const size = Number(out.toString('utf8', at, end).split(' ')[2])
    files[path] = out.toString('utf8', end + 1, end + 1 + size)
    at = end + size + 2
  }
  return files
}

// The rules in one spec file, each with its situations and their steps.
export function readSpec(source, file) {
  const rules = []
  let part = '', rule, situation
  source.split(/\r?\n/).forEach((line, i) => {
    const r = line.match(/^### Requirement: (?:([A-Z]{3}-\d+) )?(.*?)\s*$/)
    const s = line.match(/^#### Scenario: (?:([A-Z]{3}-\d+\.\d+) )?(.*?)\s*$/)
    const step = line.match(/^\s*[-*] \*\*([A-Za-z]+)\*\*:? (.*)$/)
    if (r) { rules.push(rule = { code: r[1] ?? '', name: r[2], text: '', part, file, line: i + 1, situations: [] }); situation = undefined }
    else if (s && rule) rule.situations.push(situation = { code: s[1] ?? '', name: s[2], line: i + 1, steps: [] })
    else if (/^## /.test(line)) { part = line.match(/^## (ADDED|MODIFIED|REMOVED|RENAMED) /)?.[1] ?? ''; rule = situation = undefined }
    else if (situation && step) situation.steps.push({ word: step[1].toLowerCase(), text: step[2].trim() })
    else if (situation?.steps.length && line.trim()) situation.steps.at(-1).text += ` ${line.trim()}`
    else if (rule && !situation) rule.text += `${line}\n`
  })
  return rules.map((r) => ({ ...r, text: r.text.trim() }))
}

// What is merged, with what the open changes add, alter or remove on top.
export function combine(merged, planned) {
  const rules = merged.map((r) => ({ ...r, state: 'built' }))
  for (const { change, ...rule } of planned) {
    const at = rules.findIndex((r) => (rule.code && r.code === rule.code) || r.name === rule.name)
    if (rule.part === 'REMOVED' && at >= 0) rules[at] = { ...rules[at], state: 'removed', change }
    else if (rule.part === 'MODIFIED' && at >= 0) rules[at] = { ...rule, state: 'changed', change }
    else if (rule.part === 'ADDED') rules.push({ ...rule, state: 'planned', change })
  }
  return rules
}

const meta = (html, name) => html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`))?.[1] ?? ''
const section = (md, title) => md.split(/^(?=## )/m).find((p) => p.split('\n')[0].trim() === `## ${title}`)?.replace(/^.*\n/, '').trim() ?? ''
const words = (name) => name.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase())

const changeOf = (path) => path.match(/^openspec\/changes\/(?:archive\/(?:\d{4}-\d\d-\d\d-)?)?([^/]+)\//)?.[1]
const specFeature = (path) => path.match(/(?:^openspec\/|\/)specs\/([^/]+)\//)?.[1]

async function readHistory(repo, commit, features, agreements) {
  const out = await text(repo, ['log', '-400', '--no-merges', '--no-renames', '--name-status', '--format=%x1e%H%x1f%P%x1f%an%x1f%aI%x1f%s%x1f%b%x1f', commit,
    '--', 'openspec', 'product', 'design', 'app', 'agreements', 'features.json'])
  const commits = out.split('\x1e').slice(1).map((entry) => {
    const [hash, parents, who, at, subject, body, names] = entry.split('\x1f')
    return { hash, parent: parents.split(' ')[0], who, at, subject, body, files: names.trim().split('\n').filter(Boolean).map((l) => l.split('\t')).map(([status, path]) => ({ status, path })) }
  })
  // A reviewer only writes in the folder of the change, so first learn which features each change is about.
  const about = {}
  for (const { path } of commits.flatMap((c) => c.files)) if (changeOf(path) && specFeature(path)) (about[changeOf(path)] ??= new Set()).add(specFeature(path))
  return commits.map(({ files, subject, body, ...c }) => {
    const parts = new Set(files.flatMap(({ path }) => [
      ...(changeOf(path) ? about[changeOf(path)] ?? [] : []), specFeature(path),
      path.match(/^(?:design|app)\/([^/]+)\//)?.[1],
      /^(product\/|design\/looks\/|features\.json)/.test(path) ? 'product' : undefined,
      agreements[path.match(/^agreements\/([^/]+)\.json$/)?.[1]]?.from,
    ]))
    const [, change, verdict] = subject.match(/^(\S+): [\w-]+ ([\w-]+)$/) ?? []
    const byAgent = verdict && (c.who.endsWith(' agent') || / owner [\w-]+$/.test(subject)) // picking, taking over and giving back are done by a person
    const why = body.trim().split(/\n\s*\n/)[0]
    return {
      ...c, title: byAgent && why ? why : subject, change: byAgent ? change : undefined, verdict: byAgent ? verdict : undefined,
      why: body.match(/^Why: (.*)$/m)?.[1], model: body.match(/^Model: (.*)$/m)?.[1], startedBy: body.match(/^Started by: (.*)$/m)?.[1], codes: body.match(/^Specs: (.*)$/m)?.[1].split(' ') ?? [],
      parts: [...parts].filter((p) => p === 'product' || p === 'looks' || features.includes(p)),
      screens: files.filter(({ path }) => /^design\/(?!player\/).*\.(html|css|jsx)$/.test(path)),
    }
  })
}

// The tests of the product, in any language. The process has tests of its own, and they are not about the product.
const isTest = (path) => !/^(tools|\.agents|dashboard)\//.test(path) && /(\.(test|spec)\.\w+|_test\.\w+|Tests?\.\w+|\/test_[^/]+)$/.test(path)

const cache = new Map()
export async function readProject(repo, branch) {
  const { branches } = await listBranches(repo)
  const commit = branches.find((b) => b.name === branch)?.commit
  if (!commit) return undefined
  const key = `${branch} ${commit}`
  if (!cache.has(key)) {
    if (cache.size > 20) cache.clear()
    cache.set(key, read(repo, branch, commit).catch((e) => { cache.delete(key); throw e }))
  }
  return { ...(await cache.get(key)), branch }
}

async function read(repo, branch, commit) {
  const paths = (await text(repo, ['ls-tree', '-r', '-z', '--name-only', commit])).split('\0')
    .filter((p) => /^(features\.json|README\.md|agreements\/.*\.json|points\/[^/]+\/[^/]+\.json|openspec\/.*\/spec\.md|openspec\/changes\/.*\/proposal\.md|(openspec\/changes\/(?!archive\/)[^/]+|product)\/history\.jsonl|product\/.*\.md|design\/.*\.(html|css|md)|design\/(looks\/look-[a-z]\/)?parts\/[\w-]+\.jsx)$/.test(p) || isTest(p))
  const files = await readAll(repo, commit, paths)
  const json = (path) => { try { return JSON.parse(files[path]) } catch { return {} } }
  const list = (re) => paths.filter((p) => re.test(p))
  const people = json('features.json')
  const agreements = Object.fromEntries(list(/^agreements\//).map((p) => [basename(p, '.json'), json(p)]))
  const origin = (await text(repo, ['remote', 'get-url', 'origin'])).trim()
  const url = origin.replace(/^git@([^:]+):/, 'https://$1/').replace(/^(https?:\/\/)[^@/]*@/, '$1').replace(/\.git$/, '')

  const tests = {}
  for (const file of paths.filter(isTest)) files[file].split('\n').forEach((line, i) => {
    const name = line.match(/(['"`])(.*?\b[A-Z]{3}-\d+\.\d+\b.*?)\1/)?.[2]
    for (const code of name?.match(/\b[A-Z]{3}-\d+\.\d+\b/g) ?? []) (tests[code] ??= []).push({ file, line: i + 1, name })
  })

  // A look is a whole design system. All looks draw the same page, so there is one page and it is drawn once with each of them.
  const looks = paths.includes('design/looks/page.html') ? list(/^design\/looks\/look-[a-z]\/tokens\.css$/).map((p) => p.split('/')[2]) : []
  const notesOf = (folder, name) => section(files[`design/${folder}/references.md`] ?? '', name)
  const screens = list(/^design\/(?!player\/)[^/]+\/[^/]+\.html$/).flatMap((file) => {
    const [, folder] = file.split('/')
    const name = basename(file, '.html')
    const about = { codes: meta(files[file], 'spec').split(/\s+/).filter(Boolean), url: meta(files[file], 'app-url') }
    const oneLook = (look, more) => {
      const notes = notesOf('looks', look)
      return { ...about, look: true, feature: meta(files[file], 'screen').split('/')[0], name: `Look ${look.slice(-1).toUpperCase()}`, idea: notes.match(/^\*\*(.+?)\.?\*\*/)?.[1] ?? '', notes, ...more }
    }
    if (file === 'design/looks/page.html') return looks.map((look) => oneLook(look, { file: `${file}?mix=${look}`, css: `design/looks/${look}/tokens.css` }))
    if (folder === 'looks') return [oneLook(name, { file, css: `design/looks/${name}.css` })]
    return [{ ...about, file, look: false, css: 'design/tokens.css', feature: folder, name: words(name), idea: '', notes: notesOf(folder, name) }]
  })

  // page is where the living parts are shown. A system from before that has no such page, only its values and classes.
  const systems = paths.filter(isSystem).map((file) => {
    const look = file.match(/look-[a-z]/)?.[0] ?? ''
    const screen = screens.find((s) => s.look && s.css === file)
    const folder = file.replace(/tokens\.css$/, 'parts/')
    const parts = paths.filter((p) => p.startsWith(folder) && p.endsWith('.jsx')).map((p) => aboutPart(basename(p, '.jsx'), files[p]))
    return { file, look, name: screen?.name ?? 'The design system', idea: screen?.idea ?? '', values: valuesOf(files[file]), fonts: fontsOf(files[file]), parts,
      page: !parts.length ? '' : look ? `design/looks/system.html?mix=${look}` : 'design/system.html', missing: parts.length ? [] : missingParts(files[file]).map((p) => p.name) }
  }).filter((s, _i, all) => s.file !== 'design/tokens.css' || !all.some((o) => o.look) || screens.some((o) => o.css === s.file))

  const specs = (re) => list(re).flatMap((p) => readSpec(files[p], p).map((r) => ({ ...r, change: changeOf(p) })))
  const features = Object.entries(people).map(([id, { code = '', owner = '', uses = [] }]) => ({
    id, code, owner, name: words(id),
    uses: uses.map((name) => ({ name, from: agreements[name]?.from ?? '', what: agreements[name]?.what ?? '' })),
    gives: Object.entries(agreements).filter(([, a]) => a.from === id).map(([name, a]) => ({ name, what: a.what ?? '', to: Object.keys(people).filter((f) => people[f].uses?.includes(name)) })),
    rules: combine(specs(new RegExp(`^openspec/specs/${id}/`)), specs(new RegExp(`^openspec/changes/(?!archive/)[^/]+/specs/${id}/`))),
  }))

  // The change this branch is for, and who has it now: the agents, or the person who took it over. See tools/person.js.
  const change = branch.match(/^(?:feature|test)\/([a-z0-9-]+)$/)?.[1]
  const home = change === 'start' ? 'product' : `openspec/changes/${change}`
  const about = change === 'start' ? 'product' : (await text(repo, ['ls-tree', '--name-only', `${commit}:${home}/specs`]).catch(() => '')).split('\n')[0]
  const last = files[`${home}/history.jsonl`]?.split('\n').filter(Boolean).map((l) => JSON.parse(l)).at(-1)
  const merged = last?.role === 'merger' && last.status === 'approved'
  const turn = change && about && !merged ? { change, part: about, ...(last?.status === 'took-over' ? { by: last.by, at: last.at } : {}), started: Boolean(last) } : undefined

  // What reviewers found and what somebody asked for, see tools/points.js. The newest first, and what must be solved before what is small.
  const points = list(/^points\//).map((file) => ({ ...json(file), file, for: file.split('/')[1] })).filter((p) => p.text)
    .sort((a, b) => Number(b.must) - Number(a.must) || String(b.at).localeCompare(String(a.at)) || a.file.localeCompare(b.file, 'en', { numeric: true }))

  return {
    commit, url, points, turn, title: files['product/plan.md']?.match(/^# (.+)$/m)?.[1].split(' — ')[0] ?? files['README.md']?.match(/^# (.+)$/m)?.[1] ?? words(url.split('/').at(-1)),
    plan: files['product/plan.md']?.replace(/^# .*\n/, '') ?? '', brief: files['product/brief.md'] ?? '', architecture: files['product/architecture.md'] ?? '',
    features, screens, systems, tests, history: await readHistory(repo, commit, Object.keys(people), agreements),
  }
}

async function readSheet(repo, commit, file) {
  const paths = (await text(repo, ['ls-tree', '-r', '-z', '--name-only', commit, '--', 'design/'])).split('\0')
  if (!isSystem(file) || !paths.includes(file)) return undefined
  const own = paths.filter((p) => (file.includes('/looks/') ? p === file.replace(/css$/, 'html') : /^design\/(?!looks\/)[^/]+\/[^/]+\.html$/.test(p)))
  const files = await readAll(repo, commit, [file, ...own])
  return sheet({ file, css: files[file], at: `/files/${commit}`, title: 'Design system', screens: own.map((p) => files[p]),
    pictures: paths.filter((p) => !p.startsWith('design/looks/') && (/\.(svg|png|jpg|webp)$/.test(p) || (/\/motion\/[^/]+\.json$/.test(p) && !p.endsWith('.states.json')))) })
}

// A page on another website could also send something to this address, so a change only counts when it comes from the dashboard itself.
async function readBody(request) {
  const from = URL.canParse(request.headers.origin) && new URL(request.headers.origin).host
  if (from !== request.headers.host || !/^application\/json\b/.test(request.headers['content-type'] ?? '')) throw new Problem(403, 'Only the dashboard itself can change something.')
  let body = ''
  for await (const part of request) if ((body += part).length > 20_000) throw new Problem(413, 'That is too much at once.')
  try { return JSON.parse(body) } catch { throw new Problem(400, 'This could not be read.') }
}

// Agents write the screens, and a screen can have scripts so it moves and reacts. So the screens have an address of their own, apart from the dashboard:
// the browser then keeps the two apart, and they only send each other messages, see frame.js. A screen can load files of this project and nothing else.
// It can't read the dashboard, change the project or send anything to the internet.
const boxed = (home) => `sandbox allow-scripts allow-same-origin allow-forms; default-src 'none'; form-action 'none'; script-src ${home} 'unsafe-inline' 'wasm-unsafe-eval'; style-src ${home} 'unsafe-inline'; font-src ${home} data:; img-src ${home} data: blob:; media-src ${home} data: blob:; connect-src ${home}/files/ data: blob:`
const inFrame = () => `<script>${readFileSync(new URL('./frame.js', import.meta.url), 'utf8')}</script>`

// The files of one commit, for tools/design.js.
const lists = new Map()
const filesAt = (repo, commit) => ({
  read: (path) => git(repo, ['cat-file', 'blob', `${commit}:${path}`]).catch(() => undefined),
  list: async (folder) => {
    if (lists.size > 40) lists.clear()
    if (!lists.has(commit)) lists.set(commit, text(repo, ['ls-tree', '-r', '-z', '--name-only', commit, '--', 'design/']).then((t) => t.split('\0')))
    return (await lists.get(commit)).filter((p) => p.startsWith(`${folder}/`))
  },
})

const answer = (response) => (status, body, headers) => { response.writeHead(status, headers); response.end(body) }
const asJson = (send) => (status, value) => send(status, JSON.stringify(value), { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
const safely = (work) => async (request, response, next) => {
  const send = answer(response), json = asJson(send)
  try { await work({ request, url: new URL(request.url, 'http://localhost'), send, json, next }) } catch (error) {
    if (error instanceof Problem) return json(error.status, { error: error.message })
    console.error(error)
    json(500, { error: 'The project could not be read.' })
  }
}

// The address of the screens: /files/<commit>/design/... (see tools/design.js), /system/<commit>/design/....css and /fonts/....
export const serveScreens = (repo) => new Promise((done) => {
  const server = createServer(safely(async ({ request, url, send, json }) => {
    const home = `http://${request.headers.host?.match(/^localhost:\d+$/)?.[0] ?? 'localhost'}`
    const drawn = (status, body, type, cache = 'no-cache') => send(status, body, { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff', 'content-security-policy': boxed(home) })
    const path = decodeURIComponent(url.pathname)
    const font = path.match(/^\/fonts\/([a-z0-9-]+\.woff2)$/)
    if (font) {
      const found = await getFont(url.searchParams.get('of') ?? '')
      return font[1] in found.files ? drawn(200, found.files[font[1]], 'font/woff2', 'public, max-age=86400') : json(404, { error: 'No such font.' })
    }
    const system = path.match(/^\/system\/([0-9a-f]{40})\/(design\/[\w/.-]+\.css)$/)
    if (system) {
      const page = await readSheet(repo, system[1], system[2])
      return page ? drawn(200, page + `<script type="module" src="/files/${system[1]}/design/player/play.js"></script>${inFrame()}`, 'text/html; charset=utf-8') : json(404, { error: 'No such design system.' })
    }
    const file = path.match(/^\/files\/([0-9a-f]{40})\/([^\0\n]+)$/)
    if (!file || request.method !== 'GET') return json(404, { error: 'No such file.' })
    const { status, type, body } = await respond(filesAt(repo, file[1]), file[2], url.searchParams, { at: `/files/${file[1]}`, extra: inFrame() })
    if (status === 404 && file[2].endsWith('.html')) return drawn(404, `<!doctype html><html data-missing>${inFrame()}`, 'text/html; charset=utf-8')
    // Pictures and fonts of one commit never change. Pages and scripts are made here, so a newer dashboard can make them differently.
    drawn(status, body, type, status === 200 && /^(image|font|video)\//.test(type) ? 'public, max-age=31536000, immutable' : undefined)
  })).listen(0, 'localhost', () => done(`http://localhost:${server.address().port}`))
  server.unref() // it ends together with the dashboard
})

// Who is at this computer. Without a GitHub sign-in somebody can still look.
const me = () => { try { const { login, name } = who(); return { login, name } } catch { return null } }

// The dashboard itself.
// GET  /api/branches, /api/project?branch=... and /api/font?name=...
// POST /api/system, /api/pick, /api/tidy and /api/turn
export const handler = (repo) => {
  const screens = serveScreens(repo)
  return safely(async ({ request, url, json, next }) => {
    if (request.method === 'POST' && url.pathname === '/api/system') { const saved = await save(repo, await readBody(request)); fetched = 0; return json(200, saved) }
    if (request.method === 'POST' && url.pathname === '/api/pick') return json(200, await pick(repo, await readBody(request)))
    if (request.method === 'POST' && url.pathname === '/api/tidy') return json(200, await tidy(repo, await readBody(request)))
    if (request.method === 'POST' && url.pathname === '/api/turn') { const done = await turn(repo, await readBody(request)); fetched = 0; return json(200, done) }
    if (request.method !== 'GET') return next()
    if (url.pathname === '/api/branches') return json(200, { ...(await listBranches(repo)), screens: await screens, me: me() })
    if (url.pathname === '/api/font') return json(200, { faces: (await getFont(url.searchParams.get('name') ?? '')).faces })
    if (url.pathname !== '/api/project') return next()
    const project = await readProject(repo, url.searchParams.get('branch') ?? '')
    return project ? json(200, project) : json(404, { error: 'This branch does not exist.' })
  })
}
