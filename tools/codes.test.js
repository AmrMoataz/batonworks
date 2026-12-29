import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codesIn, number, readSpec, screenProblem, specProblem, testProblem } from './codes.js'

const spec = (part, ...lines) => `## ${part} Requirements\n${lines.map((l) => (l.startsWith('  ') ? `#### Scenario: ${l.trim()}` : `### Requirement: ${l}`)).join('\n')}\n`
const names = (text) => readSpec(text).map((s) => `${s.code} ${s.name}`)

test('Everything new gets a code, and a second run changes nothing', () => {
  const once = number(spec('ADDED', 'Find', '  By word', '  By place', 'Ask', '  Asking'), 'ZZZ')
  assert.deepEqual(names(once), ['ZZZ-1 Find', 'ZZZ-1.1 By word', 'ZZZ-1.2 By place', 'ZZZ-2 Ask', 'ZZZ-2.1 Asking'])
  assert.equal(number(once, 'ZZZ'), once)
})

test('A code that was ever used is not given again', () => {
  assert.deepEqual(names(number(spec('ADDED', 'New', '  One'), 'ZZZ', { used: new Set(['ZZZ-1', 'ZZZ-7', 'ZZZ-7.3']) })), ['ZZZ-8 New', 'ZZZ-8.1 One'])
})

test('A changed rule keeps its codes, also when the writer forgot them', () => {
  const merged = readSpec(spec('ADDED', 'ZZZ-1 Find', '  ZZZ-1.1 By word', '  ZZZ-1.2 By place'))
  const used = () => new Set(merged.map((s) => s.code))
  const after = ['ZZZ-1 Find', 'ZZZ-1.2 By place', 'ZZZ-1.3 By owner']
  assert.deepEqual(names(number(spec('MODIFIED', 'Find', '  By place', '  By owner'), 'ZZZ', { merged, used: used() })), after)
  assert.deepEqual(names(number(spec('MODIFIED', 'ZZZ-1 Find', '  ZZZ-1.2 By place', '  By owner'), 'ZZZ', { merged, used: used() })), after)
})

test('A new spec that is written again without its codes gets the same ones', () => {
  const before = readSpec(spec('ADDED', 'ZZZ-4 Find', '  ZZZ-4.1 By word', '  ZZZ-4.2 By place'))
  const again = number(spec('ADDED', 'Find', '  By place', '  By owner'), 'ZZZ', { before, used: new Set(before.map((s) => s.code)) })
  assert.deepEqual(names(again), ['ZZZ-4 Find', 'ZZZ-4.2 By place', 'ZZZ-4.3 By owner'])
})

test('Two people with the same new code: the second one gets another', () => {
  const taken = new Set(['ZZZ-1', 'ZZZ-2', 'ZZZ-2.1'])
  const before = readSpec(spec('ADDED', 'ZZZ-2 Mine', '  ZZZ-2.1 y'))
  for (const mine of [spec('ADDED', 'ZZZ-2 Mine', '  ZZZ-2.1 y'), spec('ADDED', 'Mine', '  y')])
    assert.deepEqual(names(number(mine, 'ZZZ', { before, taken, used: new Set(taken) })), ['ZZZ-3 Mine', 'ZZZ-3.1 y'])
})

test('A code copied by mistake is replaced', () => {
  assert.deepEqual(names(number(spec('ADDED', 'ZZZ-1 Find', '  ZZZ-1.1 a', '  ZZZ-1.1 b'), 'ZZZ')), ['ZZZ-1 Find', 'ZZZ-1.1 a', 'ZZZ-1.2 b'])
})

test('Codes are read whole', () => {
  assert.deepEqual(codesIn('ZZZ-2.4 and ZZZ-2.41, ZZZ-2.'), ['ZZZ-2.4', 'ZZZ-2.41', 'ZZZ-2'])
})

test('The checks find what does not fit', () => {
  const specs = readSpec(spec('ADDED', 'ZZZ-1 Find', '  ZZZ-1.1 a', '  ZZZ-1.2 b'))
  assert.equal(specProblem(specs, 'ZZZ'), undefined)
  assert.match(specProblem([...specs, specs[1]], 'ZZZ'), /used twice: ZZZ-1\.1/)
  assert.match(specProblem(readSpec(spec('ADDED', 'Find')), 'ZZZ'), /no code/)
  assert.equal(testProblem(specs, ['ZZZ-1.1', 'ZZZ-1.2', 'YYY-9.9'], 'ZZZ'), undefined)
  assert.match(testProblem(specs, ['ZZZ-1.1'], 'ZZZ'), /ZZZ-1\.2 b/)
  assert.match(testProblem(specs, ['ZZZ-1.1', 'ZZZ-1.2', 'ZZZ-3.1'], 'ZZZ'), /not in the spec: ZZZ-3\.1/)
  assert.equal(screenProblem(specs, 'x.html', '<meta name="spec" content="ZZZ-1.1 ZZZ-1.2">'), undefined)
  assert.match(screenProblem(specs, 'x.html', '<meta name="spec" content="ZZZ-9.1">'), /ZZZ-9\.1/)
  assert.match(screenProblem(specs, 'x.html', '<p>'), /does not say/)
})
