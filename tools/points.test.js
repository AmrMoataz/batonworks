import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openFor, pointsText, readPoints, savePoints, settle } from './points.js'

const tools = fileURLToPath(new URL('.', import.meta.url))
const here = process.cwd()
process.chdir(mkdtempSync(join(tmpdir(), 'points-')))
after(() => process.chdir(here))
writeFileSync('features.json', JSON.stringify({ shop: {}, journal: {} }))
for (const [change, feature] of [['v1-shop', 'shop'], ['v1-journal', 'journal'], ['later', 'journal']]) mkdirSync(`openspec/changes/${change}/specs/${feature}`, { recursive: true })

const ids = (role, change) => openFor(role, change).map((p) => p.id)
let step = 0
const does = (role, change, answer) => {
  const result = settle({ summary: '', details: '', ...answer }, role, change)
  savePoints(result, { role, change, step: ++step, at: '2026-01-01T00:00:00Z' })
  return result.status
}

test('what a reviewer finds stays on the list until that reviewer closes it', () => {
  does('architecture-reviewer', 'start', { status: 'rejected', points: [{ text: 'No way to read keys.' }, { text: 'No page for articles.' }, { text: 'The path of the articles is wrong.', must: false, for: 'journal' }] })
  assert.deepEqual(ids('architect', 'start'), ['start-1-3', 'start-1-1', 'start-1-2'])
  assert.equal(does('architect', 'start', { status: 'failed', summary: 'It reached the limit.' }), 'failed')
  assert.equal(does('architect', 'start', { status: 'done', closed: ['start-1-1', 'start-1-2'] }), 'done')
  assert.equal(ids('architect', 'start').length, 3) // whoever did the work can't close it

  assert.equal(does('architecture-reviewer', 'start', { status: 'approved', closed: ['start-1-1'] }), 'failed') // and what about the other one?
  assert.equal(ids('architect', 'start').length, 3)
  assert.equal(does('architecture-reviewer', 'start', { status: 'rejected', closed: ['start-1-1'], summary: 'One is left.' }), 'rejected')
  assert.deepEqual(ids('architect', 'start'), ['start-1-3', 'start-1-2']) // it is on the list already, so it is not added again
  assert.equal(does('architecture-reviewer', 'start', { status: 'approved', closed: ['start-1-2', 'no-such-id', 7] }), 'approved')
  assert.deepEqual(ids('architect', 'start'), ['start-1-3'])
})

test('a small point for another feature waits there, also for a later change', () => {
  assert.deepEqual(ids('coder', 'v1-shop'), [])
  for (const change of ['v1-journal', 'later']) assert.deepEqual(ids('coder', change), ['start-1-3'])
  assert.match(pointsText('coder', 'v1-journal'), /start-1-3 \(small, for journal, from the architecture-reviewer\): The path of the articles is wrong\./)
  assert.equal(does('code-reviewer', 'v1-journal', { status: 'approved' }), 'approved') // small, so it stops nothing
  assert.deepEqual(ids('coder', 'later'), ['start-1-3'])
  does('code-reviewer', 'v1-journal', { status: 'approved', closed: ['start-1-3'] })
  assert.deepEqual(ids('coder', 'later'), [])
  assert.equal(readPoints().find((p) => p.id === 'start-1-3').closed.by, 'code-reviewer')
})

test('a question is a point too, and the reviewer of the answer closes it', () => {
  does('coder', 'v1-shop', { status: 'needs-design', summary: 'A screen is missing.', details: 'The empty cart.' })
  does('designer', 'v1-shop', { status: 'done' })
  does('design-reviewer', 'v1-shop', { status: 'rejected', points: [{ text: 'Hard to read.' }] })
  const [asked, found] = openFor('designer', 'v1-shop')
  assert.match(asked.text, /empty cart/) // the designer still knows what was asked
  assert.equal(does('design-reviewer', 'v1-shop', { status: 'approved', closed: [found.id] }), 'failed')
  assert.equal(does('code-reviewer', 'v1-shop', { status: 'approved' }), 'approved') // not a question for this reviewer
  assert.equal(does('design-reviewer', 'v1-shop', { status: 'approved', closed: [found.id, asked.id] }), 'approved')
  does('owner', 'start', { status: 'sent-back', details: 'Warmer, please.' })
  assert.match(pointsText('look-reviewer', 'start'), /Warmer, please\.[^]*only approve when these are all solved: start-/)
})

test('a point about a drawing stays open until the drawing is right, also when the built page is', () => {
  does('design-reviewer', 'later', { status: 'approved', points: [{ text: 'The Danish screen says "Satin shirt".', must: false }] })
  does('code-reviewer', 'later', { status: 'approved', points: [{ text: 'The drawing has an old price.', drawing: true }, { text: 'A name could be clearer.' }] })
  const [satin, price, name] = ids('coder', 'later')
  assert.match(pointsText('coder', 'later'), /about a drawing\): The Danish[^]*build the page the way the point says/)
  assert.match(pointsText('code-reviewer', 'later'), /You can't close one about a drawing/)
  does('code-reviewer', 'later', { status: 'approved', closed: [satin, price, name] })
  assert.deepEqual(ids('coder', 'later'), [satin, price])
  does('code-reviewer', 'later', { status: 'rejected', points: [{ text: 'Another old price.', drawing: true }, { text: 'The total is wrong.' }] })
  assert.deepEqual(openFor('coder', 'later').map((p) => p.must), [false, false, false, true]) // the coder can't draw, so a drawing never stops the code
  does('code-reviewer', 'later', { status: 'approved', closed: ids('coder', 'later') })
  does('design-reviewer', 'later', { status: 'approved', closed: ids('designer', 'later') })
  assert.deepEqual(ids('coder', 'later'), [])
})

test('rejected without points means that the whole report has to be solved', () => {
  does('code-reviewer', 'v1-shop', { status: 'rejected', summary: 'Not good.', details: { a: 'The total is wrong.' }, points: 'none' })
  const [p] = openFor('coder', 'v1-shop')
  assert.ok(p.must && /The total is wrong/.test(p.text))
  does('code-reviewer', 'v1-shop', { status: 'approved', closed: [p.id], points: [{ text: 'A name could be clearer.', must: true, for: '../../tools' }, {}, { text: ' ' }] })
  const [small, ...more] = openFor('coder', 'v1-shop')
  assert.deepEqual([small.must, small.for, more.length], [false, 'shop', 0]) // approved, so it stops nothing. And a feature that does not exist is not a folder
})

test('the owner can close a point by hand', () => {
  const [p] = openFor('coder', 'v1-shop')
  const run = (...args) => spawnSync(process.execPath, [`${tools}points.js`, ...args], { encoding: 'utf8' })
  assert.match(run().stdout, new RegExp(`shop · ${p.id} · small`))
  assert.equal(run('close', p.id).status, 1)
  assert.equal(run('close', p.id, 'The name is fine.').status, 0)
  assert.deepEqual([ids('coder', 'v1-shop').length, readPoints().find((q) => q.id === p.id).closed.why], [0, 'The name is fine.'])
})

test('two people who close the same point do not get in each other\'s way', () => {
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const close = (by) => { writeFileSync('points/shop/x-1-1.json', `{ "id": "x-1-1", "closed": { "by": "${by}" } }\n`); git('add', '-A'); git('commit', '-qm', by) }
  git('init', '-q', '-b', 'staging')
  close('nobody')
  git('switch', '-qc', 'mine')
  close('me')
  git('switch', '-q', 'staging')
  close('you')
  git('switch', '-q', 'mine')
  assert.throws(() => git('merge', 'staging'))
  const r = spawnSync(process.execPath, [`${tools}bring-in.js`], { encoding: 'utf8', env: { ...process.env, CHANGE: 'v1-shop', GITHUB_ENV: 'env.txt' } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(JSON.parse(readFileSync('points/shop/x-1-1.json', 'utf8')).closed.by, 'you')
  assert.ok(!git('status', '--porcelain').includes('U') && !existsSync('.git/MERGE_HEAD') && !existsSync('env.txt'))
})
