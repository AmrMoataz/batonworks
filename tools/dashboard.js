// Opens the dashboard of this project on this computer: baton open
// Somebody who is not signed in to GitHub yet can do that right here. To use another account: baton open --sign-in
// It shows what is on GitHub. What somebody changes there is saved with the name of the GitHub account they are signed in with.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { ADDRESS, NAME, gitIn, home as baton, refuse } from './version.js'
import { signIn, who } from './who.js'

// One copy of the dashboard on this computer serves every project. It is updated when there is something new.
export function getDashboard(home = baton('dashboard')) {
  const page = join(home, 'dashboard')
  const git = gitIn(home)
  let fresh = !existsSync(join(home, '.git'))
  if (fresh) {
    mkdirSync(home, { recursive: true })
    const got = git('clone', '-q', '--depth', '1', '--branch', 'main', ADDRESS, '.')
    if (!got.ok) refuse(`The dashboard could not be fetched from ${NAME}. Are you online, and can you open https://github.com/${NAME}?\n\n${got.problem}`)
  } else if (git('fetch', '-q', '--depth', '1', 'origin', 'main').ok) {
    fresh = !git('diff', '--quiet', 'HEAD', 'FETCH_HEAD', '--', 'dashboard/package-lock.json').ok
    git('reset', '-q', '--hard', 'FETCH_HEAD')
  } else console.log('No connection to GitHub, so this is the dashboard you already had.')
  if (fresh || !existsSync(join(page, 'node_modules/vite'))) {
    console.log('Getting the dashboard ready. This takes a minute, and only happens the first time and when its packages change.')
    if (spawnSync('npm ci --ignore-scripts --no-audit --no-fund --loglevel=error', { cwd: page, shell: true, stdio: 'inherit' }).status !== 0) refuse('The dashboard could not be installed. See above.')
  }
  return page
}

const free = (port) => new Promise((done) => { const s = createServer().once('error', () => done(false)).listen(port, 'localhost', () => s.close(() => done(true))) })

// Asks for a sign-in only when a person sits there to do it.
export function person({ again, there = process.stdin.isTTY, ask = who, login = signIn } = {}) {
  if (!again) {
    try { return ask() } catch (e) { if (!e.signIn || !there) throw e }
    console.log('You are not signed in to GitHub on this computer yet, so that comes first.')
  }
  login()
  return ask()
}

export async function open(dir, port, again) {
  const git = gitIn(dir)
  const origin = git('remote', 'get-url', 'origin')
  if (!origin.ok) refuse(`${dir} is not on GitHub yet, and the dashboard shows what is there.`)
  const { name, login } = person({ again })
  const page = getDashboard()
  let at = Number(port ?? 3002)
  while (!(await free(at))) at++
  const start = git('rev-parse', '--verify', '-q', 'refs/remotes/origin/feature/start').ok && !git('cat-file', '-e', 'refs/remotes/origin/staging:design/tokens.css').ok
  const path = `/${start ? '?branch=feature%2Fstart' : ''}`
  console.log(`\nThe dashboard: http://localhost:${at}${path}\nYou are ${name}${name === login ? '' : ` (${login})`}. Your changes are saved with that name. Not you? baton open --sign-in\nIt works as long as this keeps running. To stop it: Ctrl+C\n`)
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(at), '--strictPort', '--bypass-lock', ...(process.stdout.isTTY ? ['--open', path] : [])], { cwd: page, stdio: 'inherit', env: { ...process.env, PROJECT: dir } })
  vite.on('exit', (code) => process.exit(code ?? 1))
}
