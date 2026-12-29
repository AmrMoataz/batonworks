// The orchestrator: fixed rules, no AI. It reads what happened so far and says what happens next.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { architectMay, coderMay } from './stack.js'

const MAKER = 'openrouter/deepseek/deepseek-v4.1-flash-1214'
const JUDGE = 'openrouter/z-ai/glm-5.4'

// A new project begins with one special change: product/brief.md goes in, the first specs and three looks come out.
export const START = 'start'
// A tidy up solves the open points of one feature together. It is a change like any other, see tidy.js.
export const isTidy = (change) => change.startsWith('tidy-')
export const LOOKS = ['look-a', 'look-b', 'look-c']
// A look is a whole design system: its values in tokens.css, and one file per part in parts/. Every look has the same parts, at least these,
// so the owner can take the logo of one and the button of another.
export const PARTS = 'logo header heading button field card item badge note footer'.split(' ')

// may: the only files a role can change (anything else is undone). gives: the answers it can end with.
export const roles = {
  'spec-writer': { skill: 'write-spec', model: MAKER, gives: ['done'],
    may: (feature, change) => new RegExp(`^openspec/changes/${change}/(proposal\\.md$|tasks\\.md$|\\.openspec\\.yaml$|specs/${feature}/)`) },
  'spec-reviewer': { skill: 'review-spec', model: JUDGE, may: () => /^$/, gives: ['approved', 'rejected'] },
  coder: { skill: 'write-code', model: MAKER, makes: true, gives: ['done', 'needs-design', 'needs-spec', 'needs-architecture'], may: coderMay },
  'code-reviewer': { skill: 'review-code', model: JUDGE, may: () => /^$/, gives: ['approved', 'rejected', 'needs-spec'] },
  designer: { skill: 'design-screen', model: MAKER, makes: true, may: (feature) => new RegExp(`^design/${feature}/`), gives: ['done'] },
  'design-reviewer': { skill: 'review-design', model: JUDGE, may: () => /^$/, gives: ['approved', 'rejected'] },
  // How the product is built: which tools, where the code goes, and a first version that is empty but works.
  architect: { skill: 'design-architecture', model: JUDGE, may: architectMay, gives: ['done'] },
  'architecture-reviewer': { skill: 'review-architecture', model: MAKER, may: () => /^$/, gives: ['approved', 'rejected'] },
  merger: { may: () => /^openspec\//, gives: ['approved', 'rejected', 'needs-spec', 'unseen'] }, // a program, not an AI: see merger.js

  // Only for the start of a project. The look of a product is worth the better model, so here the two models swap.
  planner: { skill: 'plan-product', model: MAKER, gives: ['done'],
    may: () => /^(product\/plan\.md$|features\.json$|agreements\/[a-z0-9-]+\.json$|openspec\/changes\/v1-[a-z0-9-]+\/)/ },
  'plan-reviewer': { skill: 'review-plan', model: JUDGE, may: () => /^$/, gives: ['approved', 'rejected'] },
  'look-designer': { skill: 'design-looks', model: JUDGE, makes: true, gives: ['done'],
    may: () => (existsSync('design/parts') ? /^design\/(?!player\/)/ : /^design\/looks\//) }, // after the owner made a mix, it makes the parts fit together
  'look-reviewer': { skill: 'review-looks', model: MAKER, may: () => /^$/, gives: ['approved', 'rejected'] },
  owner: { makes: true, may: () => /^design\//, gives: ['picked', 'mixed', 'sent-back'] }, // a person, who picks a look or a mix: see start.js
}

export const MAX_ROUNDS = 3
export const MAX_STEPS = 20 // without a person

// A change is in openspec/changes/ while it is being built, and in openspec/changes/archive/ once it is merged.
export function changeDir(change) {
  if (change === START) return 'product'
  const open = `openspec/changes/${change}`
  if (existsSync(open)) return open
  const archive = 'openspec/changes/archive'
  const filed = existsSync(archive) && readdirSync(archive).find((d) => d.slice('2026-01-31-'.length) === change)
  if (!filed) throw new Error(`There is no change called "${change}".`)
  return `${archive}/${filed}`
}

// The feature a change belongs to is the folder its spec is in: specs/<feature>/...
export function featureOf(change) {
  if (change === START) return 'looks' // belongs to no feature yet; its designs are in design/looks/
  const found = readdirSync(`${changeDir(change)}/specs`)
  if (found.length !== 1 || !/^[a-z0-9-]+$/.test(found[0])) throw new Error(`"${change}" must change exactly one feature, not: ${found.join(', ')}`)
  return found[0]
}

export const historyFile = (change) => `${changeDir(change)}/history.jsonl`

export function readHistory(change) {
  const file = historyFile(change)
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
}

// Dollars, from "limits" in skills.json: the most one step may cost, and the most the whole change may cost. What is left out has no limit.
export function limitsOf(role, change, limits) {
  const [step, total] = [limits?.[role] ?? limits?.step, limits?.[change === START ? 'start' : 'change']].map((l) => l ?? Infinity)
  if (!(step > 0 && total > 0)) throw new Error('A limit in skills.json is a number of dollars, more than 0. Leave it out for no limit.')
  return { step, total }
}
export const spentOn = (history) => history.reduce((sum, h) => sum + (h.usd ?? 0), 0)

// Returns one of: { run: role }, { merge: true }, { stop: reason }. look: true means the owner should look.
export function next(history, total = Infinity) {
  const what = decide(history)
  if (!roles[what.run]?.model) return what // only a next AI step can be stopped: finished work always goes in, and the merger is a program
  const steps = history.length - personAt(history)
  if (steps >= MAX_STEPS) return { stop: `${steps} steps without a person, so they may be going around in circles. To go on, start the ${what.run} again`, look: true }
  if (spentOn(history) < total) return what
  return { stop: `it has cost $${spentOn(history).toFixed(2)}, and one change may cost $${total}. To go on, raise that limit in skills.json and start the ${what.run} again`, look: true }
}

// The last step a person started. Whoever steps in gives the agents a fresh start, so everything is counted from there.
const personAt = (history) => Math.max(0, history.findLastIndex((h) => h.by || h.byHand || h.role === 'owner'))

// Taking over and giving back are in the history, but they are not a step of the work. See person.js.
const isTurn = (h) => h.status === 'took-over' || h.status === 'gave-back'

// Who goes on with what a person made. A spec comes before its drawings, and drawings before the code. files: what they changed.
export function afterPerson(files, change, history) {
  const changed = (re) => files.some((f) => re.test(f))
  if (change === START) {
    if (history.some((h) => ['picked', 'mixed'].includes(h.status))) { if (files.length) return { run: existsSync('stack.json') ? 'architecture-reviewer' : 'architect' } }
    else if (changed(/^product\/(brief\.md$|sources\/)/)) return { run: 'planner' }
    else if (changed(/^(product\/plan\.md$|features\.json$|agreements\/|openspec\/)/)) return { run: 'plan-reviewer' }
    else if (changed(/^design\//)) return { run: 'look-reviewer' }
  }
  // A change that says it has no new rules (.openspec.yaml) has nothing for the spec reviewer.
  else if (changed(/^openspec\/changes\//) && (changed(/\/spec\.md$/) || !changed(/\/\.openspec\.yaml$/))) return { run: 'spec-reviewer' }
  else if (changed(/^design\//)) return { run: 'design-reviewer' }
  else if (changed(/^(?!points\/|openspec\/)/)) return { run: 'code-reviewer' }
  // Nothing was changed, so whoever had to go on before.
  const steps = history.filter((h) => !isTurn(h))
  const what = decide(steps)
  if (what.pick) return what
  return { run: what.run ?? (what.merge ? 'merger' : steps.at(-1)?.role ?? 'coder') }
}

// Nothing is merged that no reviewer has seen: somebody pushed after the last review, or started the merger too early. files: what came after the last step.
export function unseen(files, change, history) {
  const seen = files.filter((f) => !f.startsWith('points/'))
  const to = seen.length ? afterPerson(seen, change, history).run : decide(history).run ?? 'code-reviewer'
  if (to === 'merger') return
  return { status: 'unseen', next: to, summary: seen.length ? 'Somebody changed this after the last review, so it is reviewed again first.' : `This is not reviewed yet, so the ${to} goes first.`,
    details: seen.length ? `Not reviewed yet: ${seen.slice(0, 50).join(', ')}` : '' }
}

// What a person made is a decision, also when an agent would have done it in another way.
export function fromPerson(role, history) {
  const turns = history.filter((h) => h.status === 'gave-back' && h.files?.length)
  return turns.length ? `A person worked on this change too:
${turns.map((h) => `- ${h.by}: "${h.summary}" Changed: ${h.files.join(', ')}`).join('\n')}
What they made is a decision, so keep it and build on it. ${roles[role].gives.includes('approved')
    ? 'Would you have done it in another way? Then write that down as a small point ("must": false). Only reject what does not work or goes against a spec.'
    : 'Do you see a problem in it? Then say so in "details". Only change what does not work or goes against a spec, and then as little as possible.'}` : ''
}

// What an agent is told about the steps before it. A try that failed never hides why it was started.
export function before(role, all) {
  const history = all.filter((h) => !isTurn(h))
  const at = history.findLastIndex((h) => h.status !== 'failed')
  const why = history[at]
  const tries = history.slice(at + 1).filter((h) => h.role === role)
  return `${why ? `The step before you was the ${why.role}, who answered "${why.status}": ${why.summary}\n${why.details}` : 'You are the first step of this change.'}${tries.length ? `
You have already tried this ${tries.length === 1 ? 'once' : `${tries.length} times`}, and it was not finished: ${tries.at(-1).summary}\n${tries.at(-1).details}
What you made is saved in the files, so look there first and finish it. Do not start over.` : ''}`
}

function decide(history) {
  const last = history.at(-1)
  if (!last) return { run: 'coder' }
  if (last.status === 'took-over') return { stop: `${last.by} took this over` }
  if (last.status === 'gave-back') return last.next ? { run: last.next } : decide(history.filter((h) => !isTurn(h)))

  const pickALook = { stop: 'the owner picks a look', look: true, pick: true }
  if (last.role === 'owner' && last.status === 'failed') return pickALook // nothing was picked
  if (last.owner) return { stop: `only the owner can solve this. Give the key more money at openrouter.ai/keys, or a new one with "gh secret set OPENROUTER_API_KEY", and start the ${last.role} again`, look: true }
  if (last.status === 'failed') {
    const inARow = history.length - Math.max(personAt(history), history.findLastIndex((h) => h.role !== last.role || h.status !== 'failed') + 1)
    return inARow < MAX_ROUNDS ? { run: last.role } : { stop: `${last.role} failed ${inARow} times in a row`, look: true }
  }

  if (last.status === 'conflict') return { run: 'coder' } // somebody else changed the same lines, see bring-in.js

  const rejections = (role, from = 0) => history.slice(Math.max(from, personAt(history))).filter((h) => h.role === role && h.status === 'rejected').length
  const since = (status) => history.findLastIndex((h) => h.status === status) + 1
  switch (`${last.role} ${last.status}`) {
    case 'merger needs-spec':
    case 'coder needs-spec':
    case 'code-reviewer needs-spec': return { run: 'spec-writer' }
    case 'spec-writer done': return { run: 'spec-reviewer' }
    case 'spec-reviewer approved': return { run: 'coder' }
    case 'spec-reviewer rejected':
      return rejections('spec-reviewer', since('needs-spec')) < MAX_ROUNDS ? { run: 'spec-writer' } : { run: 'coder', look: true }
    case 'coder needs-design': return { run: 'designer' }
    case 'coder needs-architecture': return { run: 'architect' }
    case 'architect done': return { run: 'architecture-reviewer' }
    case 'architecture-reviewer rejected':
      if (rejections('architecture-reviewer', Math.max(since('needs-architecture'), since('picked'), since('mixed'))) < MAX_ROUNDS) return { run: 'architect' }
    // falls through: a program has checked that it installs, builds and starts, so after three rounds the work goes on
    case 'architecture-reviewer approved': {
      const goOn = history.some((h) => ['picked', 'mixed'].includes(h.status)) ? { merge: true } : { run: 'coder' }
      return last.status === 'rejected' ? { ...goOn, look: true } : goOn
    }
    case 'coder done': return { run: 'code-reviewer' }
    case 'designer done': return { run: 'design-reviewer' }
    case 'design-reviewer approved': return { run: 'coder' }
    case 'design-reviewer rejected':
      return rejections('design-reviewer', since('needs-design')) < MAX_ROUNDS ? { run: 'designer' } : { run: 'coder', look: true }
    case 'code-reviewer approved': return { run: 'merger' }
    case 'code-reviewer rejected':
      return rejections('code-reviewer') < MAX_ROUNDS ? { run: 'coder' } : { run: 'merger', look: true }
    case 'merger approved': return { merge: true }
    case 'merger unseen': return { run: last.next }
    case 'merger rejected': // the tests fail, so this never goes ahead by itself
      return rejections('merger') < MAX_ROUNDS ? { run: 'coder' } : { stop: 'the tests still fail after 3 tries', look: true }

    case 'planner done': return { run: 'plan-reviewer' }
    case 'plan-reviewer approved': return { run: 'look-designer' }
    case 'plan-reviewer rejected':
      return rejections('plan-reviewer') < MAX_ROUNDS ? { run: 'planner' } : { run: 'look-designer', look: true }
    case 'look-designer done': return { run: 'look-reviewer' }
    case 'look-reviewer rejected':
      if (rejections('look-reviewer', Math.max(since('sent-back'), since('mixed'))) < MAX_ROUNDS) return { run: 'look-designer' }
    // falls through: after three rounds the owner decides, or the work goes on when the owner already has
    case 'look-reviewer approved':
      if (!since('mixed')) return pickALook
      return last.status === 'rejected' ? { run: 'architect', look: true } : { run: 'architect' }
    case 'owner sent-back':
    case 'owner mixed': return { run: 'look-designer' }
    case 'owner picked': return { run: 'architect' }
  }
  return { stop: `no rule for "${last.role} ${last.status}"`, look: true }
}

// Is this run on GitHub about this branch? Fake agents only work on test/ branches, so a fake and a real change with the same name are never mixed up.
export const isRunOf = (title, branch) => title.endsWith(` on ${branch.split('/')[1]}`) && title.startsWith('FAKE ') === branch.startsWith('test/')
