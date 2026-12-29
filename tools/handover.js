// Saves the step, reports it on the pull request, and starts whoever is next. Has GitHub access, but no AI key.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { setMark } from './approval.js'
import { follow } from './follow.js'
import { savePoints } from './points.js'
import { settings } from './references.js'
import { featureOf, historyFile, limitsOf, next, readHistory, roles } from './rules.js'

const { CHANGE, ROLE, BASE, BRANCH, CHAIN, FAKE, STOPPED, DEFAULT_BRANCH, GITHUB_TRIGGERING_ACTOR: actor, GITHUB_ACTOR_ID: actorId, GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: rulesBranch, GITHUB_RUN_ID: run } = process.env
const sh = (cmd, args, input = '') => execFileSync(cmd, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'] }).trim()
const git = (...args) => sh('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', ...args])

const { tells, codes, needs, points, closed, ...result } = JSON.parse(readFileSync('.agent-result.json', 'utf8'))
const step = readHistory(CHANGE).length + 1
const at = new Date().toISOString()
const by = actor === 'github-actions[bot]' ? undefined : actor // the person who started this step. The chain starts the next one as this bot
appendFileSync(historyFile(CHANGE), JSON.stringify({ step, at, role: ROLE, ...(by && { by }), ...result, told: tells.map((t) => `${t.feature}: ${t.agreement}, tests ${t.ok ? 'pass' : 'fail'}`) }) + '\n')
const found = savePoints({ points, closed }, { role: ROLE, change: CHANGE, step, at })

git('add', '-A')
// The owner is a person, so that step has their name.
const [name, email] = ROLE === 'owner' && by ? [by, `${actorId}+${by}@users.noreply.github.com`] : [`${ROLE} agent`, `${ROLE}@agents.invalid`]
git('-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q',
  '-m', `${CHANGE}: ${ROLE} ${result.status}`, '-m', result.summary, '-m', `Step: ${step}\nModel: ${result.model}${by ? `\nStarted by: ${by}` : ''}${codes.length ? `\nSpecs: ${codes.join(' ')}` : ''}`)
sh('gh', ['auth', 'setup-git'])
git('push', '-q', 'origin', `HEAD:${BRANCH}`)
const commit = git('rev-parse', 'HEAD')

const pr = sh('gh', ['pr', 'view', BRANCH, '--json', 'number', '--jq', '.number'])
let what = next(readHistory(CHANGE), limitsOf(ROLE, CHANGE, settings().limits).total)
if (what.merge && FAKE === 'true' && BASE === DEFAULT_BRANCH) what = { stop: `fake agents have reviewed nothing, so this never goes into ${BASE}` }
const chain = CHAIN === 'true' && STOPPED !== 'true'
const then = STOPPED === 'true' ? 'nobody, because somebody stopped it' : !chain ? 'nobody, this was a single step' : what.run ? `the ${what.run}` : what.merge ? 'merge' : `stopped: ${what.stop}`
setMark(repo, commit, { base: BASE, fake: FAKE === 'true', ok: Boolean(what.merge), url: `https://github.com/${repo}/actions/runs/${run}`,
  text: what.merge ? 'Reviewed and tested by the process' : `Not yet. ${chain && what.stop ? `Stopped: ${what.stop}` : `Next: ${then}`}` })
const pictures = roles[ROLE].makes && existsSync(`shots/${CHANGE}`) ? readdirSync(`shots/${CHANGE}`) : []

const howToPick = `### Your turn: pick a look, or make your own mix
**On the dashboard:** open the looks, start with the one you like most, and click any part of another look to take it. Then press the button to use it.

**Or here:**
1. Open [Run workflow](https://github.com/${repo}/actions/workflows/agent.yml) and choose the branch \`${rulesBranch}\`.
2. Fill in: change \`${CHANGE}\`, role \`owner\`, and your look under **pick**.
3. Parts you want from another look go under **mix**, for example \`logo=look-c button=look-b\`. For all colours or fonts: \`colours=look-b\`, \`fonts=look-b\`.

None of them? Leave **pick** on \`none\`, and write what you want to see in **note**. The designer then tries again.`

sh('gh', ['pr', 'comment', pr, '--body-file', '-'], `### ${step}. ${ROLE}: ${result.status}
${result.summary}

<details><summary>Details</summary>

${result.details}
${result.undone.length ? `\nUndone, because this role may not change them: ${result.undone.join(', ')}` : ''}
${codes.length ? `\nSpecs of this change: ${codes.join(', ')}` : ''}
</details>
${found.length ? `
**New points:**
${found.map((p) => `- ${p.must ? 'Must be solved' : 'Small'}, for ${p.for}: ${p.text.replace(/\s+/g, ' ').slice(0, 200)}${p.text.length > 200 ? '…' : ''} (\`${p.id}\`)`).join('\n')}
` : ''}${closed.length ? `\n**Solved:** ${closed.map((id) => `\`${id}\``).join(', ')}\n` : ''}
${pictures.map((p) => `<img width="240" alt="${p}" title="${p}" src="https://github.com/${repo}/blob/${commit}/shots/${CHANGE}/${p}?raw=true">`).join(' ')}

${ROLE.endsWith('designer') && existsSync(`design/${featureOf(CHANGE)}/references.md`) ? `[The examples it compared, and what it took from each](https://github.com/${repo}/blob/${commit}/design/${featureOf(CHANGE)}/references.md)\n\n` : ''}${needs.length ? `**This product still needs keys from the owner:** ${needs.map((n) => `\`${n}\``).join(', ')}. The work goes on without them. [How to give them](https://github.com/${repo}#keys)\n\n` : ''}Commit ${commit}${by ? ` · started by ${by}` : ''} · ${result.model} · ${result.minutes} min · $${result.usd ?? '?'} · [log](https://github.com/${repo}/actions/runs/${run})
**Next: ${then}**${what.look && chain ? ' · the owner should look at this' : ''}${what.pick ? `

${howToPick}` : ''}`)

if (!chain) process.exit()
if (what.look) sh('gh', ['pr', 'edit', pr, '--add-label', 'owner-look'])
else if (by && sh('gh', ['pr', 'view', pr, '--json', 'labels', '--jq', '.labels[].name']).split('\n').includes('owner-look')) sh('gh', ['pr', 'edit', pr, '--remove-label', 'owner-look']) // somebody has looked
if (what.run) sh('gh', ['workflow', 'run', 'agent.yml', '--ref', rulesBranch,
  '-f', `change=${CHANGE}`, '-f', `role=${what.run}`, '-f', `branch=${BRANCH}`, '-f', 'chain=true', '-f', `fake=${FAKE}`])
if (what.merge) {
  // GitHub can need a moment to see its own mark, when that is required.
  for (let tries = 1; ; tries++) {
    try { sh('gh', ['pr', 'merge', pr, '--merge', '--match-head-commit', commit]); break } catch (e) { if (tries === 4) throw e }
    await new Promise((done) => setTimeout(done, 4000))
  }
  // GitHub does not close the linked issues when a job does the merging.
  const linked = sh('gh', ['pr', 'view', pr, '--json', 'closingIssuesReferences', '--jq', '.closingIssuesReferences[].number'])
  for (const issue of linked.split('\n').filter(Boolean)) sh('gh', ['issue', 'close', issue, '--comment', `Done in #${pr}.`])
}

// Merged: tell the owner of every feature that uses something this change touched. Nobody has to say yes.
const features = JSON.parse(readFileSync('features.json', 'utf8'))
if (what.merge) for (const t of tells) {
  const label = `for-${t.feature}`
  sh('gh', ['label', 'create', label, '--force', '--description', `For the ${features[t.feature].owner}`])
  const url = sh('gh', ['issue', 'create', '--label', label, '--assignee', features[t.feature].login, '--body-file', '-',
    '--title', `${FAKE === 'true' ? 'FAKE ' : ''}For the ${t.feature} owner: the ${t.from} changed "${t.agreement}", ${t.ok ? 'your tests still pass' : 'your tests now fail'}`],
  `The ${t.from} owner changed something your feature uses. It is merged in #${pr}. You don't have to approve it.

**Your tests:** ${t.ok ? 'they still pass, so you probably have nothing to do.' : `they fail with this change, so the ${t.feature} feature needs to follow it.`}

**Why it changed**

${t.why}

**What changed** in \`agreements/${t.agreement}.json\`

\`\`\`diff
${t.diff}
\`\`\`
${t.ok ? '' : `
<details><summary>Your failing tests</summary>

\`\`\`
${t.output}
\`\`\`
</details>`}`)
  sh('gh', ['pr', 'comment', pr, '--body-file', '-'], `Told the ${t.feature} owner: ${url}`)
  if (t.ok) continue
  // Their tests fail, so their own agents start following the change. The owner can step in at any time.
  const issue = url.split('/').at(-1)
  try {
    follow(issue, { base: BASE, rules: rulesBranch, fake: FAKE === 'true' })
  } catch (e) {
    sh('gh', ['issue', 'comment', issue, '--body-file', '-'], `The agents could not start following this by themselves.

\`\`\`
${String(e.stderr || e.message).trim().slice(-500)}
\`\`\`

Start them by hand with \`baton follow ${issue}\`. If GitHub refused the pull request: Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests".`)
  }
}
