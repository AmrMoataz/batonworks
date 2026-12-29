// Opens a change on GitHub and starts its first agent: a branch, a pull request and the run. follow.js and tidy.js use it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { author } from './who.js'

export const sh = (cmd, args, input = '') => execFileSync(cmd, args, { encoding: 'utf8', input, stdio: 'pipe', maxBuffer: 1e8 }).trim()

// plan(dir) gets a folder with the newest version of the base branch, and says what the change is:
//   { change, feature, files: { name: text }, role, title, body }. When it throws, nothing has happened yet.
export function startChange({ base = 'staging', rules = base, fake = false }, plan) {
  return inCopy(base, (dir, git) => {
    const { change, feature, files, role, title, body } = plan(dir)
    const branch = `${fake ? 'test' : 'feature'}/${change}`
    const home = `openspec/changes/${change}`
    // The .gitkeep says which feature it is for.
    for (const [name, text] of Object.entries({ ...files, [`specs/${feature}/.gitkeep`]: '' })) {
      const file = join(dir, home, name)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, text)
    }
    git('add', '--', home)
    git('commit', '-q', '-m', `${change}: ${title}`)
    git('push', '-q', 'origin', `HEAD:refs/heads/${branch}`)
    let pr
    try {
      pr = sh('gh', ['pr', 'create', '--base', base, '--head', branch, '--body-file', '-', '--title', `${fake ? 'FAKE ' : ''}${feature}: ${title}`], body(home))
    } catch (e) {
      git('push', '-q', 'origin', '--delete', branch)
      throw e
    }
    sh('gh', ['workflow', 'run', 'agent.yml', '--ref', rules, '-f', `change=${change}`, '-f', `role=${role}`, '-f', `branch=${branch}`, '-f', `fake=${fake}`])
    return pr
  })
}

// The newest version of a branch in a folder of its own, so it never disturbs the work somebody has open.
export function inCopy(branch, work) {
  const by = author()
  const temp = mkdtempSync(join(tmpdir(), 'change-'))
  const dir = join(temp, 'tree')
  sh('git', ['fetch', '-q', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`])
  sh('git', ['worktree', 'add', '-q', '--detach', dir, `origin/${branch}`])
  try { return work(dir, (...args) => sh('git', ['-C', dir, ...by, '-c', 'core.hooksPath=/dev/null', ...args])) } finally {
    sh('git', ['worktree', 'remove', '--force', dir])
    rmSync(temp, { recursive: true, force: true })
  }
}
