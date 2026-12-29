// Stands in for the real agents, so the handover can be tested without paying for AI.
import { execSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { sourcesOn } from './references.js'
import { isReviewer, openFor } from './points.js'
import { LOOKS, isTidy, readHistory } from './rules.js'
import { fakeLooks } from './fake-looks.js'
import { readSpec, specsOfChange } from './codes.js'
import { dot } from './dot.js'
import { codePaths } from './stack.js'

const { CHANGE, ROLE, FEATURE } = process.env
// A change with "slow" in its name gives somebody the time to take it over.
const slow = () => { if (CHANGE.includes('slow')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 90_000) }
const hasPage = existsSync(`design/${FEATURE}`)
const agreement = 'agreements/free-times.json' // only the example product has it
const screen = `design/${FEATURE}/fake-state.html`
const rejectedBefore = readHistory(CHANGE).some((h) => h.role === ROLE && h.status === 'rejected')
const dir = `openspec/changes/${CHANGE}`
const open = openFor(ROLE, CHANGE)
const answer = (status, summary, more) => writeFileSync('.agent-result.json', JSON.stringify({ status, summary, details: `Fake agent. Open points it got: ${open.map((p) => p.id).join(', ') || 'none'}.`, ...more }))

// The first time, the coder forgets a situation, a design does not draw or move, and what the architect made can't be built. The runner must notice.
const firstTry = !readHistory(CHANGE).some((h) => h.role === ROLE && h.status === 'failed')
// Every situation of the feature, as it will be after this change.
const codes = () => {
  const merged = (existsSync(`openspec/specs/${FEATURE}`) ? readdirSync(`openspec/specs/${FEATURE}`) : []).flatMap((c) => readSpec(readFileSync(`openspec/specs/${FEATURE}/${c}/spec.md`, 'utf8')))
  return [...new Set([...specsOfChange(CHANGE), ...merged].filter((s) => s.rule).map((s) => s.code))]
}
const notes = (screens) => `# References\n${screens.map((name) => `\n## ${name}\n\n${sourcesOn().map((s) => `| ${s} | [Fake](https://example.com) | nothing |`).join('\n')}\n`).join('')}`
const spec = (name) => `## ADDED Requirements

### Requirement: Fake ${name}
The page SHALL do something fake.

#### Scenario: Fake
- **WHEN** it is asked
- **THEN** it does something fake
`

// Somebody else changed the same lines: keep ours. The first time the coder forgets it.
if (ROLE === 'coder' && !firstTry) for (const f of spawnSync('git', ['grep', '-lE', '^<{7} '], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)) {
  writeFileSync(f, readFileSync(f, 'utf8').replace(/^<{7} .*\n([\s\S]*?)^={7}\n[\s\S]*?^>{7} .*\n/gm, '$1'))
}

if (ROLE === 'planner') {
  mkdirSync('openspec/changes/v1-one/specs/one/fake', { recursive: true })
  writeFileSync('product/plan.md', '# Fake\n\n## Main screen\n\nFake.\n')
  writeFileSync('features.json', '{ "one": { "code": "ONE", "owner": "One owner", "login": "nobody", "uses": [] } }\n')
  writeFileSync('openspec/changes/v1-one/proposal.md', '## Why\n\nA fake reason that is long enough to pass the check of the format.\n\n## What Changes\n\n- Something fake.\n')
  writeFileSync('openspec/changes/v1-one/tasks.md', '## 1. Fake\n\n- [ ] 1.1 Something fake\n')
  writeFileSync('openspec/changes/v1-one/specs/one/fake/spec.md', spec('one'))
  answer('done', 'Wrote the plan.')
} else if (ROLE === 'look-designer' && existsSync('design/parts')) {
  appendFileSync('design/parts/logo.css', '.logo { margin: 0; }\n')
  answer('done', 'Made the parts of the mix fit together.')
} else if (ROLE === 'look-designer') {
  for (const [file, text] of Object.entries(fakeLooks({ screen: 'one/home', spec: specsOfChange('v1-one').find((s) => s.rule).code, says: `Fake, version ${readHistory(CHANGE).length}` }))) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, firstTry && file.endsWith('look-c/parts/note.jsx') ? text.replace('<div', '<div {...{}.nothing.here}') : text) // the first time, one part does not draw
  }
  writeFileSync('design/looks/references.md', notes(LOOKS))
  answer('done', 'Drew three looks.')
} else if (ROLE === 'spec-writer') {
  mkdirSync(`${dir}/specs/${FEATURE}/fake`, { recursive: true })
  writeFileSync(`${dir}/proposal.md`, '## Why\n\nA fake reason that is long enough to pass the check of the format.\n\n## What Changes\n\n- Something fake.\n')
  writeFileSync(`${dir}/tasks.md`, '## 1. Fake\n\n- [ ] 1.1 Something fake\n')
  writeFileSync(`${dir}/specs/${FEATURE}/fake/spec.md`, spec(CHANGE))
  answer('done', 'Wrote the spec.')
} else if (ROLE === 'coder' && hasPage && !existsSync(screen)) {
  writeFileSync('design/not-allowed.txt', 'The runner must undo this file.')
  answer('needs-design', 'A screen is missing.')
} else if (ROLE === 'architect' && readHistory(CHANGE).at(-1).status === 'rejected') {
  answer('nothing', 'It stops halfway, so the next try must still know what the reviewer said.')
} else if (ROLE === 'architect') {
  // A real Astro site, so this proves that the process works for a product with packages and a build.
  writeFileSync('package.json', `${JSON.stringify({ ...JSON.parse(readFileSync('package.json', 'utf8')), scripts: { build: 'astro build', preview: 'astro preview' } }, null, 2)}\n`)
  execSync('npm install --save-exact --no-audit --no-fund astro@7.5.3', { stdio: 'inherit' })
  mkdirSync('src/pages', { recursive: true })
  writeFileSync('src/pages/index.astro', `---\nimport '../../design/tokens.css'\n---\n<html lang="en"><head><title>Fake</title></head><body><h1>Built with Astro</h1></body></html>\n`)
  writeFileSync('.gitignore', `${readFileSync('.gitignore', 'utf8')}dist/\n.astro/\n`)
  writeFileSync('.env.example', '# From the fake service\nFAKE_SERVICE_KEY=\n')
  writeFileSync('product/architecture.md', '## How it is built\n\nAstro.\n')
  writeFileSync('stack.json', `${JSON.stringify({ install: 'npm ci', build: firstTry ? 'npm run nothing' : 'npm run build', test: 'node --test --test-reporter=spec "src/features/<feature>/*.test.js"',
    start: 'npm run preview -- --port <port>', page: '/', code: { '*': ['src/features/<feature>/'], one: ['src/pages/index.astro'] }, shared: ['package.json', 'package-lock.json'] }, null, 2)}\n`)
  answer('done', 'Made an empty Astro site.')
} else if (ROLE === 'coder') {
  const [dir] = codePaths(FEATURE)
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${dir}fake.txt`, CHANGE)
  slow()
  // The page breaks when the first free time changes. The calendar only checks that there are examples.
  for (const f of readdirSync(dir)) if (f.endsWith('.test.js')) rmSync(dir + f)
  const names = codes().slice(firstTry ? 1 : 0).join(' ')
  const now = existsSync(agreement) && JSON.stringify(JSON.parse(readFileSync(agreement, 'utf8')).examples[0].gives[0])
  writeFileSync(`${dir}fake.test.js`, !now ? `import { test } from 'node:test'\ntest('${names} fake', () => {})\n` : `import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { examples } = JSON.parse(readFileSync('${agreement}', 'utf8'))
test('${names} fake', () => ${hasPage ? `assert.deepEqual(examples[0].gives[0], ${now})` : 'assert.ok(examples.length)'})
`)
  answer('done', 'Built it.')
} else if (ROLE === 'designer') {
  writeFileSync(screen, `<!doctype html><meta name="spec" content="${codes()[0]}"><meta name="app-url" content="?booked="><title>Fake</title><h1>Fake screen, version ${readHistory(CHANGE).length}</h1>
<canvas data-animation="motion/dot.json" data-states="motion/dot.states.json" data-start="Right" width="240" height="120" role="img" aria-label="A dot"></canvas>
<script type="module" src="../player/play.js"></script>`)
  mkdirSync(`design/${FEATURE}/motion`, { recursive: true })
  writeFileSync(`design/${FEATURE}/motion/dot.json`, JSON.stringify(dot(firstTry ? 0 : 160)))
  writeFileSync(`design/${FEATURE}/motion/dot.states.json`, '{ "start": "Left", "states": { "Left": { "loop": true, "click": "Right" }, "Right": { "loop": true, "click": "Left" } } }\n')
  writeFileSync(`design/${FEATURE}/references.md`, notes(['fake-state']))
  answer('done', 'Drew the screen.')
} else if (['design-reviewer', 'spec-reviewer', 'plan-reviewer', 'look-reviewer', 'architecture-reviewer'].includes(ROLE) && !rejectedBefore) {
  answer('rejected', 'The first version is not good enough.', { points: [{ text: 'Something fake is wrong.', must: true }, { text: 'Something small and fake, for later.', must: false, for: 'one' }] })
} else if (ROLE === 'architecture-reviewer' && firstTry) answer('approved', 'Looks good, but it forgets to say what is solved.')
else answer('approved', 'Looks good.', isReviewer(ROLE) && { closed: open.filter((p) => p.must || ROLE === 'code-reviewer' || isTidy(CHANGE)).map((p) => p.id) })
