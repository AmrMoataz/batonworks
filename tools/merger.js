// The merger: a program, not an AI. The latest of the branch we merge into is already brought in.
// It runs every feature's tests together, and works out which other owners must be told.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { codesIn } from './codes.js'
import { changeDir, featureOf } from './rules.js'
import { build, codePaths, hasTests, install, stack, testFeature } from './stack.js'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })

export function runTests(feature, env, cwd = '.') {
  if (!hasTests(feature, cwd)) return { ok: false, none: true, codes: [], output: `There are no tests in ${codePaths(feature, stack(cwd)).join(' or ')}.` }
  const ready = install(env, { cwd })
  if (!ready.ok) return { ok: false, codes: [], output: `It could not be installed.\n${ready.output.slice(-3000)}` }
  const t = testFeature(feature, env, cwd)
  // The codes in the names of the tests that ran, so a test that was skipped does not count. Every test program has its own sign for that.
  const codes = codesIn(t.output.split('\n').filter((l) => !/# (?:SKIP|TODO)|\bSKIPPED\b|^\s*(?:[↓○-]|Skipped) /.test(l)).join('\n'))
  const failures = t.output.indexOf('✖ failing tests:')
  return { ok: t.ok, codes, output: failures < 0 ? t.output.slice(-3000) : t.output.slice(failures, failures + 3000) }
}

export function mergeCheck(change, base, env) {
  const mine = featureOf(change)
  const features = JSON.parse(readFileSync('features.json', 'utf8'))
  const whole = [install(env), build(env)].find((r) => !r.ok)
  if (whole) return { status: 'rejected', summary: 'Together with the latest version, it can not be installed or built.', details: whole.output.slice(-3000) }
  const results = Object.fromEntries(Object.keys(features).map((f) => [f, runTests(f, env)]))

  // Someone who uses an agreement that this change touches is told. The change goes ahead, also when their tests now fail.
  const why = readFileSync(`${changeDir(change)}/proposal.md`, 'utf8').match(/## Why\s+([\s\S]*?)(?=\n## |$)/)?.[1].trim() ?? ''
  const tells = git('diff', '--name-only', `origin/${base}`, '--', 'agreements').split('\n').filter(Boolean).flatMap((file) => {
    const agreement = basename(file, '.json')
    return Object.keys(features).filter((f) => f !== mine && features[f].uses.includes(agreement)).map((f) => ({
      feature: f, from: mine, agreement, why, diff: git('diff', `origin/${base}`, '--', file).split('\n').slice(4).join('\n'),
      ok: results[f].ok, output: results[f].output }))
  })

  // Breaking another feature in any other way is a mistake, unless it was already broken before this change.
  let before
  const wasBroken = (f) => {
    if (!before) git('worktree', 'add', '-q', '--detach', before = join(mkdtempSync(join(tmpdir(), 'base-')), 'tree'), `origin/${base}`)
    return !runTests(f, env, before).ok
  }
  const blocking = Object.keys(features).filter((f) => !results[f].ok &&
    (f === mine || (!results[f].none && !tells.some((t) => t.feature === f) && !wasBroken(f))))

  const told = tells.map((t) => `the ${t.feature} owner is told that "${t.agreement}" changed, and ${t.ok ? 'their tests still pass' : 'their tests now fail'}`)
  return blocking.length
    ? { status: 'rejected', summary: `Together with the latest version, the tests of ${blocking.join(' and ')} fail.`, details: blocking.map((f) => results[f].output).join('\n\n') }
    : { status: 'approved', summary: `Works together with the latest version of everything.${told.length ? ` Also, ${told.join('; ')}.` : ''}`,
        details: Object.entries(results).map(([f, r]) => `${f}: ${r.none ? 'no tests yet' : r.ok ? 'tests pass' : 'tests fail'}`).join('\n'), tells }
}
