// Starts a project from a copy of this process, with a pretend GitHub. Nothing leaves the computer.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('..', import.meta.url))
const tmp = mkdtempSync(join(tmpdir(), 'start-test-'))
const at = (...p) => join(tmp, ...p)
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
Object.assign(process.env, { BATON_SOURCE: at('process'), HOME: at('home'), USERPROFILE: at('home'),
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' })

for (const f of git(here, 'ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter((f) => !f.startsWith('dashboard/src/toolcraft/') && existsSync(join(here, f)))) cpSync(join(here, f), at('process', f))
git(at('process'), 'init', '-q', '-b', 'main')
git(at('process'), 'add', '-A')
git(at('process'), 'commit', '-q', '-m', 'process')
git(at('process'), 'config', 'uploadpack.allowAnySHA1InWant', 'true') // GitHub allows this too
mkdirSync(at('home'))
writeFileSync(at('brief.md'), `${'A small app where neighbours lend each other tools. '.repeat(4)}\n`)
mkdirSync(at('notes'))
writeFileSync(at('notes', 'huddle.md'), 'We want it warm and simple.\n')
writeFileSync(at('logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n')

// It runs from the copy, as it does on somebody's computer.
const load = (name) => import(pathToFileURL(at('process/tools', name)).href)
const { create, installSkill, publish, update, withPart } = await load('create.js')
const { getVersion, newest, projectIn } = await load('version.js')
const { renew, whichChange } = await load('baton.js')
const sha = git(at('process'), 'rev-parse', 'HEAD')
const baton = (cwd, ...args) => { const r = spawnSync(process.execPath, [at('process/tools/baton.js'), ...args], { cwd, encoding: 'utf8', env: { ...process.env, BATON: '' } }); return { code: r.status, text: r.stdout + r.stderr } }
const brief = at('brief.md')

test('a new project has the process, its own name, the brief and the sources', async () => {
  const dir = await create(at('new'), { name: 'Tool Share', brief, source: [at('notes'), at('logo.svg')] })
  const read = (f) => readFileSync(join(dir, f), 'utf8')
  assert.equal(git(dir, 'branch', '--show-current'), 'feature/start')
  assert.equal(git(dir, 'status', '--porcelain'), '')
  assert.match(read('README.md'), /^# Tool Share\n/)
  assert.match(read('AGENTS.md'), /^# Tool Share\n/)
  assert.deepEqual(JSON.parse(read('skills.json')), { process: `process@${sha}` }) // the rest comes from the process
  // No copy of the process: only its version, the workflows, and the rules in AGENTS.md.
  for (const f of ['tools', '.agents', 'action.yml', 'project', 'dashboard', 'install.ps1']) assert.ok(!existsSync(join(dir, f)), f)
  for (const f of ['agent', 'approval', 'check']) assert.ok(read(`.github/workflows/${f}.yml`).includes(`uses: process@${sha}`) && !read(`.github/workflows/${f}.yml`).includes('batonworks@version'), f)
  assert.match(read('AGENTS.md'), /baton take <change>/)
  assert.match(read('README.md'), /install\.ps1 \| iex/)
  assert.deepEqual(readdirSync(join(dir, '.github/workflows')), ['agent.yml', 'approval.yml', 'check.yml'])
  assert.equal(read('features.json'), '{}\n')
  assert.match(read('product/brief.md'), /neighbours lend/)
  assert.match(read('product/sources/notes/huddle.md'), /warm/)
  assert.ok(existsSync(join(dir, 'product/sources/logo.svg')))
  // The brief is only on the branch of the start, so it is what the pull request shows.
  assert.equal(git(dir, 'ls-tree', '--name-only', 'staging', 'product'), '')
})

test('it never writes into a folder that has files, and stops at a missing brief or a key', async () => {
  await assert.rejects(create(at('notes'), { name: 'A', brief }), /not empty/)
  writeFileSync(at('short.md'), 'An app.')
  await assert.rejects(create(at('x'), { name: 'A', brief: at('short.md') }), /almost empty/)
  await assert.rejects(create(at('x'), { name: 'A', brief, source: [at('nothing')] }), /does not exist/)
  mkdirSync(at('mail'))
  writeFileSync(at('mail', 'setup.txt'), `the key is ghp_${'a1'.repeat(18)}`)
  await assert.rejects(create(at('x'), { name: 'A', brief, source: [at('mail')] }), /password or key in .*setup\.txt/)
  assert.ok(!existsSync(at('x')))
})

test('it goes to GitHub as a private project, and doing it twice changes nothing', async () => {
  const dir = await create(at('Next Door!'), { name: 'Next Door', brief })
  const calls = []
  let pr = ''
  const gh = (...args) => {
    calls.push(args.join(' '))
    if (args[0] === 'api' && args[1] === 'user') return 'someone'
    if (args[1] === 'create' && args[0] === 'repo') { git(tmp, 'init', '-q', '--bare', 'someone/Next-Door-.git'); git(dir, 'remote', 'add', 'origin', pathToFileURL(at('someone/Next-Door-.git')).href) }
    if (args[1] === 'view' && !pr) throw new Error('no pull request')
    if (args[0] === 'pr' && args[1] === 'create') pr = 'https://github.com/someone/Next-Door-/pull/1'
    return pr
  }
  writeFileSync(join(dir, 'new.md'), 'not committed')
  assert.throws(() => publish(dir, { gh }), /not committed/)
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'more')

  assert.deepEqual(publish(dir, { gh }), { repo: 'someone/Next-Door-', pr: 'https://github.com/someone/Next-Door-/pull/1', allowed: true })
  assert.deepEqual(publish(dir, { gh }), { repo: 'someone/Next-Door-', pr: 'https://github.com/someone/Next-Door-/pull/1', allowed: true })
  assert.equal(calls.filter((c) => c.startsWith('repo create')).length, 1)
  assert.match(calls.find((c) => c.startsWith('repo create')), /^repo create someone\/Next-Door- --private /)
  assert.equal(calls.filter((c) => c.startsWith('pr create')).length, 1)
  assert.ok(!calls.some((c) => c.startsWith('workflow') || c.startsWith('secret')), 'it never starts an agent and never touches the key')
  assert.equal(git(at('someone/Next-Door-.git'), 'branch', '--format', '%(refname:short)'), 'feature/start\nstaging')
})

test('your agent learns how to start a project, once, and another skill is left alone', () => {
  const place = at('home', '.claude', 'skills', 'start-project')
  assert.deepEqual(installSkill(), [place])
  assert.ok(existsSync(join(place, 'SKILL.md')))
  assert.deepEqual(installSkill(), [])
  writeFileSync(join(place, 'SKILL.md'), 'an older one with start.mjs')
  assert.deepEqual(installSkill(), [place])
  writeFileSync(join(place, 'SKILL.md'), 'mine')
  assert.throws(installSkill, /another skill/)
  assert.equal(readFileSync(join(place, 'SKILL.md'), 'utf8'), 'mine')
})

test('a project gets the skills of its own version, and git does not see them', async () => {
  const dir = await create(at('skills'), { name: 'Skills', brief })
  mkdirSync(join(dir, '.agents/skills/ours'), { recursive: true })
  writeFileSync(join(dir, '.agents/skills/ours/SKILL.md'), 'of the project')
  const r = baton(dir, 'points')
  assert.equal(r.code, 0, r.text)
  assert.match(r.text, /Nothing is open/)
  assert.ok(existsSync(join(dir, '.agents/skills/write-spec/SKILL.md')) && !existsSync(join(dir, '.agents/skills/start-project')))
  assert.equal(git(dir, 'status', '--porcelain', '-uall'), '?? .agents/skills/ours/SKILL.md')
  assert.ok(existsSync(getVersion(sha)))
  assert.equal(newest(), sha)
  assert.equal(projectIn(join(dir, 'design')).commit, sha)
  assert.ok(!existsSync(join(getVersion(sha), 'dashboard'))) // that has its own place
  // The process moved on, but this project did not: it keeps its own version until somebody updates it.
  writeFileSync(at('process/.agents/skills/write-spec/SKILL.md'), 'newer'); git(at('process'), 'commit', '-qam', 'newer')
  baton(dir, 'points')
  assert.notEqual(readFileSync(join(dir, '.agents/skills/write-spec/SKILL.md'), 'utf8'), 'newer')
  const now = git(at('process'), 'rev-parse', 'HEAD')
  writeFileSync(join(dir, 'skills.json'), JSON.stringify({ process: `process@${now}` }))
  baton(dir, 'points')
  assert.equal(readFileSync(join(dir, '.agents/skills/write-spec/SKILL.md'), 'utf8'), 'newer')
  assert.ok(existsSync(join(dir, '.agents/skills/ours/SKILL.md')))
  // It never runs something from a place that only the project names.
  writeFileSync(join(dir, 'skills.json'), JSON.stringify({ process: `somebody/else@${now}` }))
  assert.match(baton(dir, 'points').text, /never runs something from another place/)
  writeFileSync(join(dir, 'skills.json'), JSON.stringify({ process: 'process@main; rm' }))
  assert.match(baton(dir, 'points').text, /whole commit/)
})

test('a project gets the newest version as a pull request, and keeps what is its own', async () => {
  const dir = await create(at('older'), { name: 'Older', brief })
  git(dir, 'switch', '-q', 'staging')
  const mine = (f, change) => writeFileSync(join(dir, f), change(readFileSync(join(dir, f), 'utf8')))
  mine('AGENTS.md', (t) => `${t}\nOur own rule.\n`)
  mine('skills.json', (t) => JSON.stringify({ ...JSON.parse(t), process: `process@${sha}`, limits: { step: 1 }, references: { Inspo: false } }))
  mkdirSync(join(dir, 'tools')); writeFileSync(join(dir, 'tools/of-the-product.js'), 'its own')
  mkdirSync(join(dir, '.agents/skills/ours'), { recursive: true }); writeFileSync(join(dir, '.agents/skills/ours/SKILL.md'), 'its own')
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'ours')
  git(tmp, 'init', '-q', '--bare', 'older.git'); git(dir, 'remote', 'add', 'origin', pathToFileURL(at('older.git')).href); git(dir, 'push', '-q', 'origin', 'staging')
  appendFileSync(at('process/project/AGENTS.md'), '\nA new rule.\n'); git(at('process'), 'commit', '-qam', 'a new rule')
  const now = git(at('process'), 'rev-parse', 'HEAD')

  process.env.GITHUB_ACTIONS = 'true' // so it does not ask GitHub who is here
  const before = process.cwd(), asked = []
  process.chdir(dir)
  const gh = (args) => { asked.push(args.join(' ')); return args[1] === 'list' ? '[]' : 'https://github.com/x/pull/1' }
  try {
    assert.deepEqual(update(projectIn(dir), { gh }), { pr: 'https://github.com/x/pull/1' })
    assert.deepEqual(update({ ...projectIn(dir), commit: now }, { gh }), { newest: true })
    assert.deepEqual(update(projectIn(dir), { gh: () => '[{"url":"https://github.com/x/pull/1"}]' }), { pr: 'https://github.com/x/pull/1' }) // it is waiting already
  } finally { process.chdir(before); delete process.env.GITHUB_ACTIONS }
  assert.match(asked[1], /^pr create --base staging --head baton-update-/)
  const branch = `baton-update-${now.slice(0, 7)}`, show = (f) => git(at('older.git'), 'show', `${branch}:${f}`)
  assert.deepEqual(git(at('older.git'), 'diff', '--name-only', 'staging', branch).split('\n'), ['.github/workflows/agent.yml', '.github/workflows/approval.yml', '.github/workflows/check.yml', 'AGENTS.md', 'skills.json'])
  assert.deepEqual(JSON.parse(show('skills.json')), { process: `process@${now}`, limits: { step: 1 }, references: { Inspo: false } })
  assert.match(show('skills.json'), /^\{\n  "process"/)
  assert.match(show('AGENTS.md'), /^# Older\n[\s\S]*A new rule\.\n\n<!-- End of Batonworks -->\n\nOur own rule\.$/)
  assert.equal(git(dir, 'status', '--porcelain'), '') // the folder somebody works in is left alone
})

test('the installed command replaces itself, but only where our own installer put it', () => {
  const app = at('home/.baton/app')
  for (const f of ['tools/baton.js', 'tools/version.js', 'package.json']) cpSync(at('process', f), join(app, f))
  const r = spawnSync(process.execPath, [join(app, 'tools/baton.js')], { cwd: tmp, encoding: 'utf8', env: { ...process.env, BATON: '' } })
  assert.match(r.stdout, /baton start/) // those three files are enough
  const made = spawnSync(process.execPath, [join(app, 'tools/baton.js'), 'create', at('installed'), '--name', 'Installed', '--brief', brief], { cwd: tmp, encoding: 'utf8', env: { ...process.env, BATON: '' } })
  assert.equal(made.status, 0, made.stderr)
  assert.ok(existsSync(at('installed/product/brief.md')) || git(at('installed'), 'show', 'feature/start:product/brief.md'))
  const old = at('somewhere/tools')
  for (const dir of [join(app, 'tools'), old]) { cpSync(at('process/tools/baton.js'), join(dir, 'baton.js')); writeFileSync(join(dir, 'version.js'), 'old') }
  assert.match(renew(app), /new now too/); assert.equal(readFileSync(join(app, 'tools/version.js'), 'utf8'), readFileSync(at('process/tools/version.js'), 'utf8'))
  assert.equal(renew(app), undefined)
  assert.match(renew(at('somewhere')), /npm install/); assert.equal(readFileSync(join(old, 'version.js'), 'utf8'), 'old')
})

test('outside a project, or with a word it does not know, it says what to do', () => {
  assert.match(baton(tmp, 'open').text, /not a project of Batonworks/)
  assert.match(baton(tmp, 'fly').text, /"fly" does not exist/)
  assert.match(baton(tmp).text, /baton start/)
  assert.match(baton(tmp, 'create', 'x', '--color', 'red').text, /Unknown option '--color'/)
})

test('only the part of the process is written again', () => {
  const mark = (t) => `<!-- From Batonworks, up to the end mark. "baton update" writes this part again, so write your own things above or below it. -->${t}<!-- End of Batonworks -->`
  assert.equal(withPart(`# Mine\n\n${mark('old $& text')}\n\nAlso mine\n`, mark('new $1 text')), `# Mine\n\n${mark('new $1 text')}\n\nAlso mine\n`)
  assert.equal(withPart('# Mine\n', mark('new')), `# Mine\n\n${mark('new')}\n`)
})

test('take and give are about the branch you are on, unless you name another change', () => {
  assert.deepEqual(whichChange([], 'feature/a-title'), { branch: 'feature/a-title', said: undefined })
  assert.deepEqual(whichChange(['I made it shorter'], 'feature/a-title'), { branch: 'feature/a-title', said: 'I made it shorter' })
  assert.deepEqual(whichChange(['other', 'Done.'], 'feature/a-title'), { branch: 'feature/other', said: 'Done.' })
  assert.deepEqual(whichChange(['a-title', 'Done.'], 'test/a-title'), { branch: 'test/a-title', said: 'Done.' }) // never a paid agent by mistake
  assert.deepEqual(whichChange(['test/x'], 'staging'), { branch: 'test/x', said: undefined })
  assert.throws(() => whichChange([], 'staging'), /Which change/)
})
