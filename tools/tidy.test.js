import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { planTidy } from './tidy.js'

const dir = mkdtempSync(join(tmpdir(), 'tidy-'))
const put = (file, what) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), typeof what === 'string' ? what : JSON.stringify(what)) }
const point = (id, more) => put(`points/shop/${id}.json`, { id, text: `About ${id}.\nMore.`, must: false, checks: 'code-reviewer', ...more })
put('features.json', { shop: { owner: 'Shop owner' }, 'shop-window': {}, later: {} })
for (const f of ['shop', 'shop-window']) put(`openspec/specs/${f}/x/spec.md`, '')

test('it only starts when there is something to solve in a feature that is built', () => {
  assert.throws(() => planTidy('shop', dir), { refused: true, message: /nothing to do/ })
  assert.throws(() => planTidy('later', dir), { refused: true, message: /not built yet/ })
  assert.throws(() => planTidy('toString', dir), { refused: true, message: /no feature/ })
})

test('all open points of the feature go in, with the drawings first', () => {
  point('a-1-1'); point('a-1-2', { must: true }); point('a-1-3', { closed: { by: 'owner' } })
  const { role, title, files, change, body } = planTidy('shop', dir)
  assert.deepEqual([role, title, change], ['coder', 'tidy up 2 open points', 'tidy-shop-1'])
  assert.match(files['tasks.md'], /1\.1 `a-1-2`: About a-1-2\. More\.\n- \[ \] 1\.2 `a-1-1`/)
  assert.match(body('x'), /the Shop owner/)
  assert.match(files['.openspec.yaml'], /skip_specs: true/) // otherwise OpenSpec's strict check fails
  point('a-1-4', { checks: 'design-reviewer' })
  assert.equal(planTidy('shop', dir).role, 'designer')
})

test('it gets a number nobody has used, also not in a branch that is not merged', () => {
  put('openspec/changes/archive/2026-01-31-tidy-shop-2/tasks.md', '')
  assert.equal(planTidy('shop', dir).change, 'tidy-shop-3')
  assert.equal(planTidy('shop', dir, ['refs/heads/feature/tidy-shop-7', 'refs/heads/feature/tidy-shop-window-9', 'refs/heads/feature/untidy-shop-9x']).change, 'tidy-shop-8')
})
