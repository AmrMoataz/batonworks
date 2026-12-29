#!/usr/bin/env node
// The one command for everything: "baton" says what it can do.
// It is small on purpose. In a project it gets the version that project works with, and hands over to that one. So it hardly ever has to be installed again.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { HERE, NAME, getVersion, home, newest, placeSkills, projectIn, refuse } from './version.js'

const HELP = `Batonworks: people and agents build together, and hand the work to each other.

  baton start                      start a new project, together with your own agent
  baton open                       open the dashboard. Another GitHub account: --sign-in
  baton status                     what is running, and what waits for you
  baton take <change>              take a change over from the agents
  baton give <change> "<what>"     give it back, and say what you did. The agents go on, and that costs money
  baton update                     give this project the newest version

Inside a project your agent uses these too:
  baton design, animation, codes, points, tidy, follow, references, font
And to make a project: baton create, baton publish`

const TOOLS = ['design', 'animation', 'codes', 'points', 'tidy', 'follow', 'references', 'font'] // each is a file here with its own explanation
const NEWEST = ['start', 'create', 'publish', 'update'] // these are about the process itself, so they always use the newest
const PROMPT = 'Start a new project. Use the start-project skill.'
const AGENTS = { claude: ['Claude Code', [PROMPT]], opencode: ['OpenCode', ['--prompt', PROMPT]], codex: ['Codex', [PROMPT]] }
const INSTALL = `npm install -g github:${NAME}`

const [what, ...rest] = process.argv.slice(2)
const start = (cmd, args, env = {}) => spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1

// Which version has to do this. On GitHub that is already decided.
function versionFor(project) {
  if (process.env.BATON) return HERE
  if (project && project.name !== NAME) refuse(`This project works with ${project.name}, and your "baton" with ${NAME}. It never runs something from another place.`)
  return getVersion(NEWEST.includes(what) ? newest() : project.commit)
}

async function main() {
  if (!what || ['help', '--help', '-h'].includes(what)) return console.log(HELP)
  if (![...NEWEST, ...TOOLS, 'open', 'status', 'take', 'give'].includes(what)) refuse(`"${what}" does not exist.\n\n${HELP}`)
  const project = projectIn(process.cwd())
  if (!project && !['start', 'create', 'publish'].includes(what)) refuse(`${process.cwd()} is not a project of Batonworks. Go to the folder of one, or make a new one with: baton start`)

  const version = versionFor(project)
  if (resolve(version) !== resolve(HERE)) return process.exitCode = start(process.execPath, [join(version, 'tools/baton.js'), what, ...rest], { BATON: version, BATON_FROM: HERE })
  if (project && !NEWEST.includes(what)) { process.chdir(project.root); placeSkills(project.root) }

  if (TOOLS.includes(what)) return process.exitCode = start(process.execPath, [join(HERE, `tools/${what}.js`), ...rest])
  return { start: begin, create: make, publish: share, open, status, take, give, update }[what](project)
}

// Most agents start with a first message. The conversation itself is in the skill, so it is the same in all of them.
async function begin() {
  const { installSkill } = await import('./create.js')
  const added = installSkill()
  if (added.length) console.log(`Your agent now knows how to start a project: ${added.join(', ')}\n`)
  const shell = process.platform === 'win32'
  const launch = (agent, args, stdio) => (shell ? spawnSync([agent, ...args.map((a) => (a.includes(' ') ? `"${a}"` : a))].join(' '), { shell, stdio }) : spawnSync(agent, args, { stdio })).status // only our own words, so the quotes are safe
  const here = Object.keys(AGENTS).filter((a) => launch(a, ['--version'], 'ignore') === 0)
  if (!here.length || !process.stdin.isTTY) return console.log('Open your agent, and say: start a new project.')
  let pick = here[0]
  if (here.length > 1) {
    const ask = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await ask.question(`Which agent do you want to use?\n${here.map((a, i) => `  ${i + 1}. ${AGENTS[a][0]}`).join('\n')}\nNumber (Enter is 1): `)
    ask.close()
    pick = here[(Number(answer) || 1) - 1] ?? refuse('That number is not in the list.')
  }
  process.exitCode = launch(pick, AGENTS[pick][1], 'inherit') ?? 1
}

const options = (more) => parseArgs({ args: rest, allowPositionals: true, options: more })
async function make() {
  const { create } = await import('./create.js')
  const { values, positionals: [folder] } = options({ name: { type: 'string' }, brief: { type: 'string' }, source: { type: 'string', multiple: true } })
  const dir = await create(folder, values)
  placeSkills(dir)
  console.log(`Made ${dir}\nOnly on this computer so far. Its branch "feature/start" has the brief.\n\nNext, to put it on GitHub: baton publish "${folder}"`)
}
async function share() {
  const { publish } = await import('./create.js')
  const { values, positionals: [folder] } = options({ repo: { type: 'string' } })
  const { repo, pr, allowed } = publish(folder, values)
  console.log(`On GitHub, only for you and who you invite: https://github.com/${repo}\nThe start: ${pr}\n${allowed ? '' : `
GitHub did not allow one setting. The agents need it to follow each other's changes. Turn it on yourself:
https://github.com/${repo}/settings/actions > "Allow GitHub Actions to create and approve pull requests"\n`}
The agents need a key to use AI. Only you should type it. It asks for the key and shows nothing:
gh secret set OPENROUTER_API_KEY --repo ${repo}

Next, to open the dashboard, in ${resolve(folder)}: baton open`)
}

const signedIn = async (again) => (await import('./dashboard.js')).person({ again })
async function open(project) {
  const { values } = options({ port: { type: 'string' }, 'sign-in': { type: 'boolean' } })
  await (await import('./dashboard.js')).open(project.root, values.port, values['sign-in'])
}
async function status(project) {
  const { login } = await signedIn()
  console.log((await import('./status.js')).status(project.root, login))
}

// "baton take" and "baton give" are about the branch somebody is on, unless they say another change.
const git = (...args) => { const r = spawnSync('git', args, { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout ?? '').trim() } }
export function whichChange(args, branch) {
  const mine = /^(feature|test)\/[a-z0-9-]+$/.test(branch) ? branch : undefined
  const named = /^(?:(?:feature|test)\/)?[a-z0-9-]+$/.test(args[0] ?? '') ? args[0] : undefined
  if (!named && !mine) refuse('Which change? See them with: baton status')
  return { branch: !named ? mine : named.includes('/') ? named : mine?.endsWith(`/${named}`) ? mine : `feature/${named}`, said: args[named ? 1 : 0] }
}
async function take() {
  await signedIn()
  const { branch } = whichChange(rest, git('branch', '--show-current').out)
  console.log('The agents save what they have and stop. This can take a minute.')
  const how = (await import('./person.js')).takeOver(branch)
  const clean = !git('status', '--porcelain').out
  const there = clean && git('fetch', '-q', 'origin').ok && git('switch', '-q', branch.replace(/^origin\//, '')).ok && git('merge', '-q', '--ff-only', `origin/${branch}`).ok
  console.log(there ? `It is yours now, and you are on it: ${branch}\nWhen you are done, commit and push. Then: baton give "<what you did>"` : how)
}
async function give() {
  await signedIn()
  const { branch, said } = whichChange(rest, git('branch', '--show-current').out)
  console.log((await import('./person.js')).giveBack(branch, said))
}
async function update(project) {
  await signedIn()
  const m = await import('./create.js')
  m.installSkill()
  const { newest: already, pr } = m.update(project)
  console.log(already ? 'This project already has the newest version.' : `Look at it and merge it: ${pr}\nEverybody else has it after "git pull".`)
  const said = renew(process.env.BATON_FROM)
  if (said) console.log(said)
}

// These two files are the only part that is really installed. Our own installer put them in ~/.baton/app, so there they can be replaced right away.
export function renew(from) {
  const parts = ['baton.js', 'version.js'].map((f) => join('tools', f))
  if (!from || parts.every((f) => readFileSync(join(from, f), 'utf8') === readFileSync(join(HERE, f), 'utf8'))) return
  if (!existsSync(home('app')) || realpathSync(from) !== realpathSync(home('app'))) return `\nThe command itself is newer too. Get it with: ${INSTALL}`
  for (const f of parts) cpSync(join(HERE, f), join(from, f))
  return 'The command itself is new now too.'
}

if (process.argv[1] && existsSync(process.argv[1]) && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) await main().catch((e) => {
  console.error(e.refused || e.code?.startsWith('ERR_PARSE_ARGS') ? e.message : e)
  process.exitCode = e.refused ? 2 : 1
})
