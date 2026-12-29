import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { fakeLooks } from '../../tools/fake-looks.js'
import { readProject, serveScreens } from './project.mjs'
import { pick, tidy, turn } from './save.mjs'

const dir = mkdtempSync(join(tmpdir(), 'dashboard-looks-'))
const repo = join(dir, 'repo')
let project
before(async () => {
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=T', '-c', 'user.email=t@t.invalid', ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
  execFileSync('git', ['init', '-q', '--bare', join(dir, 'origin.git')])
  execFileSync('git', ['init', '-q', '-b', 'feature/start', repo])
  const files = { ...fakeLooks({ screen: 'shop/home', spec: 'SHP-1.1' }), 'product/brief.md': 'secret plans', 'design/looks/assets/photo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>' }
  for (const [file, text] of Object.entries(files)) { mkdirSync(dirname(join(repo, file)), { recursive: true }); writeFileSync(join(repo, file), text) }
  git('add', '.'); git('commit', '-qm', 'Looks'); git('remote', 'add', 'origin', join(dir, 'origin.git')); git('push', '-q', 'origin', 'feature/start')
  project = await readProject(repo, 'feature/start')
})
after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }))

test('three living looks are one page and three design systems with the same parts', () => {
  assert.deepEqual(project.screens.map((s) => [s.name, s.file, s.feature, s.codes.join()]), ['a', 'b', 'c'].map((l) => [`Look ${l.toUpperCase()}`, `design/looks/page.html?mix=look-${l}`, 'shop', 'SHP-1.1']))
  assert.deepEqual(project.systems.map((s) => [s.look, s.parts.length, s.page]), ['a', 'b', 'c'].map((l) => [`look-${l}`, 10, `design/looks/system.html?mix=look-${l}`]))
})

test('the address of the screens gives a mix, and nothing outside the design', async () => {
  const at = `${await serveScreens(repo)}/files/${project.commit}`
  const page = await fetch(`${at}/design/looks/page.html?mix=look-a,logo=look-c`)
  const body = await page.text()
  assert.ok(page.ok && body.includes('look-c/parts/logo.css') && body.includes('look-a/parts/card.css'))
  assert.match(page.headers.get('content-security-policy'), /default-src 'none'; form-action 'none'/)
  assert.equal((await fetch(`${at}/design/looks/assets/photo.svg`)).headers.get('content-type'), 'image/svg+xml')
  for (const path of ['product/brief.md', '.git/config', 'design/..%2fproduct/brief.md']) assert.equal((await fetch(`${at}/${path}`)).status, 404, path)
})

test('a mix that makes no sense never reaches GitHub', async () => {
  for (const mix of [undefined, 'look-z', 'look-a logo=look-z', 'look-a logo=look-b; rm', 'look-a --ref=x']) await assert.rejects(pick(repo, { branch: 'feature/start', mix }), /no such look/)
  await assert.rejects(pick(repo, { branch: 'staging', mix: 'look-a' }), /no such look/)
})

test('tidy up starts the tool of the process, and shows its reason when it does not start', async () => {
  const calls = []
  const start = async (cmd, args, cwd) => { calls.push([args.slice(1), cwd]); return 'something\nhttps://github.com/x/y/pull/7' }
  assert.deepEqual(await tidy(repo, { branch: 'staging', feature: 'shop' }, start), { link: 'https://github.com/x/y/pull/7' })
  assert.deepEqual(calls, [[['shop', 'staging'], repo]])
  for (const [branch, feature] of [['staging', '../x'], ['staging', undefined], ['--base', 'shop'], ['feature/v1-shop', 'shop'], ['test/v1-shop', 'shop']]) await assert.rejects(tidy(repo, { branch, feature }, start), /nothing to tidy up/)
  assert.equal(calls.length, 1)
  await assert.rejects(tidy(repo, { branch: 'staging', feature: 'shop' }, async () => { throw Object.assign(new Error('Already busy.\n'), { code: 2 }) }), { status: 409, message: 'Already busy.' })
})

test('take over and give back go to the tool of the process', async () => {
  const calls = []
  const start = async (cmd, args) => { calls.push(args.slice(1)); return 'It is yours now.' }
  assert.deepEqual(await turn(repo, { branch: 'feature/v1-shop', what: 'take-over' }, start), { says: 'It is yours now.' })
  await turn(repo, { branch: 'test/v1-shop', what: 'give-back', said: 'Shorter; "title"' }, start)
  assert.deepEqual(calls, [['take-over', 'feature/v1-shop', ''], ['give-back', 'test/v1-shop', 'Shorter; "title"']])
  for (const ask of [{ branch: 'staging', what: 'take-over' }, { branch: 'feature/x', what: 'merge' }, { branch: 'feature/--x y', what: 'take-over' }, {}]) await assert.rejects(turn(repo, ask, start), { status: 400 })
  assert.equal(calls.length, 2)
})

test('it says who has a change, until it is merged', async () => {
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=T', '-c', 'user.email=t@t.invalid', ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
  const home = join(repo, 'openspec/changes/v1-shop')
  const at = async (...entries) => {
    writeFileSync(join(home, 'history.jsonl'), entries.map((e) => `${JSON.stringify(e)}\n`).join(''))
    git('add', '.'); git('commit', '-qm', `v1-shop: owner ${entries.at(-1)?.status ?? 'began'}`, '-m', 'Why.', '-m', 'Step: 1\nStarted by: ann'); git('push', '-q', 'origin', 'HEAD:refs/heads/feature/v1-shop')
    git('fetch', '-q', 'origin')
    return readProject(repo, 'feature/v1-shop')
  }
  assert.deepEqual(project.turn, { change: 'start', part: 'product', started: false })
  mkdirSync(join(home, 'specs/shop'), { recursive: true }); writeFileSync(join(home, 'specs/shop/.gitkeep'), '')
  assert.deepEqual((await at()).turn, { change: 'v1-shop', part: 'shop', started: false })
  const coder = { role: 'coder', status: 'done' }, took = { role: 'owner', status: 'took-over', by: 'ann', at: '2026-12-29T10:00:00Z' }
  const taken = await at(coder, took)
  assert.deepEqual(taken.turn, { change: 'v1-shop', part: 'shop', by: 'ann', at: took.at, started: true })
  assert.deepEqual([taken.history[0].verdict, taken.history[0].startedBy, taken.history[0].who], ['took-over', 'ann', 'T'])
  assert.deepEqual((await at(coder, took, { role: 'owner', status: 'gave-back', by: 'ann' })).turn, { change: 'v1-shop', part: 'shop', started: true })
  assert.equal((await at(coder, { role: 'merger', status: 'approved' })).turn, undefined)
})
