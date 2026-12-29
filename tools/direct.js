// Somebody changed the shared branch without a pull request, or merged one that the process had not approved. This can't stop it, but it opens an issue that says who, what and how to put it right.
// It runs on GitHub after every push to that branch by a person. What the agents merge does not start it.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ours, readMark } from './approval.js'
import { codePaths } from './stack.js'

// commits: [{ sha, title, who, files }], and cameIn(sha) says how: with a pull request that was 'approved' by the process, one that was only 'merged', or nothing.
export function directIssue(commits, cameIn, { branch, features = {} }) {
  const found = commits.map((c) => ({ ...c, files: c.files.filter((f) => !ours(f)) })).filter((c) => c.files.length).map((c) => ({ ...c, how: cameIn(c.sha) })).filter((c) => c.how !== 'approved')
  if (!found.length) return
  const people = [...new Set(found.map((c) => c.who))]
  const files = [...new Set(found.flatMap((c) => c.files))]
  const touched = Object.keys(features).filter((f) => files.some((file) => [`openspec/specs/${f}/`, `design/${f}/`, ...codePaths(f)].some((p) => file.startsWith(p))))
  const what = [[/^openspec\//, 'a spec'], [/^design\//, 'a design'], [/^agreements\//, 'an agreement']].filter(([re]) => files.some((f) => re.test(f))).map(([, w]) => w)
  return {
    title: `${people.join(' and ')} ${found.every((c) => c.how === 'merged') ? `merged ${what.join(' and ') || 'a change'} into ${branch} before it was approved` : `changed ${what.join(' and ') || 'the product'} directly on ${branch}`}`,
    logins: [...new Set(touched.map((f) => features[f].login).filter(Boolean))],
    body: `Nobody reviewed this, and other features were not told.

${found.map((c) => `- ${c.sha} ${c.title} (${c.who})\n${c.files.slice(0, 20).map((f) => `  - \`${f}\``).join('\n')}${c.files.length > 20 ? `\n  - and ${c.files.length - 20} more` : ''}`).join('\n')}
${touched.length ? `\n**Features:** ${touched.join(', ')}\n` : ''}
**Is it right?** Then close this issue. The specs, the drawings and the product must still say the same, so look at all three.
**Is it wrong, or are you not sure?** Take it back with \`git revert <commit>\`, and make it a change with a pull request. \`AGENTS.md\` says how.`,
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const sh = (cmd, args, input = '') => execFileSync(cmd, args, { encoding: 'utf8', input, maxBuffer: 1e8 }).trim()
  const { before, after, repository: { full_name: repo }, ref } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  if (/^0+$/.test(before) || /^0+$/.test(after)) process.exit() // the branch is new or gone
  // Only the first line of history: what came in with a merge counts as that merge.
  const commits = sh('git', ['log', '--first-parent', '--reverse', '--format=%H%x1f%an%x1f%s', `${before}..${after}`]).split('\n').filter(Boolean).map((l) => l.split('\x1f'))
    .map(([sha, who, title]) => ({ sha, who, title, files: sh('git', ['diff', '--name-only', `${sha}^1`, sha]).split('\n').filter(Boolean) }))
  const branch = ref.replace('refs/heads/', '')
  const cameIn = (sha) => {
    const merged = JSON.parse(sh('gh', ['api', `repos/${repo}/commits/${sha}/pulls`])).filter((p) => p.merged_at && p.base.ref === branch)
    return merged.some((p) => readMark(repo, p.head.sha, branch)?.state === 'success') ? 'approved' : merged.length ? 'merged' : undefined
  }
  const issue = directIssue(commits, cameIn, { branch, features: existsSync('features.json') ? JSON.parse(readFileSync('features.json', 'utf8')) : {} })
  if (!issue) { console.log('Nothing of the product went around the process.'); process.exit() }
  const url = sh('gh', ['issue', 'create', '--title', issue.title, '--body-file', '-'], issue.body)
  for (const login of issue.logins) try { sh('gh', ['issue', 'edit', url, '--add-assignee', login]) } catch { console.log(`${login} could not be told.`) }
  console.log(url)
}
