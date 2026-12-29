// Starts the change that follows an agreement somebody else changed. The message about it (an issue) is the request.
// Runs by itself after a merge that breaks a feature. By hand: baton follow <issue number>
import { pathToFileURL } from 'node:url'
import { sh, startChange } from './start-change.js'

export function follow(issue, { base = 'staging', rules = 'staging', fake = false } = {}) {
  const { body, labels } = JSON.parse(sh('gh', ['issue', 'view', String(issue), '--json', 'body,labels']))
  const feature = labels.map((l) => l.name.match(/^for-([a-z0-9-]+)$/)?.[1]).find(Boolean)
  const agreement = body.match(/agreements\/([a-z0-9-]+)\.json/)?.[1]
  if (!feature || !agreement) throw new Error(`Issue ${issue} is not a message about a changed agreement.`)

  const pr = startChange({ base, rules, fake }, () => ({
    change: `follow-${agreement}-${issue}`, feature, role: 'spec-writer', title: `follow the change to "${agreement}"`,
    files: { 'request.md': `${body}\n` },
    body: (home) => `The ${feature} feature follows a change somebody else made. The reason and the details are in #${issue}.

**Owner:** the ${feature} owner
**Change:** \`${home}/\`
${fake ? '' : `\nCloses #${issue}`}`,
  }))
  sh('gh', ['issue', 'comment', String(issue), '--body', `The ${feature} agents started following this: ${pr}`])
  return pr
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [issue, base, fake] = process.argv.slice(2)
  if (!/^\d+$/.test(issue ?? '')) { console.error('Usage: baton follow <issue number>'); process.exit(1) }
  console.log(follow(issue, { base, fake: fake === 'fake' }))
}
