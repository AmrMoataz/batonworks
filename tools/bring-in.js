// Runs when bringing in what others merged did not work by itself: two people changed the same lines.
// When that is code of this feature, the coder solves it, and this says which files. Anything else stops the work.
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { START, featureOf, roles } from './rules.js'

const { CHANGE, GITHUB_ENV } = process.env
const git = (...args) => execFileSync('git', ['-c', 'user.name=process', '-c', 'user.email=process@agents.invalid', ...args], { encoding: 'utf8' })

const all = git('diff', '--name-only', '--diff-filter=U', '-z').split('\0').filter(Boolean)
// Two reviewers closed the same open point. One of them is enough.
const points = all.filter((f) => f.startsWith('points/'))
if (points.length) { git('checkout', '--theirs', '--', ...points); git('add', '--', ...points) }
const files = all.filter((f) => !points.includes(f))
if (points.length && !files.length) { git('commit', '-q', '--no-edit'); process.exit() }
if (!files.length || CHANGE === START || !files.every((f) => roles.coder.may(featureOf(CHANGE), CHANGE).test(f))) {
  console.error(`This can't be put together by a program or by the coder: ${files.join(', ') || 'see above'}`)
  process.exit(1)
}
git('add', '-A')
git('commit', '-q', '-m', `${CHANGE}: bring in what others merged, still to be put together`)
appendFileSync(GITHUB_ENV, `CONFLICTS=${files.join(', ')}\n`)
console.log(`The coder has to put these together: ${files.join(', ')}`)
