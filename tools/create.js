// Starts a new project: first on this computer, then on GitHub. And gives a project the newest version of the process. "baton" calls these.
// The skill start-project says how an agent does this together with a person.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { inCopy, sh } from './start-change.js'
import { HERE, LOGIN, NAME, gitIn as gitAt, refuse } from './version.js'

const START = 'feature/start'
const run = (cmd, args, { cwd, input } = {}) => {
  const r = spawnSync(cmd, args, { cwd, input, encoding: 'utf8', maxBuffer: 1e8 })
  if (r.error?.code === 'ENOENT') refuse(`"${cmd}" is not installed on this computer.`)
  if (r.status !== 0) refuse(`${cmd} ${args.slice(0, 3).join(' ')} did not work:\n${(r.stderr || r.stdout || String(r.error)).trim()}`)
  return r.stdout.trim()
}
const gitIn = (cwd) => (...args) => run('git', [...LOGIN, ...args], { cwd })
const works = (fn) => { try { return fn() || true } catch { return false } }
const kit = (file) => readFileSync(join(HERE, file), 'utf8')
export const thisVersion = () => gitAt(HERE)('rev-parse', 'HEAD').out

// The part of a file that comes from the process. Everything around it belongs to the project.
const FROM = '<!-- From Batonworks, up to the end mark. "baton update" writes this part again, so write your own things above or below it. -->'
const TO = '<!-- End of Batonworks -->'
const between = (text) => text.slice(text.indexOf(FROM), text.indexOf(TO) + TO.length)
export const withPart = (text, part) => (text.includes(FROM) && text.includes(TO) ? text.replace(between(text), () => part) : `${text.trimEnd()}\n\n${part}\n`)

// What a project has of the process: its workflows, the rules for whoever works in it, the player of the animations, and the version. Nothing else.
export function addProcess(dir, commit) {
  const write = (file, text) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text) }
  const now = (file, otherwise) => (existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : otherwise)
  for (const f of readdirSync(join(HERE, 'project/workflows'))) {
    const text = kit(`project/workflows/${f}`)
    if (!text.includes('uses: batonworks@version\n')) throw new Error(`${f} does not say where the process comes from.`)
    write(`.github/workflows/${f}`, text.replaceAll('uses: batonworks@version\n', `uses: ${NAME}@${commit}\n`))
  }
  rmSync(join(dir, 'design/player'), { recursive: true, force: true })
  cpSync(join(HERE, 'design/player'), join(dir, 'design/player'), { recursive: true })
  for (const f of ['AGENTS.md', 'README.md']) write(f, withPart(now(f, ''), `${FROM}\n\n${kit(`project/${f}`).trim()}\n\n${TO}`))
  const { process: _, ...own } = JSON.parse(now('skills.json', '{}'))
  write('skills.json', `${JSON.stringify({ process: `${NAME}@${commit}`, ...own }, null, 2)}\n`)
}

export async function create(folder, { name, brief, source = [] }) {
  if (!folder || !name?.trim() || !brief) refuse('Say the folder, the name and the brief: baton create <folder> --name "Next Door" --brief <file>')
  if (/[\r\n#<>`]/.test(name)) refuse('The name can only be plain words.')
  const dir = resolve(folder)
  if (existsSync(dir) && readdirSync(dir).length) refuse(`${dir} is not empty. Choose a new folder, so nothing of yours gets lost.`)
  const words = readFileSync(brief, 'utf8').trim()
  if (words.length < 100) refuse('The brief is almost empty. Write what it is, for whom, and what people can do with it.')
  const given = source.map((s) => resolve(s))
  const absent = given.find((s) => !existsSync(s))
  if (absent) refuse(`${absent} does not exist.`)
  const twice = given.map((s) => basename(s)).find((b, i, all) => all.indexOf(b) !== i)
  if (twice) refuse(`Two sources are both called "${twice}". Give one of them another name.`)
  const secret = [brief, ...given.flatMap(filesIn)].find((f) => statSync(f).size < 1e6 && SECRET.test(readFileSync(f, 'utf8')))
  if (secret) refuse(`There seems to be a password or key in ${secret}. Take it out first: everybody in the project and the AI models read these files.`)

  mkdirSync(join(dir, 'openspec'), { recursive: true })
  for (const f of ['.gitattributes', '.gitignore', 'CLAUDE.md', 'openspec/config.yaml']) cpSync(join(HERE, 'project', f), join(dir, f))
  writeFileSync(join(dir, 'README.md'), `# ${name.trim()}\n\nMade by people and agents who hand work to each other. What it is and for whom: [the brief](product/brief.md) and [the plan](product/plan.md).\n`)
  writeFileSync(join(dir, 'AGENTS.md'), `# ${name.trim()}\n\n- **What we make, for whom, and who owns what:** \`product/plan.md\`. The owner's own words: \`product/brief.md\`.\n`)
  writeFileSync(join(dir, 'features.json'), '{}\n')
  writeFileSync(join(dir, 'package.json'), '{\n  "private": true,\n  "type": "module"\n}\n')
  addProcess(dir, thisVersion())
  const git = gitIn(dir)
  git('init', '-q', '-b', 'staging')
  git('add', '-A')
  git('commit', '-q', '-m', 'The process: how people and agents work here', '-m', `From ${NAME}@${thisVersion()}`)
  git('switch', '-q', '-c', START)
  mkdirSync(join(dir, 'product'), { recursive: true })
  writeFileSync(join(dir, 'product/brief.md'), `${words}\n`)
  for (const s of given) cpSync(s, join(dir, 'product/sources', basename(s)), { recursive: true })
  git('add', '-A')
  git('commit', '-q', '-m', 'What the owner wants')
  return dir
}

const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(sk-[a-zA-Z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16}|xox[abpr]-[\w-]{10,})/
const filesIn = (path) => (statSync(path).isDirectory() ? readdirSync(path, { recursive: true }).map((f) => join(path, f)).filter((f) => statSync(f).isFile()) : [path])

// Every step here can run again, so after a problem you just start it again.
export function publish(folder, { repo, gh = (...args) => run('gh', args, { cwd: resolve(folder) }) } = {}) {
  const dir = resolve(folder ?? '')
  const git = gitIn(dir)
  if (!folder || !existsSync(join(dir, 'product/brief.md')) || !works(() => git('rev-parse', '--verify', 'staging') && git('rev-parse', '--verify', START))) refuse(`${dir} is not a project made with "create".`)
  if (git('status', '--porcelain')) refuse('Some files are not committed yet. Commit them first, so nothing is left behind.')
  const name = readFileSync(join(dir, 'README.md'), 'utf8').match(/^# (.+)$/m)[1]

  const known = works(() => git('remote', 'get-url', 'origin'))
  if (known) repo = known.match(/([\w.-]+\/[\w.-]+?)(\.git)?$/)?.[1]
  repo ??= `${gh('api', 'user', '--jq', '.login')}/${basename(dir).replace(/[^\w.-]+/g, '-')}`
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) refuse('Say the GitHub project as <owner>/<name>.')
  if (!known) gh('repo', 'create', repo, '--private', '--source', dir, '--remote', 'origin', '--description', `${name}, made by people and agents`)

  git('push', '-q', '-u', 'origin', 'staging') // first, so GitHub makes it the main branch
  gh('repo', 'edit', repo, '--default-branch', 'staging')
  gh('label', 'create', 'owner-look', '--repo', repo, '--force', '--color', 'FBCA04', '--description', 'The owner should look at this')
  const allowed = !!works(() => gh('api', '--method', 'PUT', `repos/${repo}/actions/permissions/workflow`, '-f', 'default_workflow_permissions=read', '-F', 'can_approve_pull_request_reviews=true'))
  git('push', '-q', '-u', 'origin', START)
  const open = works(() => gh('pr', 'view', START, '--repo', repo, '--json', 'url', '--jq', '.url'))
  const pr = open || gh('pr', 'create', '--repo', repo, '--base', 'staging', '--head', START, '--title', `Start of ${name}`, '--body',
    `[What the owner wants](https://github.com/${repo}/blob/${START}/product/brief.md). The plan, the first specs and three design systems to choose from will come here too.\n\nEvery step of an agent is reported below.`)
  return { repo, pr, allowed }
}

// Claude Code and OpenCode both read ~/.claude/skills. Codex reads ~/.agents/skills.
export function installSkill() {
  const places = [join(homedir(), '.claude/skills'), ...(existsSync(join(homedir(), '.codex')) ? [join(homedir(), '.agents/skills')] : [])].map((p) => join(p, 'start-project'))
  const text = (p) => (existsSync(join(p, 'SKILL.md')) ? readFileSync(join(p, 'SKILL.md'), 'utf8') : '')
  const other = places.find((p) => existsSync(p) && !/start\.mjs|baton create/.test(text(p)))
  if (other) refuse(`${other} is another skill with the same name. Move it away first.`)
  const old = places.filter((p) => text(p) !== kit('.agents/skills/start-project/SKILL.md'))
  for (const p of old) { rmSync(p, { recursive: true, force: true }); cpSync(join(HERE, '.agents/skills/start-project'), p, { recursive: true }) }
  return old
}

// Gives the project somebody is in the newest version, as a pull request.
export function update(project, { base = 'staging', commit = thisVersion(), gh = (args, input) => sh('gh', args, input) } = {}) {
  if (project.commit === commit) return { newest: true }
  const branch = `baton-update-${commit.slice(0, 7)}`
  const open = JSON.parse(gh(['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url']))[0]
  if (open) return { pr: open.url }
  return inCopy(base, (dir, git) => {
    addProcess(dir, commit)
    git('add', '-A')
    if (!git('status', '--porcelain')) return { newest: true }
    git('commit', '-q', '-m', 'The newest version of the process', '-m', `From ${NAME}@${commit}`)
    git('push', '-q', 'origin', `HEAD:refs/heads/${branch}`)
    return { pr: gh(['pr', 'create', '--base', base, '--head', branch, '--title', 'Batonworks: the newest version', '--body-file', '-'],
      `This changes how people and agents work here, not the product itself.\n\nWhat is new: https://github.com/${NAME}/compare/${project.commit}...${commit}\n\n**Merge it when no agent is in the middle of a step.** Changes that are open get it by themselves with their next step.`) }
  })
}
