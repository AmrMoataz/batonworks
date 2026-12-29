// What the dashboard can change: the values of a design system, and which look becomes the real one. Every change is a commit in the project.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { git, listBranches } from './project.mjs'
import { mixText, parseMix, valuesOf } from '../../tools/system.js'
import { who } from '../../tools/who.js'
import { changeCss, fontFolder, fontPath, fontsOf, isFont, isSystem } from './system.mjs'

// Something the person at the screen can do something about.
export class Problem extends Error { constructor(status, message) { super(message); this.status = status } }

const text = async (...args) => (await git(...args)).toString('utf8').trim()
const run = (cmd, args, cwd, timeout = 90_000) => new Promise((resolve, reject) => execFile(cmd, args, { cwd, timeout }, (error, out, err) => (error ? reject(Object.assign(new Error(err || error.message), { code: error.code })) : resolve(out.trim()))))

// A free font, as the lines for the CSS and its files. The project's own tool gets it, so it is the same one the designer agent uses.
const fonts = new Map()
export function getFont(name) {
  if (!isFont(name)) throw new Problem(400, 'This is not the name of a font.')
  if (!fonts.has(name)) fonts.set(name, fetchFont(name).catch((e) => { fonts.delete(name); throw e }))
  return fonts.get(name)
}
async function fetchFont(name) {
  const dir = await mkdtemp(join(tmpdir(), 'dashboard-font-'))
  try {
    const faces = await run(process.execPath, [fileURLToPath(new URL('../../tools/font.js', import.meta.url)), name, dir])
      .catch(() => { throw new Problem(404, `The font "${name}" could not be fetched. Pick another one, or try again.`) })
    return { faces, files: Object.fromEntries(await Promise.all((await readdir(dir)).map(async (f) => [f, await readFile(join(dir, f))]))) }
  } finally { await rm(dir, { recursive: true, force: true }) }
}

// Work in progress has its own branch, feature/..., and there a change is just the next commit. Anything else is shared by
// everybody, so there the change gets its own branch and a pull request.
export async function save(repo, { branch, commit, file, values, why = '' } = {}, person = who) {
  if (typeof file !== 'string' || !isSystem(file) || !values || typeof values !== 'object' || !Object.keys(values).length || typeof why !== 'string') throw new Problem(400, 'There is nothing to save.')
  const now = (await listBranches(repo, true)).branches.find((b) => b.name === branch)
  if (!now) throw new Problem(404, `The branch "${branch}" is gone. It may be merged.`)
  const { name, email } = signedIn(person)
  if (now.commit !== commit) throw new Problem(409, 'Somebody else changed this branch a moment ago. You now see their version with your changes on top. Look again, then save.')

  const old = (await git(repo, ['cat-file', 'blob', `${commit}:${file}`]).catch(() => { throw new Problem(404, 'This design system is not on this branch.') })).toString('utf8')
  const before = Object.fromEntries(valuesOf(old).map((v) => [v.name, v]))
  const wanted = [...new Set(Object.entries(values).filter(([name, value]) => before[name]?.kind === 'font' && !fontsOf(old).includes(value)).map(([, value]) => value))]
  const added = await Promise.all(wanted.map(getFont))
  let next
  try { next = changeCss(old, values, added.map((f) => f.faces.replaceAll('url(fonts/', `url(${fontPath(file)}/`)).join('\n')) } catch (e) { throw new Problem(400, e.message) }
  if (next.css === old) throw new Problem(400, 'Nothing is different from what is already there.')

  // The new commit is made next to the working folder, so nothing anybody has open there changes.
  const dir = await mkdtemp(join(tmpdir(), 'dashboard-save-'))
  try {
    const index = { GIT_INDEX_FILE: join(dir, 'index') }
    const put = async (path, content) => git(repo, ['update-index', '--add', '--cacheinfo', `100644,${(await git(repo, ['hash-object', '-w', '--stdin'], content)).toString().trim()},${path}`], undefined, index)
    await git(repo, ['read-tree', commit], undefined, index)
    await put(file, next.css)
    for (const f of added) for (const [name, content] of Object.entries(f.files)) await put(`${fontFolder(file)}/${name}`, content)
    // A font nobody uses any more goes away, with its licence.
    const others = await text(repo, ['grep', '-h', '-o', '-E', 'url\\([^)]*\\)', commit, '--', 'design/*.css', `:!${file}`]).catch(() => '')
    const gone = next.unused.filter((u) => !others.includes(`/${posix.basename(u)}`))
    for (const path of new Set(gone.flatMap((u) => [u, `${u.split('-latin-')[0]}-LICENSE.txt`]))) await git(repo, ['update-index', '--force-remove', posix.join(dirname(file), path)], undefined, index)
    const tree = (await git(repo, ['write-tree'], undefined, index)).toString().trim()

    const look = file.match(/looks\/look-([a-z])/)?.[1]
    const system = look ? `Look ${look.toUpperCase()}` : 'Design system'
    const names = Object.keys(values).map((n) => { const v = before[n], name = v.title.toLowerCase(); return { font: `font of ${name}`, size: `size of ${name}` }[v.kind] ?? name })
    const title = `${system}: ${names.length > 3 ? `${names.length} values` : names.join(' and ')} changed`
    const list = Object.keys(values).map((n) => `--${n}: ${before[n].value} -> ${valuesOf(next.css).find((v) => v.name === n).value}`).join('\n')
    const reason = why.replace(/\s+/g, ' ').trim().slice(0, 500)
    const message = [title, reason && `Why: ${reason}`, list, 'Changed on the dashboard.'].filter(Boolean).join('\n\n')
    const made = (await git(repo, ['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit-tree', tree, '-p', commit, '-F', '-'], message)).toString().trim()

    const target = branch.startsWith('feature/') ? branch : `feature/design-system-${new Date().toISOString().slice(0, 16).replace(/\D/g, '')}`
    await git(repo, ['push', '--quiet', 'origin', `${made}:refs/heads/${target}`]).catch(() => { throw new Problem(409, 'GitHub did not accept the change. Somebody may have changed this branch at the same moment. Try again.') })
    if (target === branch) return { branch, commit: made }
    const link = await run('gh', ['pr', 'create', '--base', branch, '--head', target, '--title', title, '--body', `${reason || 'A change to the design system.'}\n\n\`\`\`\n${list}\n\`\`\`\n\nEvery screen and page that uses \`${file}\` changes with it. See them before and after on the dashboard.`], repo).catch(() => '')
    return { branch: target, commit: made, link }
  } finally { await rm(dir, { recursive: true, force: true }) }
}

// The GitHub account of the person at this computer. Every change here is saved with that name.
const signedIn = (person) => { try { return person() } catch (e) { throw new Problem(401, e.message) } }

// The owner picks a look, or a mix such as "look-a logo=look-c". The process does the rest itself.
export async function pick(repo, { branch, mix } = {}) {
  if (typeof mix !== 'string' || !/^look-[a-c]( [\w-]+=look-[a-c])*$/.test(mix) || !/^feature\/[\w-]+$/.test(branch ?? '')) throw new Problem(400, 'There is no such look to choose.')
  const picked = parseMix(mix)
  const from = mixText(picked).split(' ').slice(1).join(' ')
  try {
    const base = await run('gh', ['pr', 'view', branch, '--json', 'baseRefName,state', '--jq', 'select(.state == "OPEN") | .baseRefName'], repo)
    if (!base) throw new Error('no open pull request')
    await run('gh', ['workflow', 'run', 'agent.yml', '--ref', base, '-f', `change=${branch.slice('feature/'.length)}`, '-f', 'role=owner', '-f', `pick=${picked.base}`, ...(from ? ['-f', `mix=${from}`] : [])], repo)
    return { into: base }
  } catch (e) {
    console.error(e)
    throw new Problem(502, 'GitHub could not start this. Check that you are signed in with "gh auth login" on this computer and that the pull request of this branch is open.')
  }
}

// The agents solve every open point of one feature together. FAKE=true starts fake agents, which cost nothing, to test the button.
export async function tidy(repo, { branch, feature } = {}, start = run) {
  if (!/^[a-z0-9-]+$/.test(feature ?? '') || !/^(?!(?:feature|test)\/)\w[\w/-]*$/.test(branch ?? '')) throw new Problem(400, 'There is nothing to tidy up here.')
  return { link: (await tool(repo, start, 'tidy.js', [feature, branch, ...(process.env.FAKE === 'true' ? ['fake'] : [])])).split('\n').at(-1) }
}

// A person takes a change over from the agents, or gives it back. A branch that starts with test/ only ever gets fake agents.
export async function turn(repo, { branch, what, said = '' } = {}, start = run) {
  if (!['take-over', 'give-back'].includes(what) || !/^(feature|test)\/[a-z0-9-]+$/.test(branch ?? '') || typeof said !== 'string') throw new Problem(400, 'This is not a change somebody can take over.')
  return { says: await tool(repo, start, 'person.js', [what, branch, said.slice(0, 500)]) }
}

// One of the project's own tools. It says itself why it did not do something.
async function tool(repo, start, name, args) {
  try { return await start(process.execPath, [fileURLToPath(new URL(`../../tools/${name}`, import.meta.url)), ...args], repo, 240_000) } catch (e) {
    if (e.code === 2) throw new Problem(409, e.message.trim())
    console.error(e)
    throw new Problem(502, 'GitHub could not do this. Check that you are signed in with "gh auth login" on this computer.')
  }
}
