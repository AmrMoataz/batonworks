import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { leaksIn, missingKeys, readKeys, secretsOf, withoutKeys } from './keys.js'
import { runTests } from './merger.js'
import { architectMay, build, coderMay, install, serve, stackProblem } from './stack.js'

const { NODE_TEST_CONTEXT, ...env } = process.env
const good = { test: 'node print.js <feature>', start: 'node serve.js <port>', page: '/<feature>/', code: { '*': ['src/<feature>/'], shop: ['pages/index.astro'] }, shared: ['package.json'] }
// A project of its own. stack is its stack.json, or nothing for the smallest project.
function project(stack, files = {}) {
  process.chdir(mkdtempSync(join(tmpdir(), 'stack-')))
  for (const [f, text] of Object.entries({ ...files, ...(stack && { 'stack.json': typeof stack === 'string' ? stack : JSON.stringify(stack) }) })) {
    mkdirSync(dirname(f), { recursive: true })
    writeFileSync(f, text)
  }
}

test('without stack.json a coder works in app/<feature>/, and nothing is installed or built', () => {
  project()
  assert.equal(stackProblem(), undefined)
  assert.ok(coderMay('shop', 'new').test('app/shop/index.html') && !coderMay('shop', 'new').test('app/blog/index.html'))
  assert.ok(install(env).ok && build(env).ok)
})

test('with stack.json a coder may change what the architect gave the feature, and nothing of the process, the specs or the design', () => {
  project(good)
  assert.equal(stackProblem(), undefined)
  const shop = coderMay('shop', 'new'), blog = coderMay('blog', 'new')
  for (const f of ['src/shop/cart.ts', 'pages/index.astro', 'package.json', 'openspec/changes/new/tasks.md']) assert.ok(shop.test(f), f)
  for (const f of ['src/blog/a.ts', 'src/shop-2/a.ts', 'package.json.bak', 'pages/indexXastro', 'stack.json', 'design/shop/a.html', 'app/shop/a.js']) assert.ok(!shop.test(f), f)
  assert.ok(!blog.test('pages/index.astro'))
  for (const f of ['src/shop/cart.ts', 'stack.json', 'product/architecture.md', '.gitignore', '.env.example']) assert.ok(architectMay().test(f), f)
  for (const f of ['.github/workflows/agent.yml', '.agents/skills/a/SKILL.md', 'openspec/specs/a.md', 'design/tokens.css', 'product/brief.md', 'features.json', 'skills.json', '.env']) assert.ok(!architectMay().test(f), f)
  assert.ok(architectMay().test('tools/build.js')) // tools/ belongs to the product
})

test('a stack.json that can not work, or gives away the process, is refused', () => {
  const refuses = (change, why) => { project(typeof change === 'string' ? change : { ...good, ...change }); assert.match(stackProblem(), why) }
  refuses('{', /not valid/)
  refuses({ test: 'npm test' }, /<feature>/)
  refuses({ start: 'npm start' }, /<port>/)
  refuses({ code: { '*': ['src/'] } }, /<feature>/)
  for (const path of ['openspec/x/', '../other/', '/etc/', '.github/workflows/', 'skills.json']) refuses({ shared: [path] }, /can't be code/)
})

test('any test program works: its names are read, and what it skips does not count', () => {
  const says = (output, status = 0) => { project(good, { 'src/shop/cart.spec.ts': '', 'print.js': `console.log(${JSON.stringify(output)}); process.exitCode = ${status}` }); return runTests('shop', env) }
  assert.deepEqual(says(' ✓ src/shop/cart.spec.ts > SHO-1.1 Adds a shirt 2ms\n ↓ src/shop/cart.spec.ts > SHO-1.2 Pays').codes, ['SHO-1.1']) // Vitest
  assert.deepEqual(says('  Passed SHO-1.1 Adds a shirt [2 ms]\n  Skipped SHO-1.2 Pays').codes, ['SHO-1.1']) // .NET
  assert.deepEqual(says('test_cart.py::test[SHO-1.1] PASSED\ntest_cart.py::test[SHO-1.2] SKIPPED').codes, ['SHO-1.1']) // Python
  assert.equal(says('SHO-1.1 went wrong', 1).ok, false)
  project(good)
  assert.equal(runTests('shop', env).none, true)
})

test('an install that fails is the reason the tests fail', () => {
  project({ ...good, install: 'node -e "console.log(\'no such package\'); process.exit(1)"' }, { 'src/shop/a.test.js': '' })
  assert.match(runTests('shop', env).output, /could not be installed[\s\S]*no such package/)
})

test('the product is started, and one that does not start says why', async () => {
  project(good, { 'serve.js': "require('http').createServer((q, r) => r.end('hello')).listen(process.argv[2], 'localhost')" })
  const site = await serve(env, 8931)
  assert.equal(await (await fetch(site.url)).text(), 'hello')
  site.stop()
  project(good, { 'serve.js': "console.log('port is broken')" })
  assert.match((await serve(env, 8932)).problem, /did not answer[\s\S]*port is broken/)
})

test('a key is found in a file, taken out of a report, and asked for when it is missing', () => {
  project(undefined, { '.env.example': '# Where to find it\nPAY_KEY=\nMAIL_KEY=\n', 'a.js': "const k = 'test_1234567890'", 'b.js': 'process.env.PAY_KEY; true' })
  const keys = readKeys('PAY_KEY=test_1234567890\nDEBUG=true\n')
  const secrets = secretsOf(undefined, ...Object.values(keys))
  assert.deepEqual(secrets, ['test_1234567890'])
  assert.deepEqual(leaksIn(['a.js', 'b.js', 'gone.js'], secrets), ['a.js'])
  assert.equal(withoutKeys('I used test_1234567890.', secrets), 'I used (a key).')
  assert.deepEqual(missingKeys(keys), ['MAIL_KEY'])
})

test('when two people change the same code the coder puts it together, and other files stop the work', () => {
  const bringIn = (file) => {
    project(good, { [file]: 'one\n', 'openspec/changes/new/specs/shop/spec.md': '' })
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8' })
    const commit = (text) => { writeFileSync(file, text); git('add', '-A'); git('commit', '-qm', text) }
    git('init', '-q', '-b', 'mine'); commit('one\n'); git('switch', '-qc', 'theirs'); commit('theirs\n'); git('update-ref', 'refs/remotes/origin/staging', 'HEAD')
    git('switch', '-q', 'mine'); commit('mine\n')
    writeFileSync('env.txt', '')
    assert.throws(() => git('merge', '--no-edit', 'origin/staging'))
    const r = spawnSync('node', [fileURLToPath(new URL('./bring-in.js', import.meta.url))], { encoding: 'utf8', env: { ...env, CHANGE: 'new', GITHUB_ENV: 'env.txt' } })
    return { status: r.status, told: readFileSync('env.txt', 'utf8'), text: readFileSync(file, 'utf8'), clean: git('status', '--porcelain', '--', file) === '', merged: git('rev-list', '--count', '--merges', 'HEAD').trim() }
  }
  const code = bringIn('package.json')
  assert.deepEqual([code.status, code.told, code.clean, code.merged], [0, 'CONFLICTS=package.json\n', true, '1'])
  assert.match(code.text, /mine[\s\S]*theirs/)
  assert.equal(bringIn('features.json').status, 1)
})
