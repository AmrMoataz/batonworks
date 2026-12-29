import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { save } from './save.mjs'
import { valuesOf } from '../../tools/system.js'
import { changeCss, missingParts, sheet } from './system.mjs'

const css = `/* The look. */
@font-face { font-family: "Old One"; font-weight: 400; src: url(fonts/old-one-latin-400-normal.woff2) format("woff2"); }
@font-face { font-family: "Kept"; font-weight: 400; src: url(fonts/kept-latin-400-normal.woff2) format("woff2"); }
:root {
  --accent: oklch(0.38 0.085 160); /* green */
  --accent-text: #ffffff;
  --accent-hover: color-mix(in oklab, var(--accent) 86%, black);
  --font-display: "Old One", Georgia, serif;
  --font-body: "Kept", sans-serif;
  --fs-body: 1.0625rem;
  --corner: 2px;
  --corner-paper: 3px 10px 4px 12px / 12px 4px 10px 3px;
}
.btn { color: var(--accent-text); }
`

test('finds the values a person can change, and leaves out those that follow by themselves', () => {
  assert.deepEqual(valuesOf(css).map((v) => `${v.name} ${v.kind}`), ['accent colour', 'accent-text colour', 'font-display font', 'font-body font', 'fs-body size', 'corner corner'])
})

test('changes only the value that was asked, and swaps a font with its files', () => {
  const next = changeCss(css, { accent: '#112233', corner: '8px', 'font-display': 'New One' }, '@font-face { font-family: "New One"; src: url(fonts/new-one-latin-400-normal.woff2); }')
  assert.deepEqual(next.unused, ['fonts/old-one-latin-400-normal.woff2'])
  assert.match(next.css, /--accent: #112233; \/\* green \*\/\n {2}--accent-text: #ffffff;/)
  assert.match(next.css, /--font-display: "New One", Georgia, serif;/)
  assert.ok(!next.css.includes('Old One') && next.css.includes('"Kept"') && next.css.includes('--corner: 8px;'))
})

test('refuses a value that is not one', () => {
  for (const values of [{ accent: 'red; } body { display: none' }, { accent: '#fff' }, { nothing: '#112233' }, { corner: '-4px' }, { 'font-body': 'A"; }' }, { accent: 5 }]) assert.throws(() => changeCss(css, values))
})

test('the page of a system shows what it has and says what it misses', () => {
  const html = sheet({ file: 'design/tokens.css', css, at: '/files/x', title: 'T', screens: ['<a class="brand" href="x">Shop</a><svg viewBox="0 0 1 1"></svg><svg viewBox="0 0 1 1"></svg>'], pictures: ['design/a/motion/logo.json', 'design/a/hat.svg'] })
  assert.match(html, /ds-logo"><canvas data-animation="\/files\/x\/design\/a\/motion\/logo.json"[^>]*><\/canvas><a class="brand">Shop<\/a>/)
  assert.equal(html.match(/<svg viewBox/g).length, 1)
  assert.match(html, /Not in this design system yet: header, heading, buttons/)
  assert.equal(missingParts('.btn-primary {} .btn-second {} .btn:hover {}').some((p) => p.name === 'Buttons'), false)
})

test('saves on work in progress, makes a branch for shared work, and refuses when somebody was first', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashboard-test-'))
  const [origin, repo] = [join(dir, 'origin.git'), join(dir, 'repo')]
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=T', '-c', 'user.email=t@t.invalid', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  try {
    execFileSync('git', ['init', '-q', '--bare', origin])
    execFileSync('git', ['init', '-q', '-b', 'staging', repo])
    git('config', 'user.name', 'Owner'); git('config', 'user.email', 'owner@t.invalid')
    mkdirSync(join(repo, 'design/fonts'), { recursive: true })
    writeFileSync(join(repo, 'design/tokens.css'), css)
    writeFileSync(join(repo, 'design/fonts/old-one-latin-400-normal.woff2'), 'x')
    writeFileSync(join(repo, 'design/fonts/old-one-LICENSE.txt'), 'x')
    writeFileSync(join(repo, 'design/fonts/kept-latin-400-normal.woff2'), 'x')
    git('add', '-A'); git('commit', '-qm', 'start'); git('remote', 'add', 'origin', origin); git('push', '-q', 'origin', 'staging', 'staging:feature/new')
    const start = git('rev-parse', 'HEAD')
    const person = () => ({ login: 'ann', name: 'Ann', email: '7+ann@users.noreply.github.com' }) // Git has another name here
    const ask = { branch: 'feature/new', commit: start, file: 'design/tokens.css', values: { accent: '#112233' }, why: 'Calmer' }

    const one = await save(repo, ask, person)
    assert.equal(one.branch, 'feature/new')
    assert.equal(git('ls-remote', 'origin', 'refs/heads/feature/new').split('\t')[0], one.commit)
    assert.equal(git('log', '-1', '--format=%an|%ae|%P|%s', one.commit), `Ann|7+ann@users.noreply.github.com|${start}|Design system: accent changed`)
    assert.match(git('log', '-1', '--format=%b', one.commit), /Calmer[\s\S]*--accent: oklch\(0\.38 0\.085 160\) -> #112233/)
    assert.equal(git('diff', '--stat', start, one.commit).split('\n').length, 2)
    assert.equal(git('status', '--porcelain'), '') // the working folder is untouched

    await assert.rejects(save(repo, ask, person), { status: 409 })
    await assert.rejects(save(repo, { ...ask, branch: 'gone' }, person), { status: 404 })
    await assert.rejects(save(repo, { ...ask, commit: one.commit }, person), { status: 400 }) // nothing new
    await assert.rejects(save(repo, { ...ask, file: 'package.json' }, person), { status: 400 })

    await assert.rejects(save(repo, { ...ask, commit: one.commit, values: { accent: '#445566' } }, () => { throw new Error('You are not signed in to GitHub') }), { status: 401 })

    const two = await save(repo, { ...ask, branch: 'staging', values: { 'font-display': 'Kept' } }, person)
    assert.match(two.branch, /^feature\/design-system-\d{12}$/)
    assert.equal(git('ls-remote', 'origin', 'refs/heads/staging').split('\t')[0], start)
    assert.deepEqual(git('ls-tree', '-r', '--name-only', two.commit).split('\n'), ['design/fonts/kept-latin-400-normal.woff2', 'design/tokens.css'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
