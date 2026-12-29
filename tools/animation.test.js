import { test } from 'node:test'
import assert from 'node:assert/strict'
import { globSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { check } from './animation.js'
import { dot } from './dot.js'

const tried = async (data, states) => {
  const dir = mkdtempSync(join(tmpdir(), 'animation-'))
  writeFileSync(join(dir, 'dot.json'), JSON.stringify(data))
  if (states) writeFileSync(join(dir, 'dot.states.json'), JSON.stringify(states))
  return { problem: await check(join(dir, 'dot.json'), dir), pictures: readdirSync(dir).filter((f) => f.endsWith('.png')), dir }
}
const two = { start: 'Left', states: { Left: { loop: true, click: 'Right' }, Right: { then: 'Left' } } }

test('an animation that plays gets a picture per state', async () => {
  assert.deepEqual((await tried(dot(160))).pictures, ['motion-dot.png'])
  const { problem, pictures, dir } = await tried(dot(160), two)
  assert.equal(problem, undefined)
  assert.deepEqual(pictures, ['motion-dot-Left.png', 'motion-dot-Right.png'])
  assert.deepEqual([...readFileSync(join(dir, pictures[0])).subarray(16, 24)], [0, 0, 5, 40, 0, 0, 0, 110]) // six moments of 220 wide, 110 high
})

test('an animation that shows nothing, does not move or can not be read is refused', async () => {
  assert.match((await tried(dot(0))).problem, /Nothing moves/)
  assert.match((await tried(dot(160, { op: 0 }))).problem, /Nothing can be seen/)
  assert.match((await tried({ hello: 1 })).problem, /can not read it/)
})

test('what the player would leave out is refused', async () => {
  assert.match((await tried(dot(160, { ef: [{ ty: 29 }] }))).problem, /effect/)
  assert.match((await tried(dot(160, { ty: 5 }))).problem, /text layer/)
  assert.match((await tried({ ...dot(160), assets: [{ id: 'a', w: 9, h: 9, p: 'a.png' }] })).problem, /picture file/)
})

test('states that lead nowhere are refused', async () => {
  const problem = async (states, start = 'Left') => (await tried(dot(160), { start, states })).problem
  assert.match(await problem(two.states, 'Middle'), /"start" is "Middle"/)
  assert.match(await problem({ Left: { click: 'Up' } }), /goes to "Up"/)
  assert.match(await problem({ Left: { leave: 'Right' }, Right: {} }), /no mouse is on it/)
  assert.match(await problem({ Left: {}, Up: {} }), /"Up" has no marker/)
  assert.match(await problem({ Left: { loop: true, then: 'Right' }, Right: {} }), /never comes/)
})

test('every animation of this project plays', async () => {
  const out = mkdtempSync(join(tmpdir(), 'animation-'))
  for (const file of globSync('design/*/motion/*.json').filter((f) => !f.endsWith('.states.json'))) assert.equal(await check(file, out), undefined, file)
})
