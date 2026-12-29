// Who is at this computer: the GitHub account that "gh" is signed in with. So every change says who made it, also when Git has another name here.
import { execFileSync, spawnSync } from 'node:child_process'

let me
const INSTALL = { win32: 'winget install --id GitHub.cli', darwin: 'brew install gh' }[process.platform] ?? 'https://cli.github.com'
export function whyNot(e) {
  const no = (why, more) => Object.assign(new Error(why), { refused: true, ...more })
  if (e.code === 'ENOENT') return no(`GitHub's own command is not on this computer yet. Get it with: ${INSTALL}\nThen open a new terminal and try again.`)
  // 4 is what "gh" says when nobody is signed in, and 401 when the sign-in is not good any more.
  if (e.status === 4 || /HTTP 401/.test(e.stderr)) return no('You are not signed in to GitHub on this computer. Run "gh auth login", then try again.', { signIn: true })
  return no(`GitHub does not say who you are. Are you online?\n\n${String(e.stderr ?? e.message).trim()}`)
}

// GitHub's own sign-in, in the browser. We never see a password, and "gh" keeps the sign-in where it always does.
export function signIn() {
  const copies = spawnSync('gh', ['auth', 'login', '--help'], { encoding: 'utf8' }).stdout?.includes('--clipboard')
  console.log(`GitHub gives you a short code${copies ? ' and copies it for you' : ''}. Press Enter at every question, then paste the code in your browser and approve.\n`)
  const done = spawnSync('gh', ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', ...(copies ? ['--clipboard'] : [])], { stdio: 'inherit' })
  if (done.status !== 0) throw Object.assign(new Error('You are not signed in, so it stops here.'), { refused: true })
  me = undefined
}

export function who() {
  if (me) return me
  let user
  try { user = JSON.parse(execFileSync('gh', ['api', 'user', '--jq', '{login, name, id}'], { encoding: 'utf8', stdio: 'pipe' })) } catch (e) { throw whyNot(e) }
  // GitHub links this address to the account, and it does not show anybody's real one.
  return me = { login: user.login, name: user.name?.trim() || user.login, email: `${user.id}+${user.login}@users.noreply.github.com` }
}

// For "git commit": a person on their own computer, and the process itself on GitHub.
export const author = () => {
  const { name, email } = process.env.GITHUB_ACTIONS ? { name: 'process', email: 'process@agents.invalid' } : who()
  return ['-c', `user.name=${name}`, '-c', `user.email=${email}`]
}
