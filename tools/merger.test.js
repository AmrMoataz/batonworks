import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { mergeCheck } from './merger.js'

// NODE_TEST_CONTEXT would make the inner test runs report to this one.
const { NODE_TEST_CONTEXT, ...env } = process.env
const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'core.autocrlf=false', ...args])
const write = (files) => { for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) } }
const expects = (time) => `import { test } from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs'
test('first time', () => assert.equal(JSON.parse(readFileSync('agreements/free-times.json')).gives, '${time}'))`
const passes = "import { test } from 'node:test'; test('ok', () => {})"
const fails = "import { test } from 'node:test'; test('no', () => { throw new Error('broken') })"

// A project with two features on staging, then a change to the calendar.
function project(onStaging, change) {
  process.chdir(mkdtempSync(join(tmpdir(), 'merger-')))
  git('init', '-q')
  write({
    'features.json': JSON.stringify({ booking: { uses: ['free-times'] }, calendar: { uses: [] } }),
    'agreements/free-times.json': '{ "gives": "09:00" }\n',
    'app/booking/a.test.js': expects('09:00'), 'app/calendar/a.test.js': passes, 'package.json': '{"type":"module"}',
    'openspec/changes/new/proposal.md': '## Why\n\nPeople asked.\n\n## What Changes\n\n- x\n', 'openspec/changes/new/specs/calendar/spec.md': '',
    ...onStaging,
  })
  git('add', '-A'); git('commit', '-qm', 'staging'); git('update-ref', 'refs/remotes/origin/staging', 'HEAD')
  write(change); git('add', '-A'); git('commit', '-qm', 'change', '--allow-empty')
  return mergeCheck('new', 'staging', env)
}

test('a change nobody else relies on is approved, and nobody is told', () => {
  const r = project({}, { 'app/calendar/b.js': '' })
  assert.equal(r.status, 'approved')
  assert.deepEqual(r.tells, [])
})

test('a changed agreement goes ahead, and the other owner is told that their tests fail', () => {
  const r = project({}, { 'agreements/free-times.json': '{ "gives": "09:00-10:30" }\n' })
  assert.equal(r.status, 'approved')
  assert.equal(r.tells.length, 1)
  const [t] = r.tells
  assert.deepEqual([t.feature, t.from, t.agreement, t.ok, t.why], ['booking', 'calendar', 'free-times', false, 'People asked.'])
  assert.match(t.diff, /^-.*"09:00"[\s\S]*^\+.*"09:00-10:30"/m)
})

test('a changed agreement that breaks nothing is told as well', () => {
  const r = project({}, { 'agreements/free-times.json': '{ "gives": "09:00", "also": 1 }\n' })
  assert.deepEqual([r.status, r.tells[0].ok], ['approved', true])
})

test('own failing or missing tests are sent back', () => {
  assert.equal(project({}, { 'app/calendar/a.test.js': fails }).status, 'rejected')
  assert.equal(project({ 'app/calendar/a.test.js': '', 'app/calendar/a.js': '' }, { 'app/calendar/a.test.js': fails }).status, 'rejected')
})

test('breaking another feature by accident is sent back', () =>
  assert.match(project({}, { 'app/booking/a.test.js': fails }).summary, /booking/))

test('a feature that was already broken does not hold up others', () =>
  assert.equal(project({ 'app/booking/a.test.js': fails }, { 'app/calendar/b.js': '' }).status, 'approved'))
