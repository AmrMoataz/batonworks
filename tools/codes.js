// Gives every rule and situation in the specs a code, so one search finds its spec, screen, test and changes.
// BRW-2 is a rule (a Requirement) of the feature with the code BRW, and BRW-2.4 is a situation (a Scenario) of that rule.
// baton codes           gives codes to everything that has none yet
// baton codes --check   says what is wrong with the codes in the specs, the screens and the tests
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runTests } from './merger.js'
import { changeDir } from './rules.js'

const files = (dir, end) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).map((f) => join(dir, f).replaceAll('\\', '/')).filter((f) => f.endsWith(end)).sort() : [])
const read = (f) => readFileSync(f, 'utf8')
const features = () => JSON.parse(read('features.json'))
export const codeOf = (feature) => features()[feature]?.code
export const codesIn = (text, prefix = '[A-Z]{3}') => [...new Set(text.match(new RegExp(`\\b${prefix}-\\d+(?:\\.\\d+)?(?![\\d.]*\\d)`, 'g')) ?? [])]

const RULE = /^### Requirement: (?:([A-Z]{3}-\d+) )?(.*?)\s*$/
const SITUATION = /^#### Scenario: (?:([A-Z]{3}-\d+\.\d+) )?(.*?)\s*$/

// Every rule and situation in a spec: { code, name, part, rule }. part is ADDED, MODIFIED, REMOVED, or empty in a merged spec.
export function readSpec(text) {
  const all = []
  let part = '', rule
  for (const line of text.split('\n')) {
    part = line.match(/^## (ADDED|MODIFIED|REMOVED|RENAMED) /)?.[1] ?? part
    const [r, s] = [line.match(RULE), line.match(SITUATION)]
    if (r) all.push(rule = { code: r[1], name: r[2], part })
    if (s) all.push({ code: s[1], name: s[2], part, rule })
  }
  return all
}

// Returns the spec with a code for everything in it.
// merged: the merged spec it changes. before: this spec as it was. Both are only used when the writer left out a code that existed.
// taken: every merged code of the feature. used: every code ever given, which only grows.
export function number(text, prefix, { merged = [], before = [], taken = new Set(), used = new Set() } = {}) {
  const next = (start) => {
    const numbers = [...used].filter((c) => c.startsWith(start) && /^\d+$/.test(c.slice(start.length))).map((c) => Number(c.slice(start.length)))
    return start + (Math.max(0, ...numbers) + 1)
  }
  const here = new Set() // a code that was copied together with its text is given only once
  const give = (wanted, name, inRule) => {
    const known = [...merged, ...before].filter((m) => m.name === name && m.rule?.code === inRule).map((m) => m.code)
    const start = inRule ? `${inRule}.` : `${prefix}-`
    // A new rule can't have the code of a merged one: somebody else was first.
    const code = [wanted, ...known].find((c) => c?.startsWith(start) && !here.has(c) && !(part === 'ADDED' && taken.has(c))) ?? next(start)
    here.add(code)
    used.add(code)
    return code
  }
  let part = '', rule
  return text.split('\n').map((line) => {
    part = line.match(/^## (ADDED|MODIFIED|REMOVED|RENAMED) /)?.[1] ?? part
    const [r, s] = [line.match(RULE), line.match(SITUATION)]
    if (r) return `### Requirement: ${rule = give(r[1], r[2])} ${r[2]}`
    if (s) return `#### Scenario: ${give(s[1], s[2], rule)} ${s[2]}`
    return line
  }).join('\n')
}

const specsIn = (dir) => files(dir, 'spec.md').flatMap((f) => readSpec(read(f)))
const specsOf = (feature) => specsIn(`openspec/specs/${feature}`)
// What a change says will be there, without what it removes.
export const specsOfChange = (change) => specsIn(`${changeDir(change)}/specs`).filter((s) => s.part !== 'REMOVED')

const git = (...args) => spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout ?? ''

// Codes are never used twice, so this looks at every branch, and also at what was removed long ago.
// ponytail: two spec writers of one feature in the same minute can still get the same number. The merger then sends the second one back.
function everUsed(prefix) {
  const used = new Set(files('openspec', '.md').flatMap((f) => codesIn(read(f), prefix)))
  const branches = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes').split('\n').filter(Boolean)
  if (branches.length) for (const c of codesIn(git('grep', '-h', '-E', `${prefix}-[0-9]+`, ...branches, '--', 'openspec'), prefix)) used.add(c)
  return used
}

// Gives codes to the specs in one change, or in the merged specs when there is no change. Returns the files it wrote.
export function numberSpecs(root) {
  return files(root, 'spec.md').filter((file) => {
    const [feature, ...rest] = file.slice(file.lastIndexOf('specs/') + 'specs/'.length).split('/')
    const prefix = codeOf(feature)
    if (!prefix) throw new Error(`"${feature}" needs a code of three capital letters in features.json, like "BRW".`)
    const target = `openspec/specs/${feature}/${rest.join('/')}`
    const text = read(file)
    const numbered = number(text, prefix, {
      merged: target !== file && existsSync(target) ? readSpec(read(target)) : [],
      before: readSpec(git('show', `HEAD:${file}`)),
      taken: new Set(specsOf(feature).map((m) => m.code)),
      used: everUsed(prefix),
    })
    if (numbered !== text) writeFileSync(file, numbered)
    return numbered !== text
  })
}

// The specs of a feature as they will be once this change is merged. OpenSpec does the merging, in a copy.
export function specsAfter(change, feature, openspec) {
  if (changeDir(change).includes('/archive/')) return specsOf(feature)
  const copy = mkdtempSync(join(tmpdir(), 'specs-'))
  try {
    cpSync('openspec', join(copy, 'openspec'), { recursive: true })
    const { ok, output } = openspec(['archive', change, '--yes'], copy)
    if (!ok || existsSync(join(copy, 'openspec/changes', change))) return { problem: output }
    return specsIn(join(copy, 'openspec/specs', feature))
  } finally { rmSync(copy, { recursive: true, force: true }) }
}

const some = (list) => list.slice(0, 12).join('\n') + (list.length > 12 ? `\n... and ${list.length - 12} more` : '')

// The checks. Each returns what is wrong, or nothing.
export function specProblem(specs, prefix) {
  const without = specs.filter((s) => !s.code || !s.code.startsWith(`${prefix}-`) || (s.rule && !s.code.startsWith(`${s.rule.code}.`)))
  if (without.length) return `These have no code of ${prefix}:\n${some(without.map((s) => s.name))}`
  const twice = specs.filter((s, i) => specs.findIndex((o) => o.code === s.code) !== i)
  if (twice.length) return `These codes are used twice: ${twice.map((s) => s.code).join(', ')}.`
}

export function testProblem(specs, tested, prefix) {
  const untested = specs.filter((s) => s.rule && !tested.includes(s.code))
  if (untested.length) return `These situations have no test. The name of a test starts with the code it proves:\n${some(untested.map((s) => `${s.code} ${s.name}`))}`
  const unknown = tested.filter((c) => c.startsWith(`${prefix}-`) && !specs.some((s) => s.code === c))
  if (unknown.length) return `These codes are in the name of a test, but not in the spec: ${unknown.join(', ')}.`
}

export const shownOn = (html) => codesIn(html.match(/<meta name="spec" content="([^"]*)"/)?.[1] ?? '')
export function screenProblem(specs, name, html) {
  const shown = shownOn(html)
  if (!shown.length) return `${name} does not say which situations it shows. Add <meta name="spec" content="..."> with their codes.`
  const unknown = shown.filter((c) => !specs.some((s) => s.code === c))
  if (unknown.length) return `${name} says it shows ${unknown.join(', ')}, which is not in the spec.`
}

export const screensOf = (feature) => files(`design/${feature}`, '.html')

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const open = existsSync('openspec/changes') ? readdirSync('openspec/changes').filter((c) => c !== 'archive') : []
  if (process.argv[2] !== '--check') {
    const written = [...numberSpecs('openspec/specs'), ...open.flatMap((c) => numberSpecs(`openspec/changes/${c}/specs`))]
    console.log(written.length ? `Gave codes in:\n${written.join('\n')}` : 'Everything has a code already.')
  } else {
    const all = features()
    const codes = Object.values(all).map((f) => f.code)
    const problems = codes.some((c, i) => !/^[A-Z]{3}$/.test(c ?? '') || codes.indexOf(c) !== i) ? ['Every feature in features.json needs its own code of three capital letters.'] : []
    for (const [feature, { code }] of Object.entries(all)) {
      const merged = specsOf(feature)
      const planned = open.filter((c) => existsSync(`openspec/changes/${c}/specs/${feature}`)).map(specsOfChange)
      const known = [...merged, ...planned.flat()]
      const tested = runTests(feature, process.env).codes
      problems.push(specProblem(merged, code), ...planned.map((p) => specProblem(p, code)), ...screensOf(feature).map((f) => screenProblem(known, f, read(f))),
        // What is only planned has no tests yet, but a test can already name it.
        merged.length ? testProblem(merged, tested.filter((c) => merged.some((s) => s.code === c) || !known.some((s) => s.code === c)), code) : undefined)
    }
    const found = problems.filter(Boolean)
    console.log(found.join('\n\n') || 'All codes fit together.')
    process.exitCode = found.length ? 1 : 0
  }
}
