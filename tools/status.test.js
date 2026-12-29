import assert from 'node:assert/strict'
import { test } from 'node:test'
import { turnOf } from './status.js'

const h = (role, status, more) => ({ role, status, summary: '', details: '', ...more })
const turn = (history, more) => turnOf({ change: 'a-title', history, me: 'ann', ...more })

test('it says who has a change, and what you can do', () => {
  assert.match(turn([h('coder', 'done')], { running: { role: 'code-reviewer', since: Date.now() - 180_000 } }).join(' '), /^Working now the code reviewer, for 3 min/)
  assert.match(turn([h('owner', 'took-over', { by: 'ann' })]).join(' '), /^Waits for you .*baton give a-title/)
  assert.deepEqual(turn([h('owner', 'took-over', { by: 'bob' })]), ['Somebody has it', 'bob took it over'])
  assert.match(turn([h('look-designer', 'done'), h('look-reviewer', 'approved')], { change: 'start' }).join(' '), /^Waits for you pick a look/)
  assert.match(turn([h('coder', 'done')]).join(' '), /^Waits for you nobody goes on with it\. Next is the code reviewer/)
  assert.match(turn([h('coder', 'done', { usd: 6 })], { total: 5 }).join(' '), /^Waits for you it stopped: it has cost \$6/)
  assert.equal(turn([])[0], 'Not started')
  assert.deepEqual(turn([h('coder', 'done')], { owner: 'bob' }), ['Waits for somebody else', 'it is the turn of bob'])
  assert.equal(turn([h('coder', 'done')], { owner: 'ann' })[0], 'Waits for you')
})
