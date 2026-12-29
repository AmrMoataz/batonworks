import { test } from 'node:test'
import assert from 'node:assert/strict'
import { refusal, runWithLimit } from './limit.js'

const run = (js, options) => runWithLimit(process.execPath, ['-e', js], { limit: 1, every: 0.05, stdio: 'ignore', ...options })
const forEver = 'setInterval(() => {}, 1000)'

test('a step that stays under the limit is left alone', async () => assert.equal(await run('setTimeout(() => {}, 300)', { spent: () => 0.99 }), undefined))

test('a step that reaches the limit is stopped', async () => {
  let usd = 0
  assert.match(await run(forEver, { spent: () => (usd += 0.3) }), /spending limit of \$1\.00/)
})

test('a step is stopped when nobody can see what it costs, but not for one missed look', async () => {
  assert.match(await run(forEver, { spent: () => null }), /could not see/)
  let looks = 0
  assert.equal(await run('setTimeout(() => {}, 600)', { spent: () => (++looks % 3 ? null : 0) }), undefined)
})

test('without a limit nobody has to know what it costs', async () => {
  let asked = 0
  assert.equal(await run('setTimeout(() => {}, 600)', { limit: Infinity, spent: () => { asked++; return null } }), undefined)
  assert.equal(asked, 0)
})

test('a step that takes too long is stopped', async () => assert.match(await run(forEver, { spent: () => 0, minutes: 0.003 }), /not finished/))

test('a person can stop it at once', async () => {
  const cancel = new AbortController()
  setTimeout(() => cancel.abort('A person stopped it.'), 200)
  assert.equal(await run(forEver, { spent: () => 0, every: 60, signal: cancel.signal }), 'A person stopped it.')
  assert.equal(await run(forEver, { spent: () => 0, every: 60, signal: cancel.signal }), 'A person stopped it.')
})

test('the runner sees that the AI service refuses to go on', async () => {
  let tail
  const js = "console.log('Working.'); console.error('\\x1b[91m\\x1b[1mError: \\x1b[0mThis request requires more credits, or fewer max_tokens. You can only afford 75520.')"
  await run(js, { spent: () => 0, stdio: ['ignore', 'pipe', 'pipe'], output: (t) => { tail = t } })
  assert.match(refusal(tail), /^Error: This request requires more credits/)
  for (const fine of ['', 'All done.', 'Error: the page asks for an invalid api key\nFixed it.', 'Error: a test fails']) assert.equal(refusal(fine), undefined)
})

test('a program the agent left running does not hold up the step', async () => {
  const js = "require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 8000)'], { stdio: 'inherit', detached: true }).unref()"
  const start = Date.now()
  await run(js, { spent: () => 0, stdio: ['ignore', 'pipe', 'pipe'], output: () => {} })
  assert.ok(Date.now() - start < 5000)
})

test('a command that does not exist is not a success', async () =>
  assert.match(await runWithLimit('no-such-command-here', [], { limit: 1, spent: () => 0, every: 0.05, stdio: 'ignore' }), /could not start/))
