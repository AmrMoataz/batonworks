// Tidy up: the agents solve every open point of one feature together, in a change of its own. The dashboard has a button for it.
// By hand: baton tidy <feature> [branch it is merged into]
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { aboutDrawing, readPoints } from './points.js'
import { sh, startChange } from './start-change.js'

// A good reason not to start. Somebody reads it on the dashboard.
const refuse = (why) => { throw Object.assign(new Error(why), { refused: true }) }

// dir: the newest version of the project. taken: the names of all branches.
export function planTidy(feature, dir, taken = []) {
  const features = JSON.parse(readFileSync(join(dir, 'features.json'), 'utf8'))
  if (!Object.hasOwn(features, feature)) refuse(`There is no feature called "${feature}".`)
  if (!existsSync(join(dir, 'openspec/specs', feature))) refuse('This feature is not built yet. Whoever builds it gets these points by themselves.')
  const points = readPoints(dir).filter((p) => p.for === feature && !p.closed).sort((a, b) => b.must - a.must)
  if (!points.length) refuse('There is nothing to do here.')

  const folder = (name) => (existsSync(join(dir, name)) ? readdirSync(join(dir, name)) : [])
  const names = [...folder('openspec/changes'), ...folder('openspec/changes/archive'), ...taken]
  const last = Math.max(0, ...names.map((n) => Number(n.match(new RegExp(`(?:^|[/-])tidy-${feature}-(\\d+)$`))?.[1] ?? 0)))
  const line = (p) => p.text.replace(/\s+/g, ' ').slice(0, 200) + (p.text.length > 200 ? '…' : '')
  const many = `${points.length} open point${points.length === 1 ? '' : 's'}`
  return {
    change: `tidy-${feature}-${last + 1}`, feature,
    role: points.some(aboutDrawing) ? 'designer' : 'coder', // the drawings first, because the code is made from them
    title: `tidy up ${many}`,
    files: {
      '.openspec.yaml': 'schema: spec-driven\nskip_specs: true\n', // no new rules. When the spec writer adds one, agent.js takes this away
      'proposal.md': `## Why

Reviewers left ${many} for this feature. They are too small for a change of their own, so they are solved here together.

## What Changes

- Every open point in \`points/${feature}/\`, as far as it can be solved in this feature.
- No new rules. When a point says that a rule is wrong, the coder asks the spec writer first.
`,
      'tasks.md': `## 1. The open points\n\n${points.map((p, i) => `- [ ] 1.${i + 1} \`${p.id}\`: ${line(p)}`).join('\n')}\n`,
    },
    body: (home) => `The agents solve what reviewers left for this feature, together.

${points.map((p) => `- \`${p.id}\`: ${line(p)}`).join('\n')}

**Owner:** the ${features[feature].owner ?? feature}
**Change:** \`${home}/\`
What can't be solved here stays on the list.`,
  }
}

export function tidy(feature, { base = 'staging', fake = false } = {}) {
  if (!/^[a-z0-9-]+$/.test(feature ?? '')) refuse('Which feature?')
  // Two at the same time would solve the same points twice.
  const open = JSON.parse(sh('gh', ['pr', 'list', '--state', 'open', '--limit', '500', '--json', 'headRefName,url']))
  const running = open.find((p) => new RegExp(`/tidy-${feature}-\\d+$`).test(p.headRefName))
  if (running) refuse(`The agents are already tidying up this feature: ${running.url}`)
  const taken = sh('git', ['ls-remote', '--heads', 'origin']).split('\n').map((l) => l.split('\t')[1] ?? '')
  return startChange({ base, fake }, (dir) => planTidy(feature, dir, taken))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [feature, base, fake] = process.argv.slice(2)
  try { console.log(tidy(feature, { base, fake: fake === 'fake' })) } catch (e) { console.error(e.refused ? e.message : e); process.exit(e.refused ? 2 : 1) }
}
