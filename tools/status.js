// What is running in this project, and what waits for a person: baton status
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { START, isRunOf, limitsOf, next } from './rules.js'
import { settings } from './references.js'
import { gitIn } from './version.js'

const words = (role) => role.replaceAll('-', ' ')
const minutes = (since) => { const m = Math.max(0, Math.round((Date.now() - new Date(since)) / 60_000)); return m > 90 ? `${Math.round(m / 60)} hours` : `${m} min` }

// Who has a change now. running: the step that runs on GitHub. owner: whose feature it is. Returns the heading it belongs under, and what to say.
export function turnOf({ change, history, running, me, owner, total }) {
  if (running) return ['Working now', `the ${words(running.role)}, for ${minutes(running.since)}`]
  const last = history.at(-1)
  if (last?.status === 'took-over') return last.by === me ? ['Waits for you', `you took it over. Give it back with: baton give ${change} "<what you did>"`] : ['Somebody has it', `${last.by} took it over`]
  if (!history.length) return ['Not started', 'no agent has worked on it yet']
  if (owner && owner !== me) return ['Waits for somebody else', `it is the turn of ${owner}`]
  const what = next(history, total)
  if (what.pick) return ['Waits for you', 'pick a look on the dashboard: baton open']
  if (what.stop) return ['Waits for you', `it stopped: ${what.stop}`]
  return ['Waits for you', `nobody goes on with it. Next is ${what.run ? `the ${words(what.run)}` : 'the merger'}: baton give ${change}`]
}

export function status(root, me) {
  const gh = (...args) => JSON.parse(execFileSync('gh', args, { cwd: root, encoding: 'utf8', stdio: 'pipe', maxBuffer: 1e8 }))
  const git = gitIn(root)
  git('fetch', '-q', 'origin')
  const runs = gh('run', 'list', '--workflow', 'agent.yml', '--limit', '60', '--json', 'displayTitle,status,createdAt').filter((r) => r.status !== 'completed')
  const features = existsSync(`${root}/features.json`) ? JSON.parse(readFileSync(`${root}/features.json`, 'utf8')) : {}
  const groups = { 'Waits for you': [], 'Working now': [], 'Waits for somebody else': [], 'Somebody has it': [], 'Not started': [], 'Other pull requests': [] }
  for (const { number, title, headRefName: branch, url } of gh('pr', 'list', '--state', 'open', '--limit', '100', '--json', 'number,title,headRefName,url')) {
    const change = branch.match(/^(?:feature|test)\/([a-z0-9-]+)$/)?.[1]
    if (!change) { groups['Other pull requests'].push(`${title}\n    ${url}`); continue }
    const run = runs.find((r) => isRunOf(r.displayTitle, branch))
    const file = change === START ? 'product/history.jsonl' : `openspec/changes/${change}/history.jsonl`
    const history = git('show', `origin/${branch}:${file}`).out.split('\n').filter(Boolean).map((l) => JSON.parse(l))
    const [group, text] = turnOf({ change: branch.startsWith('test/') ? branch : change, history, running: run && { role: run.displayTitle.match(/([a-z-]+) on /)[1], since: run.createdAt }, me, owner: features[git('ls-tree', '--name-only', `origin/${branch}:openspec/changes/${change}/specs`).out.split('\n')[0]]?.login, total: limitsOf(history.at(-1)?.role ?? 'coder', change, settings().limits).total })
    groups[group].push(`${title} (#${number}): ${text}\n    ${url}`)
  }
  return Object.entries(groups).filter(([, all]) => all.length).map(([name, all]) => `${name}\n${all.map((l) => `  ${l}`).join('\n')}`).join('\n\n') || 'Nothing is open. Everything is merged.'
}
