// The process lives in one place. A project only says which version it works with ("process" in skills.json), and this gets that version.
// So everybody in a project, and the agents on GitHub, follow exactly the same rules and skills, whatever is installed on their own computer.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const HERE = fileURLToPath(new URL('..', import.meta.url)) // this version
// Where the process lives: a GitHub project, or for a test a folder with a copy of it. What a project says is never trusted, because we run what comes from there.
export const SOURCE = process.env.BATON_SOURCE ?? 'AmrMoataz/batonworks'
export const NAME = existsSync(SOURCE) ? basename(resolve(SOURCE)) : SOURCE
export const ADDRESS = existsSync(SOURCE) ? pathToFileURL(resolve(SOURCE)).href : `https://github.com/${SOURCE}.git`
export const home = (...p) => join(homedir(), '.baton', ...p)

export const refuse = (why) => { throw Object.assign(new Error(why), { refused: true }) }
// GitHub's own sign-in also for git, so a private project works without any other setup.
export const LOGIN = ['-c', 'credential.https://github.com.helper=', '-c', 'credential.https://github.com.helper=!gh auth git-credential']
export const gitIn = (cwd) => (...args) => {
  const r = spawnSync('git', [...LOGIN, ...args], { cwd, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), problem: (r.stderr || String(r.error ?? '')).trim() }
}
const noAccess = (problem) => refuse(`${NAME} does not answer. Are you online, and can you open https://github.com/${NAME}?\n\n${problem}`)

export function newest() {
  const r = gitIn(homedir())('ls-remote', ADDRESS, 'refs/heads/main')
  return r.ok && r.out ? r.out.split(/\s/)[0] : noAccess(r.problem)
}

// ponytail: old versions stay in ~/.baton/versions, about 3 MB each. Clean up when somebody has a lot of them.
export function getVersion(commit) {
  if (!/^[0-9a-f]{40}$/.test(commit)) refuse(`"process" in skills.json has to end with a whole commit, like ${NAME}@4f0c…`)
  const dir = home('versions', commit)
  if (existsSync(dir)) return dir
  const half = `${dir}.${process.pid}` // two at the same time never see each other's half
  mkdirSync(half, { recursive: true })
  const git = gitIn(half)
  const steps = [['init', '-q'], ['sparse-checkout', 'set', '--no-cone', '/*', '!/dashboard/'], ['fetch', '-q', '--depth', '1', ADDRESS, commit], ['checkout', '-q', 'FETCH_HEAD']]
  const wrong = steps.map((s) => git(...s)).find((r) => !r.ok)
  try { if (!wrong) renameSync(half, dir) } catch (e) { if (!existsSync(dir)) throw e } finally { rmSync(half, { recursive: true, force: true, maxRetries: 3 }) }
  return wrong ? noAccess(wrong.problem) : dir
}

// The project somebody is in, or nothing: its folder, and the framework and version it works with.
export function projectIn(dir) {
  const top = gitIn(dir)('rev-parse', '--show-toplevel')
  const root = top.ok && resolve(top.out)
  if (!root || !existsSync(join(root, 'skills.json'))) return
  const [name, commit] = (JSON.parse(readFileSync(join(root, 'skills.json'), 'utf8')).process ?? '').split('@')
  return name ? { root, name, commit } : undefined
}

// Agents look for skills in the project, so they are put there. Git leaves them alone: only what the project adds itself is committed.
export function placeSkills(root) {
  const from = join(HERE, '.agents/skills'), to = join(root, '.agents/skills'), list = join(to, '.gitignore')
  if (resolve(from) === resolve(to)) return
  const names = readdirSync(from).filter((n) => n !== 'start-project' && n !== '.gitignore') // a project does not start projects
  const version = gitIn(HERE)('rev-parse', 'HEAD').out || process.env.BATON
  const now = `# From Batonworks ${version}. Don't change these here: "baton" writes them again.\n/.gitignore\n${names.map((n) => `/${n}/\n`).join('')}`
  const before = existsSync(list) ? readFileSync(list, 'utf8') : ''
  if (now === before) return
  for (const [, name] of before.matchAll(/^\/([\w-]+)\/$/gm)) rmSync(join(to, name), { recursive: true, force: true })
  for (const name of names) cpSync(join(from, name), join(to, name), { recursive: true })
  writeFileSync(list, now)
}
