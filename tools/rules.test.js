import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isRunOf, before, featureOf, limitsOf, next, roles, MAX_STEPS, START } from './rules.js'

const h = (...steps) => steps.map((s) => { const [role, status] = s.split(' '); return { role, status } })
const blocked = 'coder needs-design', drawn = 'designer done', no = 'design-reviewer rejected', yes = 'design-reviewer approved'

test('a new change starts with the coder', () => assert.deepEqual(next([]), { run: 'coder' }))

test('a missing screen goes to the designer, is reviewed, and comes back to the coder', () => {
  assert.deepEqual(next(h(blocked)), { run: 'designer' })
  assert.deepEqual(next(h(blocked, drawn)), { run: 'design-reviewer' })
  assert.deepEqual(next(h(blocked, drawn, no)), { run: 'designer' })
  assert.deepEqual(next(h(blocked, drawn, yes)), { run: 'coder' })
})

test('the third design rejection goes ahead and asks the owner to look', () =>
  assert.deepEqual(next(h(blocked, drawn, no, drawn, no, drawn, no)), { run: 'coder', look: true }))

test('a second missing screen gets its own three rounds', () =>
  assert.deepEqual(next(h(blocked, drawn, no, drawn, no, drawn, yes, blocked, drawn, no)), { run: 'designer' }))

test('a wrong spec goes to the spec writer, is reviewed, and comes back to the coder', () => {
  assert.deepEqual(next(h('code-reviewer needs-spec')), { run: 'spec-writer' })
  assert.deepEqual(next(h('coder needs-spec')), { run: 'spec-writer' })
  assert.deepEqual(next(h('spec-writer done')), { run: 'spec-reviewer' })
  assert.deepEqual(next(h('spec-writer done', 'spec-reviewer rejected')), { run: 'spec-writer' })
  assert.deepEqual(next(h('spec-writer done', 'spec-reviewer approved')), { run: 'coder' })
  assert.deepEqual(next(h(...Array(3).fill('spec-reviewer rejected'))), { run: 'coder', look: true })
})

test('the spec writer can only change the spec of its own change', () => {
  const may = roles['spec-writer'].may('booking', 'follow-1')
  assert.ok(may.test('openspec/changes/follow-1/specs/booking/pick-time/spec.md') && may.test('openspec/changes/follow-1/proposal.md'))
  for (const f of ['openspec/changes/follow-1/specs/calendar/free-times/spec.md', 'openspec/specs/booking/pick-time/spec.md',
    'openspec/changes/follow-1/request.md', 'openspec/changes/follow-1/history.jsonl', 'agreements/free-times.json', 'app/booking/pick-time.js'])
    assert.ok(!may.test(f), f)
})

test('finished code is reviewed, checked together with the rest and merged, or sent back', () => {
  assert.deepEqual(next(h('coder done')), { run: 'code-reviewer' })
  assert.deepEqual(next(h('coder done', 'code-reviewer rejected')), { run: 'coder' })
  assert.deepEqual(next(h('coder done', 'code-reviewer approved')), { run: 'merger' })
  assert.deepEqual(next(h('code-reviewer approved', 'merger rejected')), { run: 'coder' })
  assert.deepEqual(next(h('code-reviewer approved', 'merger approved')), { merge: true })
})

test('failing tests are never merged, however often they are tried', () =>
  assert.match(next(h('merger rejected', 'coder done', 'merger rejected', 'coder done', 'merger rejected')).stop, /still fail/))

test('a coder can only change its own feature', () => {
  const here = process.cwd()
  process.chdir(mkdtempSync(join(tmpdir(), 'rules-'))) // a product without stack.json, whatever this one has
  const may = roles.coder.may('booking', 'book-a-time')
  process.chdir(here)
  assert.ok(may.test('app/booking/index.html') && may.test('openspec/changes/book-a-time/tasks.md'))
  for (const f of ['app/calendar/free-times.js', 'agreements/free-times.json', 'design/booking/a.html', 'app/booking-2/a.js', 'openspec/changes/book-a-time/proposal.md'])
    assert.ok(!may.test(f), f)
})

test('a failed step is tried again, and stops after three in a row', () => {
  assert.deepEqual(next(h('coder failed')), { run: 'coder' })
  assert.deepEqual(next(h(drawn, 'coder failed', 'coder failed')), { run: 'coder' })
  assert.equal(next(h(drawn, 'coder failed', 'coder failed', 'coder failed')).look, true)
  assert.match(next(h('coder failed', 'coder failed', 'coder failed')).stop, /3 times/)
})

test('a new project: plan, review, three looks, review, and then the owner picks', () => {
  assert.deepEqual(next(h('planner done')), { run: 'plan-reviewer' })
  assert.deepEqual(next(h('planner done', 'plan-reviewer rejected')), { run: 'planner' })
  assert.deepEqual(next(h('plan-reviewer approved')), { run: 'look-designer' })
  assert.deepEqual(next(h('look-designer done')), { run: 'look-reviewer' })
  assert.deepEqual(next(h('look-reviewer rejected')), { run: 'look-designer' })
  for (const steps of [['look-reviewer approved'], Array(3).fill('look-reviewer rejected')]) assert.equal(next(h(...steps)).pick, true)
  assert.deepEqual(next(h('look-reviewer approved', 'owner picked')), { run: 'architect' })
  assert.deepEqual(next(h('look-reviewer approved', 'owner sent-back')), { run: 'look-designer' })
  assert.deepEqual(next(h(...Array(3).fill('look-reviewer rejected'), 'owner sent-back', 'look-designer done', 'look-reviewer rejected')), { run: 'look-designer' })
  assert.equal(next(h('look-reviewer approved', 'owner failed')).pick, true)
  assert.equal(featureOf(START), 'looks')
})

test('a mix goes to the designer and the reviewer before anything is built on it', () => {
  const mixed = ['look-reviewer approved', 'owner mixed']
  assert.deepEqual(next(h(...mixed)), { run: 'look-designer' })
  assert.deepEqual(next(h(...mixed, 'look-designer done')), { run: 'look-reviewer' })
  assert.deepEqual(next(h(...mixed, 'look-designer done', 'look-reviewer approved')), { run: 'architect' })
  assert.deepEqual(next(h(...Array(2).fill('look-reviewer rejected'), 'owner mixed', 'look-designer done', 'look-reviewer rejected')), { run: 'look-designer' })
  assert.deepEqual(next(h('owner mixed', ...Array(3).fill('look-reviewer rejected'))), { run: 'architect', look: true }) // the owner has chosen, so nobody waits
  assert.deepEqual(next(h(...mixed, 'architect done', 'architecture-reviewer approved')), { merge: true })
})

test('the architect works after the pick, and again when a coder needs something new', () => {
  assert.deepEqual(next(h('owner picked', 'architect done')), { run: 'architecture-reviewer' })
  assert.deepEqual(next(h('owner picked', 'architect done', 'architecture-reviewer rejected')), { run: 'architect' })
  assert.deepEqual(next(h('owner picked', 'architect done', 'architecture-reviewer approved')), { merge: true })
  assert.deepEqual(next(h('owner picked', ...Array(3).fill('architecture-reviewer rejected'))), { merge: true, look: true })
  assert.deepEqual(next(h('coder needs-architecture')), { run: 'architect' })
  assert.deepEqual(next(h('coder needs-architecture', 'architect done', 'architecture-reviewer approved')), { run: 'coder' })
  assert.deepEqual(next(h('coder needs-architecture', ...Array(3).fill('architecture-reviewer rejected'))), { run: 'coder', look: true })
})

test('code that two people changed goes to the coder first', () => assert.deepEqual(next(h('code-reviewer conflict')), { run: 'coder' }))

test('the planner can write the plan and the first specs, but not the brief, the code or the design', () => {
  const may = roles.planner.may()
  for (const f of ['product/plan.md', 'features.json', 'agreements/items.json', 'openspec/changes/v1-lend/specs/lend/items/spec.md']) assert.ok(may.test(f), f)
  for (const f of ['product/brief.md', 'product/history.jsonl', 'openspec/specs/lend/items/spec.md', 'app/lend/index.html', 'design/tokens.css', 'tools/rules.js']) assert.ok(!may.test(f), f)
})

test('it never runs forever, but finished work always goes in', () => {
  const long = Array(MAX_STEPS - 1).fill('coder done')
  assert.match(next(h(...long, 'coder done')).stop, /20 steps.*start the code-reviewer again/)
  assert.deepEqual(next(h(...long, 'merger approved')), { merge: true })
  assert.deepEqual(next(h(...long, 'code-reviewer approved')), { run: 'merger' })
  assert.deepEqual(next(h('owner picked', ...long, 'architecture-reviewer approved')), { merge: true })
})

test('when a person steps in, everything is counted from there', () => {
  const byHand = (...steps) => h(...steps).map((s, i) => (i ? s : { ...s, byHand: true }))
  const long = h(...Array(MAX_STEPS).fill('coder done'))
  assert.deepEqual(next([...long, ...byHand('coder done')]), { run: 'code-reviewer' })
  assert.deepEqual(next([...long, ...h('owner mixed')]), { run: 'look-designer' })
  assert.deepEqual(next([...h('coder failed', 'coder failed', 'coder failed'), ...byHand('coder failed')]), { run: 'coder' })
  assert.deepEqual(next([...h(...Array(3).fill('merger rejected')), ...byHand('coder done', 'merger rejected')]), { run: 'coder' })
})

test('every tool can be read by Node, also the ones no other test opens', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url))
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) assert.equal(spawnSync(process.execPath, ['--check', dir + f], { encoding: 'utf8' }).stderr, '', f)
})

test('when the key is empty it stops at once, and says what the owner can do', () => {
  const empty = { role: 'code-reviewer', status: 'failed', owner: true }
  assert.match(next([...h('coder done'), empty]).stop, /openrouter\.ai.*start the code-reviewer again/)
  assert.deepEqual(next([...h('coder done'), empty, ...h('code-reviewer approved')]), { run: 'merger' })
})

test('a failed try never hides why it was started', () => {
  const steps = [{ role: 'architecture-reviewer', status: 'rejected', summary: 'Four things.', details: 'The four things.' }, { role: 'architect', status: 'failed', summary: 'It reached the limit.', details: '' }]
  const told = before('architect', steps)
  assert.ok(told.includes('The four things.') && told.includes('It reached the limit.') && told.includes('once'))
  assert.match(before('architect', [...steps, steps[1]]), /The four things\.[^]*2 times/)
  assert.ok(!before('architect', steps.slice(0, 1)).includes('already tried'))
  assert.match(before('planner', []), /first step/)
  assert.match(before('planner', [{ ...steps[1], role: 'planner' }]), /first step[^]*once/)
})

test('a change that has used its money stops, and the owner looks', () => {
  const cost = (usd, ...steps) => h(...steps).map((s) => ({ ...s, usd: usd / steps.length }))
  assert.deepEqual(next(cost(4.9, 'coder done'), 5), { run: 'code-reviewer' })
  const { run, stop, look } = next(cost(5.2, 'coder done'), 5)
  assert.ok(!run && look && /\$5\.20.*code-reviewer again/.test(stop))
  assert.ok(next(cost(6, 'coder failed'), 5).stop)
  // The merger is a program and costs nothing, so finished work still goes in.
  assert.deepEqual(next(cost(6, 'coder done', 'code-reviewer approved'), 5), { run: 'merger' })
  assert.deepEqual(next(cost(6, 'merger approved'), 5), { merge: true })
})

test('a limit that is left out is no limit, and a wrong one is a mistake', () => {
  const limits = { step: 1, change: 5, start: 15, 'look-designer': 10 }
  assert.deepEqual(limitsOf('coder', 'x', limits), { step: 1, total: 5 })
  assert.deepEqual(limitsOf('look-designer', START, limits), { step: 10, total: 15 })
  for (const none of [undefined, {}]) assert.deepEqual(limitsOf('coder', 'x', none), { step: Infinity, total: Infinity })
  assert.deepEqual(limitsOf('coder', 'x', { change: 5 }), { step: Infinity, total: 5 })
  assert.deepEqual(next(h('coder done').map((s) => ({ ...s, usd: 900 }))), { run: 'code-reviewer' })
  for (const wrong of [{ ...limits, step: 0 }, { ...limits, change: 'much' }, { ...limits, step: -1 }]) assert.throws(() => limitsOf('coder', 'x', wrong), /limit/)
})

test('a fake change and a real one with the same name are not mixed up', () => {
  assert.ok(isRunOf('FAKE coder on a-title', 'test/a-title') && isRunOf('coder on a-title', 'feature/a-title'))
  assert.ok(!isRunOf('coder on a-title', 'test/a-title') && !isRunOf('FAKE coder on a-title', 'feature/a-title') && !isRunOf('coder on not-a-title', 'feature/a-title'))
})
