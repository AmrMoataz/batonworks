// A person takes a change over from the agents, works on it, and gives it back. The dashboard has a button for both.
// By hand: baton take <change>                    the agents save what they have and stop
//          baton give <change> "<what you did>"   the agents check that and go on. This costs money
//          Behind that you can put the branch it will be merged into, when that is not staging.
// A change you started yourself is given to the agents in the same way. Then it also gets its pull request.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { numberSpecs } from './codes.js'
import { isRunOf, START, afterPerson, changeDir, featureOf, historyFile, readHistory } from './rules.js'
import { inCopy, sh } from './start-change.js'
import { who } from './who.js'

// A good reason not to do it. Somebody reads it on the dashboard.
const refuse = (why) => { throw Object.assign(new Error(why), { refused: true }) }
const tryIt = (fn) => { try { return fn() } catch { return undefined } }
const wait = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000)
const lines = (text) => text.split('\n').filter(Boolean)

// The branch of a change. One that starts with test/ only ever gets fake agents.
const changeOf = (branch) => branch.match(/^(?:feature|test)\/([a-z0-9-]+)$/)?.[1] ?? refuse('Which change?')
const prOf = (branch) => JSON.parse(tryIt(() => execFileSync('gh', ['pr', 'view', branch, '--json', 'number,state,url,baseRefName'], { encoding: 'utf8', stdio: 'pipe' })) || 'null')
const working = (branch) => JSON.parse(sh('gh', ['run', 'list', '--workflow', 'agent.yml', '--limit', '60', '--json', 'databaseId,displayTitle,status']))
  .filter((r) => r.status !== 'completed' && isRunOf(r.displayTitle, branch))

// Adds one line to the history of the change, as the person who does it.
function note(git, change, entry) {
  const history = readHistory(change)
  const { login: by } = who()
  const step = history.length + 1
  mkdirSync(dirname(historyFile(change)), { recursive: true })
  appendFileSync(historyFile(change), `${JSON.stringify({ step, at: new Date().toISOString(), role: 'owner', by, ...entry })}\n`)
  git('add', '-A')
  git('commit', '-q', '-m', `${change}: owner ${entry.status}`, '-m', entry.summary, '-m', `Step: ${step}`)
}
// The other tools read the folder they are started in.
const inside = (branch, work) => inCopy(branch, (dir, git) => {
  const before = process.cwd()
  process.chdir(dir)
  try { return work(git) } finally { process.chdir(before) } // Windows can't remove a folder somebody is in
})

export function takeOver(branch) {
  const change = changeOf(branch), { name } = who()
  const open = () => {
    const pr = prOf(branch)
    if (!pr) refuse('This change has no pull request yet, so no agent works on it. You can just start.')
    if (pr.state !== 'OPEN') refuse(`This is already ${pr.state.toLowerCase()}: ${pr.url}`)
    return pr
  }
  const { number, url } = open()
  // The agent that works now saves what it has. Another one can start at that same moment, so this looks again until it is quiet.
  for (let quiet = 0, looks = 0; quiet < 2; looks++) {
    const runs = working(branch)
    if (looks > 50) refuse(`The agents do not stop. Look here, and try again: ${url}`)
    if (looks % 10 === 0 || !quiet) for (const r of runs) tryIt(() => sh('gh', ['run', 'cancel', String(r.databaseId)]))
    quiet = runs.length ? 0 : quiet + 1
    if (quiet < 2) wait(3)
  }
  open() // the last step may have merged it
  return inside(branch, (git) => {
    const last = readHistory(change).at(-1)
    if (last?.status === 'took-over') refuse(`${last.by} already took this over.`)
    note(git, change, { status: 'took-over', summary: `${name} took this over from the agents.` })
    git('push', '-q', 'origin', `HEAD:refs/heads/${branch}`)
    sh('gh', ['pr', 'comment', String(number), '--body-file', '-'], `### ${name} took this over
The agents have saved their work and stopped. They go on when somebody gives it back, on the dashboard or with \`baton give ${change} "<what you did>"\`.`)
    return `It is yours now. Get it with: git fetch, git switch ${branch}, git pull`
  })
}

// Work that is only on this computer would be left behind.
function unsaved(branch) {
  if (tryIt(() => sh('git', ['branch', '--show-current'])) === branch && sh('git', ['status', '--porcelain'])) return 'You changed files that are not committed yet. Commit and push them first.'
  if (tryIt(() => sh('git', ['rev-list', '-n1', branch, '--not', '--remotes=origin']))) return `You have commits that are not on GitHub yet. First: git push -u origin ${branch}`
}

// Everything a person made since the last step of an agent, without what came in from others.
export function filesOf(git, change, base) {
  const history = readHistory(change)
  const last = history.length && git('log', '-1', ...(history.at(-1).status === 'took-over' ? ['--skip=1'] : []), '--format=%H', '--', historyFile(change))
  return [...new Set(lines(git('log', '--no-merges', '--no-renames', '--name-only', '--format=', 'HEAD', '--not', base, ...(last ? [last] : []))))]
    .filter((f) => f !== historyFile(change) && !f.startsWith('shots/')).sort()
}

export function giveBack(branch, said = '', into = 'staging') {
  const change = changeOf(branch), { name } = who(), fake = branch.startsWith('test/')
  tryIt(() => sh('git', ['fetch', '-q', '--prune', 'origin']))
  const left = unsaved(branch)
  if (left) refuse(left)
  if (!tryIt(() => sh('git', ['rev-parse', '--verify', '-q', `refs/remotes/origin/${branch}`]))) refuse(`There is no change "${change}" on GitHub. See what is there with: baton status`)
  let pr = prOf(branch)
  if (pr && pr.state !== 'OPEN') refuse(`This is already ${pr.state.toLowerCase()}: ${pr.url}`)
  if (working(branch).length) refuse('An agent is still working on this. Take it over first, or wait until it has stopped.')
  const base = pr?.baseRefName ?? into
  sh('git', ['fetch', '-q', 'origin', `+refs/heads/${base}:refs/remotes/origin/${base}`])

  return inside(branch, (git) => {
    if (!existsSync(tryIt(() => changeDir(change)) ?? '')) refuse(`There is no folder openspec/changes/${change}/ on this branch, so the agents would not know what this change is for.`)
    const feature = tryIt(() => featureOf(change)) ?? refuse(`openspec/changes/${change}/specs/ needs one folder, with the name of the feature this is about.`)
    const history = readHistory(change)
    const files = filesOf(git, change, `origin/${base}`)
    if (!history.length && !files.length) refuse('There is nothing on this branch yet.')
    for (const c of new Set(files.map((f) => f.match(/^openspec\/changes\/([^/]+)\/specs\//)?.[1]).filter(Boolean))) if (existsSync(`openspec/changes/${c}/specs`)) numberSpecs(`openspec/changes/${c}/specs`)

    const what = afterPerson(files, change, history)
    const summary = said.replace(/\s+/g, ' ').trim().slice(0, 500) || (files.length ? `${name} worked on this.` : `${name} gave it back without a change.`)
    note(git, change, { status: 'gave-back', summary, files: files.slice(0, 200), ...(what.run && { next: what.run }) })
    git('push', '-q', 'origin', `HEAD:refs/heads/${branch}`)
    pr ??= { url: sh('gh', ['pr', 'create', '--base', base, '--head', branch, '--title', `${fake ? 'FAKE ' : ''}${feature}: ${change.replaceAll('-', ' ')}`, '--body-file', '-'], `${summary}\n\n**Change:** \`openspec/changes/${change}/\`\n\nEvery step is reported below.`) }
    sh('gh', ['pr', 'comment', branch, '--body-file', '-'], `### ${name} gave this ${history.length ? 'back' : ''} to the agents
${summary}
${files.length ? `\n<details><summary>${files.length === 1 ? '1 file' : `${files.length} files`}</summary>\n\n${files.slice(0, 200).map((f) => `- \`${f}\``).join('\n')}\n\n</details>\n` : ''}
**Next: ${what.run ? `the ${what.run}` : what.stop}**`)
    if (what.run) sh('gh', ['workflow', 'run', 'agent.yml', '--ref', base, '-f', `change=${change}`, '-f', `role=${what.run}`, '-f', `branch=${branch}`, '-f', `fake=${fake}`])
    return what.run ? `The ${what.run.replaceAll('-', ' ')} goes on with it: ${pr.url}` : `The agents have it, but ${what.stop}: ${pr.url}`
  })
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href) {
  const [what, name, said, into] = process.argv.slice(2)
  const work = { 'take-over': takeOver, 'give-back': giveBack }[what]
  try {
    if (!work || !name) refuse(readFileSync(new URL(import.meta.url), 'utf8').match(/^(\/\/.*\n)+/)[0].replaceAll('// ', '').trim())
    console.log(work(name.includes('/') ? name : `feature/${name}`, said, into))
  } catch (e) { console.error(e.refused ? e.message : e); process.exit(e.refused ? 2 : 1) }
}
