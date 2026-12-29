// The open points of every feature: what a reviewer found, and what somebody asked for. Every agent that works there gets them, until a reviewer closes them.
// One small file for each point, so two people never write in the same one. The runner writes them. An agent can't.
// By hand: baton points                       what is open
//          baton points close <id> "<why>"    when you decide that it does not matter
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { START, featureOf, isTidy, roles } from './rules.js'

export const PRODUCT = 'product' // for what belongs to no single feature: the plan, the design system, how it is built
// A question also stays open until it is answered well. Who checks that:
const CHECKS = { 'needs-spec': 'spec-reviewer', 'needs-design': 'design-reviewer', 'needs-architecture': 'architecture-reviewer', 'sent-back': 'look-reviewer' }

// A point about a drawing in design/ is only solved when the drawing itself is right. A built page that is right does not solve it,
// because then the dashboard shows something else than the product. So only who judges designs can close it.
const DRAWINGS = ['design-reviewer', 'look-reviewer']
export const aboutDrawing = (point) => DRAWINGS.includes(point.checks)
const mayClose = (role, point) => isReviewer(role) && (!aboutDrawing(point) || DRAWINGS.includes(role))

const homeOf = (change) => (change === START ? PRODUCT : featureOf(change))
const names = () => [...Object.keys(existsSync('features.json') ? JSON.parse(readFileSync('features.json', 'utf8')) : {}), PRODUCT]
export const isReviewer = (role) => Boolean(roles[role].model) && roles[role].gives.includes('approved')

export const readPoints = (root = '.') => (existsSync(`${root}/points`) ? readdirSync(`${root}/points`, { recursive: true }) : []).map((f) => `points/${f.replaceAll('\\', '/')}`)
  .filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  .map((file) => ({ ...JSON.parse(readFileSync(`${root}/${file}`, 'utf8')), for: file.split('/')[1], file }))

// What one role sees: the points of its feature, and everything this change itself brought up.
export const openFor = (role, change) => readPoints().filter((p) => !p.closed &&
  (p.for === homeOf(change) || p.change === change || (p.for === PRODUCT && /^architect/.test(role))))

const mustClose = (role, change) => openFor(role, change).filter((p) => p.must && p.change === change && p.checks === role)

// Reads the answer of a step. Gives it back with only good points in it, or as failed when a reviewer skipped something that had to be solved.
export function settle(answer, role, change) {
  const { status, summary, details } = answer
  if (['failed', 'conflict'].includes(status)) return { ...answer, points: [], closed: [] }
  const reviews = isReviewer(role)
  const mine = openFor(role, change).filter((p) => mayClose(role, p)).map((p) => p.id)
  const closed = Array.isArray(answer.closed) ? [...new Set(answer.closed)].filter((id) => mine.includes(id)) : []
  const left = mustClose(role, change).filter((p) => !closed.includes(p.id))
  if (status === 'approved' && left.length) return { status: 'failed', summary: 'It approved, but did not say if everything that had to be solved is solved.', points: [], closed: [],
    details: `Check these again: ${left.map((p) => p.id).join(', ')}. Is it solved? Then put it in "closed". Is it not? Then answer "rejected".` }

  const points = (reviews && Array.isArray(answer.points) ? answer.points : []).filter((p) => typeof p?.text === 'string' && p.text.trim()).slice(0, 30)
    .map((p) => {
      const drawing = p.drawing === true && !DRAWINGS.includes(role) // the coder can't change a drawing, so it never stops the code
      return { text: p.text.trim().slice(0, 2000), must: status !== 'approved' && p.must !== false && !drawing, for: names().includes(p.for) ? p.for : homeOf(change), checks: drawing ? 'design-reviewer' : role }
    })
  const whole = { text: `${summary ?? ''}\n\n${typeof details === 'string' ? details : JSON.stringify(details ?? '')}`.trim().slice(0, 4000), must: true, for: homeOf(change) }
  if (CHECKS[status]) points.unshift({ ...whole, checks: CHECKS[status] })
  // Rejected without saying what has to be solved: then all of it.
  else if (status === 'rejected' && reviews && !left.length && !points.some((p) => p.must)) points.unshift({ ...whole, checks: role })
  return { ...answer, points, closed }
}

const write = (file, { for: _, file: __, ...point }) => writeFileSync(file, `${JSON.stringify(point, null, 2)}\n`)

// Gives the new points back, with their id.
export function savePoints({ points, closed }, { role, change, step, at }) {
  for (const p of readPoints()) if (closed.includes(p.id)) write(p.file, { ...p, closed: { by: role, change, step, at } })
  return points.map((p, i) => {
    const id = `${change}-${step}-${i + 1}`
    mkdirSync(`points/${p.for}`, { recursive: true })
    write(`points/${p.for}/${id}.json`, { id, text: p.text, must: p.must, from: role, checks: p.checks, change, step, at })
    return { ...p, id }
  })
}

// What an agent is told about them.
export function pointsText(role, change) {
  const open = openFor(role, change)
  const mine = mustClose(role, change).map((p) => p.id)
  const list = open.map((p) => `- ${p.id} (${p.must ? 'must be solved' : 'small'}, for ${p.for}, from the ${p.from}${aboutDrawing(p) ? ', about a drawing' : ''}): ${p.text.replace(/\n+/g, '\n  ')}`).join('\n')
  const tidy = isTidy(change) && open.length
  const drawn = open.some(aboutDrawing)
  if (!isReviewer(role)) return open.length ? `Open points. A reviewer found them, or somebody asked for it:
${list}
${tidy ? 'This change is a tidy up: it is there to solve all of these together, and nothing else. Solve each one that is about files you can change, also the small ones.'
    : 'Solve each one that is about files you can change: first what must be solved, then the small ones that fit what you are doing now.'} Say in "details" what you did, for each id, and why when you left one. Only a reviewer can close a point.${
  drawn && role === 'coder' ? '\nYou can\'t change a drawing. Where a point says that a drawing is wrong, build the page the way the point says it should be.' : ''}` : ''
  return `${open.length ? `Open points. Check each one yourself in the files, and put the id of every one that is solved in "closed":
${list}
What is not solved stays on this list by itself, so do not write it down again.${drawn ? (DRAWINGS.includes(role) ? ' One about a drawing is solved when the drawing itself is right, not when the built page is.'
    : ' You can\'t close one about a drawing, also when the built page is right: the design reviewer does that when the drawing is right. A page that follows such a point and not the drawing is no mistake.') : ''}${tidy ? `
This change is a tidy up: it is there to solve these together. Reject it when one that is about what you review could be solved here and is not. One that is no longer true counts as solved.
Write down something new only when it has to be solved, or when somebody who uses the product would notice it. Otherwise tidying up never ends.` : ''}${mine.length ? ` You can only approve when these are all solved: ${mine.join(', ')}.` : ''}` : 'There are no open points yet.'}
Write ${tidy ? 'what you find' : 'everything you find'} in "points", each with what is wrong, where, and what would make it right. Code and file names go between backticks:
- "must": true for a reason to reject. false for something small that stops nothing.${tidy ? '' : ' Write the small ones down too when you approve, because the next person only sees this list.'}
- "for": whose work it is: ${names().join(', ')}. Leave it out when it is about what you are reviewing. A point for another feature waits there until somebody works on it. Is it for two features? Then write it twice.${DRAWINGS.includes(role) ? '\n- "drawing": leave it out. All your points are about drawings.' : `
- "drawing": true when it is a drawing in design/ that has to change, for example because the built page is right and the drawing is not. It stops nothing here. The designer solves it later.`}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [what, id, why] = process.argv.slice(2)
  const open = readPoints().filter((p) => !p.closed)
  if (!what) console.log(open.map((p) => `${p.for} · ${p.id} · ${p.must ? 'must be solved' : 'small'} · from the ${p.from}\n${p.text}\n`).join('\n') || 'Nothing is open.')
  else {
    const point = open.find((p) => p.id === id)
    if (what !== 'close' || !point || !why?.trim()) { console.error('Usage: baton points close <id of an open point> "<why>"'); process.exit(1) }
    write(point.file, { ...point, closed: { by: 'owner', why: why.trim(), at: new Date().toISOString() } })
    console.log(`Closed. Commit ${point.file} to share it.`)
  }
}
