import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { markName, markOf } from './approval.js'
import { directIssue } from './direct.js'
import { filesOf } from './person.js'
import { START, afterPerson, before, fromPerson, next, unseen } from './rules.js'

const h = (...steps) => steps.map((s) => { const [role, status] = s.split(' '); return { role, status, summary: `${s}.`, details: '' } })
const took = { role: 'owner', status: 'took-over', by: 'ann' }
const gave = (files, run) => ({ role: 'owner', status: 'gave-back', by: 'ann', summary: 'A shorter title.', files, next: run })
const spec = 'openspec/changes/x/specs/one/a/spec.md', screen = 'design/one/home.jsx', code = 'app/one/page.js'

test('nothing starts while a person has it', () => assert.deepEqual(next([...h('coder done'), took]), { stop: 'ann took this over' }))

test('who checks what a person made: the spec first, then the screens, then the code', () => {
  const run = (...files) => afterPerson(files, 'x', h('coder done')).run
  assert.equal(run(code, screen, spec), 'spec-reviewer')
  assert.equal(run(code, screen), 'design-reviewer')
  assert.equal(run('design/tokens.css'), 'design-reviewer')
  assert.equal(run(code), 'code-reviewer')
  const none = ['.openspec.yaml', 'proposal.md', 'specs/one/.gitkeep'].map((f) => `openspec/changes/x/${f}`)
  assert.equal(run(...none, screen), 'design-reviewer')
  assert.equal(run(...none, spec, screen), 'spec-reviewer')
  assert.equal(run('openspec/changes/x/proposal.md'), 'spec-reviewer')
  assert.equal(run('agreements/free-times.json'), 'code-reviewer')
})

test('without a change it goes on where it was', () => {
  const run = (...history) => afterPerson([], 'x', [...history, took])
  assert.deepEqual(run(), { run: 'coder' })
  assert.deepEqual(run(...h('coder done')), { run: 'code-reviewer' })
  assert.deepEqual(run(...h('coder needs-design', 'designer failed')), { run: 'designer' }) // it was stopped halfway
  assert.deepEqual(run(...h('coder failed', 'coder failed', 'coder failed')), { run: 'coder' })
  assert.deepEqual(run(...h('merger approved')), { run: 'merger' })
  assert.deepEqual(afterPerson(['points/one/a.json'], 'x', h('coder done')), { run: 'code-reviewer' })
})

test('the start of a project has its own people for it', () => {
  const run = (files, ...steps) => afterPerson(files, START, h(...steps))
  assert.equal(run(['product/brief.md', 'product/plan.md']).run, 'planner')
  assert.equal(run(['features.json'], 'planner done').run, 'plan-reviewer')
  assert.equal(run(['design/looks/look-a/tokens.css'], 'look-reviewer approved').run, 'look-reviewer')
  assert.ok(run([], 'look-designer done', 'look-reviewer approved').pick) // it still waits for the owner
  assert.match(run(['product/plan.md'], 'look-reviewer approved', 'owner picked').run, /^architect/)
})

test('after giving it back the same rules go on, and every count starts again', () => {
  const back = [...h('coder done', ...Array(3).fill('code-reviewer rejected')), took, gave([code], 'code-reviewer')]
  assert.deepEqual(next(back), { run: 'code-reviewer' })
  assert.deepEqual(next([...back, ...h('code-reviewer rejected')]), { run: 'coder' })
  assert.deepEqual(next([...back, ...h('code-reviewer failed')]), { run: 'code-reviewer' })
})

test('an agent still hears why it was started, and what a person decided', () => {
  const history = [...h('code-reviewer rejected'), took, gave([], 'coder')]
  assert.match(before('coder', history), /the code-reviewer, who answered "rejected"/)
  assert.equal(fromPerson('coder', history), '')
  const more = [...history, gave([screen], 'design-reviewer')]
  assert.match(fromPerson('coder', more), /ann: "A shorter title\." Changed: design\/one\/home\.jsx/)
  assert.match(fromPerson('coder', more), /Only change what does not work/)
  assert.match(fromPerson('design-reviewer', more), /small point/)
})

test('only what the person made counts, not the agents and not what others merged', () => {
  const here = process.cwd()
  process.chdir(mkdtempSync(join(tmpdir(), 'person-')))
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const history = 'openspec/changes/x/history.jsonl'
    const commit = (file, entry) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, `${Math.random()}`); if (entry) appendFileSync(history, `${JSON.stringify(entry)}\n`); git('add', '-A'); git('commit', '-q', '-m', file) }
    git('init', '-q', '-b', 'staging'); commit('a.txt')
    git('switch', '-q', '-c', 'feature/x')
    commit(spec); commit(code)
    assert.deepEqual(filesOf(git, 'x', 'staging'), [code, spec].sort()) // somebody started it alone
    commit('app/one/agent.js', h('coder done')[0])
    commit('app/one/before.js')
    commit('shots/x/a.png', took)
    commit(screen)
    git('switch', '-q', 'staging'); commit('app/two/other.js'); git('switch', '-q', 'feature/x'); git('merge', '-q', '--no-edit', 'staging')
    assert.deepEqual(filesOf(git, 'x', 'staging'), ['app/one/before.js', screen])
  } finally { process.chdir(here) }
})

test('a direct change makes an issue, a change with a pull request does not', () => {
  const here = process.cwd()
  process.chdir(mkdtempSync(join(tmpdir(), 'direct-'))) // a product without stack.json
  const features = { one: { login: 'ann' }, two: { login: 'bob' } }
  const c = (sha, who, ...files) => ({ sha, who, title: 'Shorter', files })
  const issue = (commits) => directIssue(commits, (sha) => ({ pr: 'approved', early: 'merged' })[sha], { branch: 'staging', features })
  assert.equal(issue([c('pr', 'bob', 'openspec/specs/one/a/spec.md')]), undefined)
  assert.equal(issue([c('a1', 'bob', '.agents/skills/a/SKILL.md', 'README.md', 'points/one/x.json', 'design/player/play.js')]), undefined)
  const found = issue([c('a1', 'bob', 'openspec/specs/one/a/spec.md', 'skills.json'), c('pr', 'ann', 'app/two/x.js')])
  assert.equal(found.title, 'bob changed a spec directly on staging')
  assert.deepEqual(found.logins, ['ann'])
  assert.match(found.body, /a1 Shorter \(bob\)/)
  assert.doesNotMatch(found.body, /skills\.json/)
  assert.equal(issue([c('a2', 'bob', 'app/two/x.js')]).title, 'bob changed the product directly on staging')
  assert.equal(issue([c('early', 'bob', 'app/two/x.js')]).title, 'bob merged a change into staging before it was approved')
  assert.equal(issue([c('early', 'bob', 'skills.json')]), undefined)
  for (const f of ['tools/rules.js', 'dashboard/page.js', 'package.json']) assert.equal(issue([c('a3', 'bob', f)]).title, 'bob changed the product directly on staging', f)
  process.chdir(here)
})

test('nothing is merged that no reviewer has seen', () => {
  const ready = h('coder done', 'code-reviewer approved')
  assert.equal(unseen([], 'x', ready), undefined)
  assert.equal(unseen(['points/one/x.json'], 'x', ready), undefined)
  assert.equal(unseen([], 'x', [...ready, ...h('merger failed')]), undefined)
  assert.equal(unseen([], 'x', h('code-reviewer rejected', 'code-reviewer rejected', 'code-reviewer rejected')), undefined)
  assert.equal(unseen([code], 'x', ready).next, 'code-reviewer')
  assert.equal(unseen([code, spec], 'x', ready).next, 'spec-reviewer')
  assert.equal(unseen([], 'x', h('coder done')).next, 'code-reviewer')
  assert.equal(unseen([], 'x', h('merger rejected', 'merger rejected', 'merger rejected')).next, 'code-reviewer')
  assert.deepEqual(next([...ready, { role: 'merger', ...unseen([screen], 'x', ready) }]), { run: 'design-reviewer' })
})

test('only the process can approve, and only for that branch', () => {
  const mark = (context, login, state = 'success') => ({ context, state, creator: { login } }), bot = 'github-actions[bot]'
  assert.equal(markOf([mark('Approved for staging', 'bob')], 'staging'), undefined)
  assert.equal(markOf([mark('Approved for staging', bot)], 'main'), undefined)
  assert.equal(markOf([mark(markName('staging', true), bot)], 'staging'), undefined)
  assert.equal(markOf([mark('Approved for staging', bot, 'pending'), mark('Approved for staging', bot)], 'staging').state, 'pending')
})

test('the command says how to use it', () => {
  const run = (...args) => { try { return execFileSync(process.execPath, [fileURLToPath(new URL('./person.js', import.meta.url)), ...args], { encoding: 'utf8', stdio: 'pipe' }) } catch (e) { return `${e.status} ${e.stderr}` } }
  assert.match(run(), /^2 .*\n?[\s\S]*baton take <change>/)
})
