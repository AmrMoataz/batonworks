// Gets a free font into the project, so a page never loads anything from another website.
// baton font "Bricolage Grotesque" design/looks/fonts
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [name, dir = 'design/fonts'] = process.argv.slice(2)
const slug = (name ?? '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
if (!slug) { console.error('Usage: baton font "<font name>" <folder>'); process.exit(1) }

// Fontsource has the open-licence fonts of Google Fonts as npm packages: one file for all weights, or one file per weight.
for (const scope of ['@fontsource-variable', '@fontsource']) {
  const temp = mkdtempSync(join(tmpdir(), 'font-'))
  try {
    execFileSync('npm', ['pack', `${scope}/${slug}`, '--silent'], { cwd: temp, stdio: 'ignore', shell: process.platform === 'win32', timeout: 60_000 })
  } catch { continue }
  execFileSync('tar', ['-xzf', readdirSync(temp).find((f) => f.endsWith('.tgz'))], { cwd: temp })
  const files = readdirSync(join(temp, 'package/files')).filter((f) => new RegExp(`^${slug}-latin-(wght|400|600|700)-(normal|italic)\\.woff2$`).test(f))
  if (!files.length) continue
  mkdirSync(dir, { recursive: true })
  if (existsSync(join(temp, 'package/LICENSE'))) copyFileSync(join(temp, 'package/LICENSE'), join(dir, `${slug}-LICENSE.txt`))
  for (const f of files) {
    copyFileSync(join(temp, 'package/files', f), join(dir, f))
    const [, weight, style] = f.match(/-latin-(\w+)-(\w+)\.woff2$/)
    console.log(`@font-face { font-family: "${name}"; font-style: ${style}; font-weight: ${weight === 'wght' ? '100 900' : weight}; font-display: swap; src: url(fonts/${f}) format("woff2"); }`)
  }
  process.exit()
}
console.error(`"${name}" is not a font of Fontsource. Look at https://fontsource.org for the exact name.`)
process.exitCode = 1
