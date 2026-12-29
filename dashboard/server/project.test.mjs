import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combine, readSpec } from './project.mjs'

const merged = `# browse
### Requirement: BRW-1 Showing things
A neighbour SHALL see
every thing.

#### Scenario: BRW-1.1 Everything
- **WHEN** Mia opens the page
- **THEN** she sees "Drill"
  and "Tent"

### Requirement: BRW-2 Finding a thing
The page SHALL search.
`
const planned = `## MODIFIED Requirements
### Requirement: BRW-2 Finding a thing quickly
The page SHALL search fast.
#### Scenario: BRW-2.1 One word
- **WHEN** Mia types "drill"
## REMOVED Requirements
### Requirement: BRW-1 Showing things
## ADDED Requirements
### Requirement: No code yet
`

test('reads rules, situations, steps and lines, also without codes', () => {
  const rules = readSpec(merged, 'spec.md')
  assert.deepEqual(rules.map((r) => [r.code, r.name, r.text, r.line]), [['BRW-1', 'Showing things', 'A neighbour SHALL see\nevery thing.', 2], ['BRW-2', 'Finding a thing', 'The page SHALL search.', 11]])
  assert.deepEqual(rules[0].situations, [{ code: 'BRW-1.1', name: 'Everything', line: 6, steps: [{ word: 'when', text: 'Mia opens the page' }, { word: 'then', text: 'she sees "Drill" and "Tent"' }] }])
  assert.equal(readSpec(planned, 'x')[2].code, '')
  assert.deepEqual(readSpec(merged.replaceAll('\n', '\r\n'), 'spec.md'), rules)
})

test('shows what an open change does to the merged rules', () => {
  const rules = combine(readSpec(merged, 'a'), readSpec(planned, 'b').map((r) => ({ ...r, change: 'faster' })))
  assert.deepEqual(rules.map((r) => [r.code, r.name, r.state, r.change]), [
    ['BRW-1', 'Showing things', 'removed', 'faster'], ['BRW-2', 'Finding a thing quickly', 'changed', 'faster'], ['', 'No code yet', 'planned', 'faster']])
  assert.equal(rules[0].situations.length, 1)
})
