import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { missing, onlyWords, settings, sources } from './references.js'
import { limitsOf, roles } from './rules.js'

const row = (source, link = 'https://x.test/a') => `| ${source} | [A](${link}) | clear 4 | good | an idea |`
const notes = (screen, ...rows) => `# References\n\n## other\n\n${row('A-other')}\n\n## ${screen}\n\n| Source | Example |\n|---|---|\n${rows.join('\n')}\n`
const on = ['Screenrove', 'Inspo', 'Awwwards']
const all = notes('empty', ...on.map((s) => row(s)))

test('a screen with an example of every source is fine', () => assert.equal(missing(all, 'empty', on), undefined))
test('a skipped source is named', () => assert.match(missing(notes('empty', row('Screenrove'), row('Awwwards')), 'empty', on), /Inspo/))
test('notes about another screen do not count', () => assert.match(missing(all, 'full', on), /Screenrove.*"full"/))
test('an example the search did not find is refused', () => {
  const found = [{ source: 'Inspo', examples: [{ link: 'https://x.test/real' }] }]
  assert.match(missing(all, 'empty', on, found), /Inspo example/)
  assert.equal(missing(notes('empty', row('Screenrove'), row('Inspo', 'https://x.test/real'), row('Awwwards')), 'empty', on, found), undefined)
})
test('a source that did not answer does not stop the work', () => {
  const found = [{ source: 'Inspo', examples: [], problem: '503' }]
  assert.equal(missing(notes('empty', row('Screenrove'), '| Inspo | did not answer |', row('Awwwards')), 'empty', on, found), undefined)
})
test('skills.json names only roles, skills, sources and limits that exist', () => {
  const { skills, references, limits } = settings()
  for (const [role, names] of Object.entries(skills)) {
    assert.ok(roles[role], role)
    for (const name of names) assert.ok(existsSync(`.agents/skills/${name}/SKILL.md`), name)
  }
  for (const name of Object.keys(references)) assert.ok(sources[name], name)
  for (const name of Object.keys(limits ?? {})) assert.ok(roles[name] || ['step', 'change', 'start'].includes(name), name)
  for (const role of Object.keys(roles)) limitsOf(role, 'any', limits)
})

test('other words, or something taken away, needs no new examples', () => {
  const old = '<head><title>Pick</title><meta name="spec" content="BOK-1.1"></head><main class="card"><h1 class="title">When should we come?</h1><p class="lead">Pick the time.</p><button class="main" aria-label="Book">Book</button></main>'
  assert.equal(onlyWords(old, old.replace('When should we come?', 'What time is best<br>for&nbsp;you?').replace('aria-label="Book"', 'aria-label="Book it"')), true)
  assert.equal(onlyWords(old, old.replace('<p class="lead">Pick the time.</p>', '')), true)
  assert.equal(onlyWords(old, old.replace('</main>', '<p class="lead">New</p></main>')), false)
  assert.equal(onlyWords(old, old.replace('class="main"', 'class="main wide"')), false)
  assert.equal(onlyWords(old, old.replace('<h1', '<svg><path d="M1 1"/></svg><h1')), false)
  assert.equal(onlyWords(old, old.replace(/(<h1.*<\/h1>)(<p.*<\/p>)/, '$2$1')), false) // another order
  assert.equal(onlyWords(old.replace('</head>', '<style>a{top:1px}</style></head>'), old.replace('</head>', '<style>a{top:9px}</style></head>')), false)
  assert.equal(onlyWords('', old), false) // a new screen
})
