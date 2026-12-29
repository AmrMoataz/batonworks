// How this project is installed, built, tested and started. The architect writes that in stack.json, for any language or framework:
//   install, build   commands (both may be left out)
//   test             the command that runs the tests of one <feature>, and prints the name of every test
//   start            the command that shows the built product on <port> (left out when there is nothing to open in a browser)
//   page             the address of the first page of a <feature>
//   code             where the code of a feature lives: "*" for every feature, and more under the name of one feature
//   shared           what every feature may change, such as package.json
// Without stack.json it is the smallest project there is: plain HTML, CSS and JavaScript.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const PLAIN = {
  test: 'node --test --test-reporter=spec "app/<feature>/*.test.js"',
  start: 'python3 -m http.server <port>',
  page: '/app/<feature>/index.html',
  code: { '*': ['app/<feature>/'] },
  shared: [],
}
// The process itself, the specs and the design. No stack can hand these to a coder.
const PROTECTED = '\\.agents/|\\.github/|\\.git/|openspec/|design/|agreements/|product/|(?:features|skills|stack)\\.json$|(?:AGENTS|CLAUDE|README)\\.md$|\\.env$|\\.gitattributes$'

export const stack = (cwd = '.') => (existsSync(join(cwd, 'stack.json')) ? JSON.parse(readFileSync(join(cwd, 'stack.json'), 'utf8')) : PLAIN)
const fill = (text, feature, port) => text.replaceAll('<feature>', feature).replaceAll('<port>', port)
export const codePaths = (feature, s = stack()) => [...(s.code['*'] ?? []), ...(s.code[feature] ?? [])].map((p) => fill(p, feature))
export const pageOf = (feature) => fill(stack().page ?? '/', feature)

// What a role may change, as one pattern. A path that ends with / is a folder.
const pattern = (paths) => paths.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (p.endsWith('/') ? '' : '$'))
export const coderMay = (feature, change) => new RegExp(`^(?:openspec/changes/${change}/tasks\\.md$|(?!${PROTECTED})(?:${pattern([...codePaths(feature), ...(stack().shared ?? [])]).join('|')}))`)
export const architectMay = () => new RegExp(`^(?:product/architecture\\.md$|stack\\.json$|(?!${PROTECTED}))`)

// Returns what is wrong with stack.json, or nothing.
export function stackProblem() {
  let s
  try { s = stack() } catch (e) { return `stack.json is not valid JSON: ${e.message}` }
  for (const key of ['install', 'build', 'test', 'start', 'page']) if (s[key] !== undefined && typeof s[key] !== 'string') return `"${key}" in stack.json must be text.`
  if (!s.test?.includes('<feature>')) return '"test" in stack.json must be a command with <feature> in it, so the tests of one feature can run alone.'
  if (s.start && !s.start.includes('<port>')) return '"start" in stack.json must have <port> in it.'
  if (!s.code?.['*']?.some((p) => p.includes('<feature>'))) return '"code" in stack.json needs "*" with a folder that has <feature> in it.'
  const wrong = [...Object.values(s.code).flat(), ...(s.shared ?? [])].find((p) => typeof p !== 'string' || !p || /^[/\\]|\.\.|\\/.test(p) || new RegExp(`^(?:${PROTECTED})`).test(p))
  if (wrong !== undefined) return `"${wrong}" in stack.json can't be code of a feature: it is outside the project, or it belongs to the process, the specs or the design.`
}

const run = (command, env, cwd, minutes = 10) => {
  const r = spawnSync(command, { shell: true, cwd, encoding: 'utf8', env: { ...env, CI: '1', NO_COLOR: '1' }, timeout: minutes * 60_000, maxBuffer: 1 << 28 })
  const output = `${r.stdout}${r.stderr}`
  return { ok: r.status === 0, output: r.error ? `${output}\n${r.error.message}` : output }
}

// Installs once per folder. again: also when it was done before, to see whether what was committed is enough.
const installed = new Map()
export function install(env, { cwd = '.', again = false } = {}) {
  const command = stack(cwd).install
  if (!command) return { ok: true, output: '' }
  if (again || !installed.has(cwd)) installed.set(cwd, run(command, env, cwd))
  return installed.get(cwd)
}
export function build(env, { cwd = '.' } = {}) {
  const command = stack(cwd).build
  return command ? run(command, env, cwd) : { ok: true, output: '' }
}

const isTest = (f) => /(?:\.(?:test|spec)\.\w+|_test\.\w+|Tests?\.\w+|[\\/]test_[^\\/]+)$/.test(f)
export const hasTests = (feature, cwd = '.') => codePaths(feature, stack(cwd)).map((p) => join(cwd, p)).filter(existsSync)
  .some((p) => (statSync(p).isDirectory() ? readdirSync(p, { recursive: true }).some((f) => isTest(`/${f}`)) : isTest(p)))
export const testFeature = (feature, env, cwd = '.') => run(fill(stack(cwd).test, feature), env, cwd, 5)

// Starts the built product and waits until it answers. Returns { url, stop }, or { problem }.
export async function serve(env, port = 8124) {
  if (!stack().start) return { problem: 'This project has nothing to open in a browser.' }
  const child = spawn(fill(stack().start, '', port), { shell: true, detached: process.platform !== 'win32', env: { ...env, CI: '1', NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = '', ended = false
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { output = (output + d).slice(-3000) })
  child.on('exit', () => { ended = true })
  // The command is a shell that starts the real program, so both have to stop.
  const stop = () => {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
    else try { process.kill(-child.pid, 'SIGKILL') } catch { /* it had already ended */ }
  }
  const url = `http://localhost:${port}`
  for (let i = 0; i < 60 && !ended; i++) {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) }).catch(() => null)
    if (r && r.status < 500) return { url, stop }
    await wait(1000)
  }
  stop()
  return { problem: `"${stack().start}" did not answer on ${url} within a minute.\n${output}` }
}
