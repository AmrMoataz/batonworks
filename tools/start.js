// The start of a new project: checks the plan and the three looks, and turns the look the owner picks, or a mix of them, into the real one.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, posix } from 'node:path'
import { screenProblem, specsOfChange } from './codes.js'
import { partOf } from './references.js'
import { LOOKS, PARTS } from './rules.js'
import { VALUES, allValues, lookOf, mixText, mixTokens, parseMix } from './system.js'

const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
const json = (file) => { try { return JSON.parse(read(file)) } catch { return null } }
const COLOURS = ['--page', '--card', '--text', '--muted', '--line', '--accent', '--accent-text', '--soft'] // every screen counts on these

// Returns what is wrong with the plan, or nothing.
export function planProblem() {
  if (!/^## Main screen$/m.test(read('product/plan.md'))) return 'product/plan.md is missing, or has no "## Main screen" part.'
  const features = json('features.json')
  const names = Object.keys(features ?? {})
  if (!names.length) return 'features.json has no features, or is not valid JSON.'
  for (const name of names) {
    const { code, owner, login, uses } = features[name]
    if (!/^[A-Z]{3}$/.test(code ?? '') || names.some((n) => n !== name && features[n].code === code)) return `"${name}" in features.json needs its own "code" of three capital letters.`
    if (!owner || !login || !Array.isArray(uses)) return `"${name}" in features.json needs an owner, a login and a "uses" list.`
    if (!existsSync(`openspec/changes/v1-${name}/specs/${name}`)) return `There is no spec in openspec/changes/v1-${name}/specs/${name}/.`
    for (const used of uses) {
      const from = json(`agreements/${used}.json`)?.from
      if (!features[from]) return `"${name}" uses "${used}", but agreements/${used}.json is missing, not valid, or not from a feature.`
      if (from === name) return `"${name}" uses its own agreement "${used}". Only another feature can use it.`
    }
  }
  for (const change of readdirSync('openspec/changes').filter((d) => d.startsWith('v1-'))) {
    const specs = `openspec/changes/${change}/specs`
    if (!existsSync(specs) || readdirSync(specs).join() !== change.slice(3)) return `openspec/changes/${change} must hold the spec of the feature "${change.slice(3)}", and no other.`
    if (!features[change.slice(3)]) return `"${change.slice(3)}" has a spec, but is not in features.json.`
  }
}

const meta = (html, name) => html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`))?.[1]

const LOOKS_DIR = 'design/looks'
const matches = (text, re) => [...text.matchAll(re)].map((m) => m[1])
const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
export const partsIn = (dir) => (existsSync(`${dir}/parts`) ? readdirSync(`${dir}/parts`).filter((f) => f.endsWith('.jsx')).map((f) => f.slice(0, -4)).sort() : [])
const componentsOf = (source) => [...matches(source, /^export\s+(?:async\s+)?(?:function|const|let|class)\s+([\w$]+)/gm), ...matches(source, /^export\s*{([^}]*)}/gm).flatMap((l) => l.split(',').map((n) => n.split(/\sas\s/).pop().trim()))].filter((n) => n && !['examples', 'wide', 'advice'].includes(n)).sort()

const COLOUR = /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i
const ownColour = (css, jsx) => css.replace(/url\([^)]*\)/g, '').match(COLOUR)?.[0]
  ?? jsx.match(new RegExp(`(?:fill|stroke|color|background\\w*|stopColor|floodColor)\\s*[=:]\\s*{?\\s*["'\`]\\s*(?:${COLOUR.source})`, 'i'))?.[0]
const FROM = /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/gm

// What is wrong with one file that draws: a part, or the page itself. known: the values it can use.
export function drawingProblem(file, known, allowed) {
  const jsx = bare(read(file)), css = bare(read(file.replace(/jsx$/, 'css')))
  if (/(?:\ssrc|srcSet|poster)\s*=\s*{?\s*["'`](?:https?:)?\/\/|url\(\s*['"]?(?:https?:)?\/\/|@import|\bfetch\(/i.test(jsx + css) || matches(jsx, FROM).some((f) => /^(https?:)?\/\//.test(f))) return `${file} loads something from another website, or reads data. A design does neither.`
  for (const from of matches(jsx, FROM)) {
    if (allowed.includes(from)) continue
    const target = posix.join(dirname(file), from)
    if (!from.startsWith('.') || !(target === file.replace(/jsx$/, 'css') || /\/assets\//.test(target) || (allowed.includes('react-dom/client') && !target.includes('/look-')))) return `${file} imports "${from}". It can use ${allowed.join(', ')}, its own CSS file and design/looks/assets/.`
    if (!existsSync(target) && !existsSync(`${target}.jsx`)) return `${file} imports ${from}, which does not exist.`
  }
  const absent = matches(css, /url\(\s*['"]?([^'")]+)/g).find((u) => !/^(data:|#)/.test(u) && !existsSync(posix.join(dirname(file), u)))
  if (absent) return `${file.replace(/jsx$/, 'css')} uses ${absent}, which does not exist.`
  const colour = ownColour(css, jsx)
  if (colour) return `${file} or its CSS has a colour of its own (${colour.trim()}). Give every colour a name in tokens.css and use var(--name), also for shades: color-mix(in oklab, var(--text) 40%, transparent). Otherwise it can't follow when the owner takes other colours.`
  const own = [...matches(css + jsx, /(--[\w-]+)['"]?\s*:/g)]
  const unknown = matches(css + jsx, /var\(\s*(--[\w-]+)\s*\)/g).find((v) => !known.includes(v) && !own.includes(v))
  if (unknown) return `${file} or its CSS uses ${unknown}, which is not in the tokens.css of every look. A part must also work with the values of the other looks.`
}

// What is wrong with one design system: its values and its parts.
export function systemProblem(dir, known = allValues(read(`${dir}/tokens.css`)).map((v) => `--${v.name}`)) {
  const tokens = read(`${dir}/tokens.css`)
  if (!tokens) return `${dir}/tokens.css is missing.`
  const absent = COLOURS.filter((c) => !allValues(tokens).some((v) => `--${v.name}` === c))
  if (absent.length) return `${dir}/tokens.css does not set ${absent.join(', ')} in :root.`
  if (/url\(\s*['"]?(?:https?:)?\/\/|@import/i.test(tokens)) return `${dir}/tokens.css loads something from another website.`
  const font = fontsIn(tokens).find((f) => !existsSync(posix.join(dir, f)))
  if (font) return `${dir}/tokens.css uses ${font}, which does not exist.`
  const names = partsIn(dir)
  const missing = PARTS.filter((p) => !names.includes(p))
  if (missing.length) return `${dir}/parts/ has no ${missing.map((p) => `${p}.jsx`).join(', ')}. Every design system needs these parts, also the ones its first screen does not use.`
  const seen = {}
  for (const name of names) {
    const file = `${dir}/parts/${name}.jsx`, source = read(file)
    if (!/^\/\/ [^:\n]+: \S/.test(source)) return `${file} must start with a line that says what it is, like "// Button: what people press to do something".`
    if (!/^export const examples\b/m.test(source)) return `${file} has no "export const examples", so nobody can see it on the page of the design system.`
    if (/^export default/m.test(source)) return `${file} has an "export default". Give the component a name, so others can import it from 'parts'.`
    const components = componentsOf(source)
    if (!components.length) return `${file} exports no component.`
    for (const c of components) if (seen[c]) return `${file} and ${seen[c]} both export ${c}.`; else seen[c] = file
    const problem = drawingProblem(file, known, ['react', 'motion/react', 'parts'])
    if (problem) return problem
  }
}

// Returns what is wrong with the looks, or nothing. Whether they are any good is for the reviewer and the owner, and drawing them is for the runner.
export function looksProblem() {
  const [html, page] = [read(`${LOOKS_DIR}/page.html`), read(`${LOOKS_DIR}/page.jsx`)]
  if (!html || !page) return `${LOOKS_DIR}/page.html or page.jsx is missing. It is the main screen, and every look draws it.`
  const place = meta(html, 'screen')
  const features = json('features.json')
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(place ?? '') || !features[place.split('/')[0]]) return 'page.html needs <meta name="screen" content="<feature>/<screen>"> with a feature from features.json.'
  const unknown = screenProblem(specsOfChange(`v1-${place.split('/')[0]}`), 'page.html', html)
  if (unknown) return unknown
  if (matches(html, /<link\b[^>]*href="([^"]*)"/g).join() !== 'tokens.css') return 'page.html must link tokens.css, and nothing else. The program gives it the one of each look.'
  if (matches(html, /<script\b([^>]*)>/g).length !== 1 || !/<script type="module" src="page\.jsx"><\/script>/.test(html) || !/id="root"/.test(html) || /<style|\sstyle=/i.test(html)) return 'page.html needs <div id="root"></div> and <script type="module" src="page.jsx"></script>, and nothing else that draws.'

  const inAll = LOOKS.map((l) => allValues(read(`${LOOKS_DIR}/${l}/tokens.css`)).map((v) => `--${v.name}`)).reduce((all, own) => all.filter((v) => own.includes(v)))
  const outline = (look) => partsIn(`${LOOKS_DIR}/${look}`).map((p) => `${p} (${componentsOf(read(`${LOOKS_DIR}/${look}/parts/${p}.jsx`)).join(', ')})`)
  for (const look of LOOKS) {
    const problem = systemProblem(`${LOOKS_DIR}/${look}`, inAll)
    if (problem) return problem
    const [first, own] = [outline(LOOKS[0]), outline(look)]
    const other = own.find((p) => !first.includes(p)) ?? first.find((p) => !own.includes(p))
    if (other) return `${LOOKS[0]} and ${look} do not have the same parts with the same components: ${other} is only in one of them. The owner must be able to take any part from any look.`
  }
  return drawingProblem(`${LOOKS_DIR}/page.jsx`, inAll, ['react', 'react-dom/client', 'motion/react', 'parts'])
}

const fontsIn = (css) => matches(css, /url\(\s*['"]?([^'")]+)['"]?\s*\)/g).filter((u) => !u.startsWith('data:'))

// Every page of the start that a person looks at: { name, page, size }. The ones without a name are only drawn to see that they work.
export function startPages() {
  if (!existsSync(`${LOOKS_DIR}/page.html`)) return !existsSync('design/parts') ? [] : [
    ...readdirSync('design').filter((d) => !['player', 'parts', 'assets', 'fonts'].includes(d) && !d.includes('.')).flatMap((d) => readdirSync(`design/${d}`).filter((f) => f.endsWith('.html')).flatMap((f) => phoneAndLaptop(basename(f, '.html'), `design/${d}/${f}`))),
    { name: 'parts', page: 'design/system.html', size: PARTS_SIZE }]
  const looks = LOOKS.flatMap((l) => [...phoneAndLaptop(l, `${LOOKS_DIR}/page.html?mix=${l}`), { name: `${l}-parts`, page: `${LOOKS_DIR}/system.html?mix=${l}`, size: PARTS_SIZE }])
  // Each look with every part from another one, so a part that only works at home is found here and not by the owner.
  const names = [...VALUES, ...partsIn(`${LOOKS_DIR}/${LOOKS[0]}`)]
  const mixes = LOOKS.map((base, i) => mixText({ base, from: Object.fromEntries(names.map((n, k) => [n, LOOKS[(i + k + 1) % LOOKS.length]])) }, ','))
  return [...looks, ...mixes.flatMap((m) => [{ page: `${LOOKS_DIR}/page.html?mix=${m}`, size: '390,780' }, { page: `${LOOKS_DIR}/page.html?mix=${m}`, size: '1280,800' }])]
}
const PARTS_SIZE = '1000,900,4000'
export const phoneAndLaptop = (name, page) => [{ name, page, size: '390,780,2600' }, { name: `${name}-wide`, page, size: '1280,800,2400' }]

// The owner picks a look, or a mix: "logo=look-c button=look-b" on top of the look. It becomes the design system of the product and its first real screen.
// The looks stay in the history of git.
export function pickLook(look, note = '', more = '') {
  if (!LOOKS.includes(look)) return note.trim()
    ? { status: 'sent-back', summary: 'The owner wants to see something else.', details: note.trim() }
    : { status: 'failed', summary: 'Nothing was picked.', details: 'Choose a look under "pick", or write in "note" what you want to see instead.' }
  const problem = looksProblem()
  if (problem) return { status: 'failed', summary: 'This look can not be used yet.', details: problem }
  const mix = parseMix(`${look} ${more}`)
  const parts = partsIn(`${LOOKS_DIR}/${look}`)
  const odd = Object.entries(mix.from).find(([part, from]) => ![...VALUES, ...parts].includes(part) || !LOOKS.includes(from))
  if (odd) return { status: 'failed', summary: 'This mix can not be used.', details: `"${odd.join('=')}" is not a part of a look. Write it like "logo=look-c button=look-b". The parts are: ${[...VALUES, ...parts].join(', ')}.` }

  const [feature, screen] = meta(read(`${LOOKS_DIR}/page.html`), 'screen').split('/')
  const home = `design/${feature}`
  for (const dir of [home, 'design/parts', 'design/fonts']) mkdirSync(dir, { recursive: true })
  const css = (value) => (lookOf(mix, value) === look ? undefined : read(`${LOOKS_DIR}/${lookOf(mix, value)}/tokens.css`))
  const tokens = mixTokens(read(`${LOOKS_DIR}/${look}/tokens.css`), { colours: css('colours'), fonts: css('fonts') })
  writeFileSync('design/tokens.css', tokens.replaceAll('../fonts/', 'fonts/'))
  for (const part of parts) for (const end of ['jsx', 'css']) {
    const text = read(`${LOOKS_DIR}/${lookOf(mix, part)}/parts/${part}.${end}`)
    if (text) writeFileSync(`design/parts/${part}.${end}`, text.replaceAll('../../assets/', '../assets/'))
  }
  if (existsSync(`${LOOKS_DIR}/assets`)) cpSync(`${LOOKS_DIR}/assets`, 'design/assets', { recursive: true })
  for (const font of new Set(fontsIn(tokens).map((f) => basename(f)))) for (const file of [font, `${font.split('-latin-')[0]}-LICENSE.txt`])
    if (existsSync(`${LOOKS_DIR}/fonts/${file}`)) copyFileSync(`${LOOKS_DIR}/fonts/${file}`, `design/fonts/${file}`)
  for (const file of readdirSync(LOOKS_DIR).filter((f) => /\.(html|jsx?|css)$/.test(f))) {
    const text = read(`${LOOKS_DIR}/${file}`).replaceAll('./assets/', '../assets/').replace('href="tokens.css"', 'href="../tokens.css"').replace('src="page.jsx"', `src="${screen}.jsx"`).replace("'./page.css'", `'./${screen}.css'`)
    writeFileSync(`${home}/${file.replace(/^page\./, `${screen}.`)}`, text.replace(/\s*<meta name="screen"[^>]*>/, ''))
  }
  const notes = read(`${LOOKS_DIR}/references.md`)
  const of = (l) => partOf(notes, l).replace(/^.*\n/, '').trim()
  const others = [...new Set(Object.values(mix.from).filter((l) => l !== look))].sort()
  const taken = (l) => Object.keys(mix.from).filter((p) => mix.from[p] === l).join(', ')
  writeFileSync(`${home}/references.md`, `## ${screen}\n\n${[of(look), ...others.map((l) => `### ${taken(l)}: from ${l}\n\n${of(l)}`)].join('\n\n')}\n`)
  rmSync(LOOKS_DIR, { recursive: true })
  const result = `It is now the design system of the whole product: design/tokens.css and design/parts/. The first screen is ${home}/${screen}.html.`
  if (!others.length) return { status: 'picked', summary: `The owner picked ${look}.`, details: note.trim() || result }
  return { status: 'mixed', summary: `The owner made a mix: ${look}, with ${others.map((l) => `${taken(l)} from ${l}`).join(', and ')}.`, details: `${result} Make the parts fit together, and keep what the owner chose.${note.trim() ? `\n\nThe owner says: ${note.trim()}` : ''}` }
}
