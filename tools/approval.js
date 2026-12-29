// The green or yellow mark on a pull request: "Approved for staging". Only the process turns it green, for one exact version, right before it merges.
// Every new commit starts without it. handover.js sets it after each step, and this file sets it on GitHub when a person opens or changes a pull request.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// The process itself, and closing a point, are not part of the product.
const OURS = /^(\.agents|\.github|points|design\/player)\/|^(README|AGENTS|CLAUDE)\.md$|^skills\.json$|^\.git/
export const ours = (file) => OURS.test(file)

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1e8 }).trim()

// The branch is in the name, so an approval for staging is never one for production. Fake agents can only give a fake approval.
export const markName = (base, fake) => `${fake ? 'FAKE approval' : 'Approved'} for ${base}`

export const setMark = (repo, sha, { base, fake, ok, text, url }) => gh('api', '--silent', `repos/${repo}/statuses/${sha}`, '-f', `state=${ok ? 'success' : 'pending'}`,
  '-f', `context=${markName(base, fake)}`, '-f', `description=${text.length > 140 ? `${text.slice(0, 139)}…` : text}`, ...(url ? ['-f', `target_url=${url}`] : []))

// Anybody in the project can set a mark with this name, so only one that GitHub Actions has set counts. The newest is first.
export const markOf = (marks, base) => marks.find((m) => m.context === markName(base) && m.creator?.login === 'github-actions[bot]')
export const readMark = (repo, sha, base) => markOf(JSON.parse(gh('api', `repos/${repo}/commits/${sha}/statuses?per_page=100`)), base)

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { pull_request: pr, repository: { full_name: repo } } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const base = pr.base.ref, sha = pr.head.sha
  const now = readMark(repo, sha, base)
  if (now) { console.log(`Already there: ${now.description}`); process.exit() }
  const files = gh('api', '--paginate', `repos/${repo}/pulls/${pr.number}/files?per_page=100`, '--jq', '.[] | .filename, (.previous_filename // empty)').split('\n').filter(Boolean)
  const ok = files.length > 0 && files.every(ours)
  setMark(repo, sha, { base, ok, text: ok ? 'This does not change the product, so no agent has to review it' : 'Not yet: no reviewer has seen this version' })
  console.log(ok ? 'Not about the product.' : 'Waiting for the process.')
}
