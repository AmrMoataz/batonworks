// The values of a design system: one CSS file, design/tokens.css, or one per look that nobody picked yet.
// The file is the source. Everything here is read from it, and a change is written back to it. What tools/ needs too is in tools/system.js.
import { basename, extname, posix } from 'node:path'
import { valuesOf, words } from '../../tools/system.js'

export const isSystem = (file) => /^design\/(?:tokens|looks\/look-[a-z](?:\/tokens)?)\.css$/.test(file)

const ROOT = /(:root\s*{)([^}]*)(})/
const FACE = /@font-face\s*{[^}]*}\s*?\n?/g
const family = (face) => face.match(/font-family:\s*["']?([^"';]+)/)?.[1]
const filesOf = (face) => [...face.matchAll(/url\(\s*['"]?(?:\.\/)?([^'")]+)/g)].map((m) => m[1])

export const fontsOf = (css) => [...new Set((css.match(FACE) ?? []).map(family))]

const FITS = { colour: /^#[0-9a-f]{6}$/i, font: /^[A-Za-z0-9][A-Za-z0-9 ]{1,39}$/, size: /^\d{1,3}(\.\d{1,4})?(px|rem)$/, corner: /^\d{1,3}(\.\d{1,4})?(px|rem)$/ }
export const isFont = (name) => FITS.font.test(name)

// The CSS with other values. For a font the new value is only its name, and faces has the lines that load it, when it is new here.
// Returns the CSS, and the font files nobody in it uses any more.
export function changeCss(css, values, faces = '') {
  const known = Object.fromEntries(valuesOf(css).map((v) => [v.name, v]))
  let next = css
  for (const [name, value] of Object.entries(values)) {
    if (!known[name] || typeof value !== 'string' || !FITS[known[name].kind].test(value)) throw new Error(`"${name}" can not become "${value}".`)
    const text = known[name].kind === 'font' ? [`"${value}"`, ...known[name].value.split(',').slice(1).map((s) => s.trim())].join(', ') : value
    next = next.replace(ROOT, (_, open, inside, close) => open + inside.replace(new RegExp(`(--${name}:\\s*)[^;]+;`), (_all, start) => `${start}${text};`) + close)
  }
  if (faces) next = next.replace(/(?=@font-face|:root)/, () => `${faces.trim()}\n`)
  const rest = next.replace(FACE, '').replace(/\/\*[\s\S]*?\*\//g, '') // a comment that names a font does not use it
  const gone = (next.match(FACE) ?? []).filter((f) => !rest.includes(family(f)))
  for (const face of gone) next = next.replace(face, () => '')
  return { css: next, unused: gone.flatMap(filesOf) }
}

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// Below is only for systems from before parts were living files: all of it is classes in one CSS file, and this page shows them.
// The parts every one of them has:
const PARTS = [
  { name: 'Header', needs: ['header', 'nav', 'nav-link'], wide: true, html: (brand) => `<div class="header">${brand}<div class="nav"><a class="nav-link" aria-current="page">The open page</a><a class="nav-link">Another page</a><a class="nav-link">A third page</a></div></div>` },
  { name: 'Heading', needs: ['title', 'lede'], wide: true, html: () => '<h2 class="title">What this page is for</h2><p class="lede">One line that says what you can do here.</p>' },
  { name: 'Buttons', needs: ['btn', 'btn-primary', 'btn-second'], html: () => '<p class="ds-row"><button class="btn btn-primary" type="button">Main button</button><button class="btn btn-second" type="button">Second button</button><button class="btn btn-primary" type="button" disabled>Switched off</button></p>' },
  { name: 'Fields', needs: ['field', 'field-label', 'input', 'select'], html: () => '<div class="ds-stack"><div class="field"><label class="field-label" for="a">A text field</label><input class="input" id="a" placeholder="What to write here"></div><div class="field"><label class="field-label" for="b">A choice</label><div class="select-wrap"><select class="select" id="b"><option>The first one</option></select></div></div></div>' },
  { name: 'An item in a list', needs: ['item', 'item-title', 'item-text', 'item-meta'], html: () => '<div class="item"><div><p class="item-title">Name of the item</p><p class="item-text">A line that tells more about it.</p></div><p class="item-meta">Today</p></div>' },
  { name: 'Card and label', needs: ['card', 'badge'], html: () => '<div class="card"><p class="badge">Label</p><p class="ds-gap">A card holds things that belong together.</p></div>' },
  { name: 'Messages', needs: ['note', 'note-error'], html: () => '<div class="ds-stack"><p class="note">It worked. This is what happens next.</p><p class="note note-error">It did not work. This is what you can do.</p></div>' },
]
export const missingParts = (css) => PARTS.filter((p) => p.needs.some((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(css)))

// One page that shows the whole system, drawn with its own file. screens are the pages that use it, pictures the other files in design/.
export function sheet({ file, css, at, title, screens, pictures }) {
  const values = valuesOf(css)
  const all = screens.join('\n')
  const brand = all.match(/<(a|p|div|span)\b[^>]*class="brand"[^>]*>[\s\S]*?<\/\1>/)?.[0].replace(/\shref="[^"]*"/, '')
  const isLogo = (p) => basename(p, extname(p)) === 'logo'
  const show = (p) => (p.endsWith('.json') ? `<canvas data-animation="${at}/${escape(p)}" width="160" height="160"></canvas>` : `<img src="${at}/${escape(p)}" alt="">`)
  const figure = (inside, name) => `<figure class="ds-figure"><div>${inside}</div><figcaption>${escape(name)}</figcaption></figure>`
  const logo = [...pictures.filter(isLogo).map(show), ...(brand ? [brand] : [])]

  const svgs = [...new Set((brand ? all.replaceAll(all.match(/<(a|p|div|span)\b[^>]*class="brand"[^>]*>[\s\S]*?<\/\1>/)[0], '') : all).match(/<svg\b[\s\S]*?<\/svg>/g) ?? [])].filter((s) => !/<use\b/.test(s))
  const drawings = svgs.flatMap((s) => {
    const symbols = [...s.matchAll(/<symbol\b[^>]*\bid="([\w-]+)"/g)].map((m) => m[1])
    return symbols.length ? symbols.map((id, i) => figure(`${i ? '' : `<span class="ds-hidden">${s}</span>`}<svg class="pic"><use href="#${id}"></use></svg>`, words(id))) : [figure(s, 'Drawing')]
  })
  const other = pictures.filter((p) => !isLogo(p)).map((p) => figure(show(p), basename(p)))

  const missing = missingParts(css)
  const part = (p) => `<div class="ds-part${p.wide ? ' ds-wide' : ''}"><p class="ds-name">${p.name}</p>${p.html(brand ?? '')}</div>`
  const block = (name, inside) => (inside ? `<section><h2 class="ds-head">${name}</h2>${inside}</section>` : '')
  const font = (name, says) => (values.some((v) => v.name === name) ? `<div class="ds-font" style="font-family:var(--${name})"><p class="ds-name">${says}</p><p class="ds-big" data-value="${name}"></p><p>The quick brown fox jumps over the lazy dog. 0123456789</p></div>` : '')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><link rel="stylesheet" href="${at}/${file}"><style>
body.ds { min-height: 0; padding: 0; }
.ds main { display: grid; gap: 56px; padding: 48px; }
.ds section > * + * { margin-top: 20px; }
.ds .ds-head { font: 600 20px/1.3 var(--font-body, system-ui, sans-serif); color: var(--text); }
.ds .ds-name { font: 400 14px/1.4 var(--font-body, system-ui, sans-serif); letter-spacing: 0; text-transform: none; color: var(--muted); margin: 0; }
.ds-logo { display: flex; flex-wrap: wrap; align-items: center; gap: 32px; padding: 40px; background: var(--card); border: 1px solid var(--line); }
.ds-logo img { max-width: 320px; max-height: 160px; }
.ds-colours { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px 16px; }
.ds-colour > div { height: 96px; border: 1px solid var(--line); border-radius: 6px; }
.ds-colour p { margin: 0; } .ds-colour > div + p { margin-top: 8px; font: 600 15px/1.4 var(--font-body, system-ui, sans-serif); }
.ds-fonts { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
.ds-font p { margin: 0; } .ds-font .ds-big { font-size: 44px; line-height: 1.2; margin: 6px 0 10px; }
.ds-parts { display: grid; grid-template-columns: 1fr 1fr; gap: 36px 32px; align-items: start; }
.ds-part { min-width: 0; } .ds-part .ds-name { margin-bottom: 10px; } .ds-wide { grid-column: 1 / -1; }
.ds-row { display: flex; flex-wrap: wrap; gap: 12px; margin: 0; } .ds-stack { display: grid; gap: 16px; } .ds-gap { margin-top: 10px; }
.ds-pictures { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 20px 16px; }
.ds-figure { margin: 0; text-align: center; } .ds-figure > div { display: grid; place-items: center; height: 112px; background: var(--card); border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
.ds-figure svg { position: static; width: 64px; height: 64px; margin: 0; } .ds-figure img, .ds-figure canvas { max-width: 88px; max-height: 88px; }
.ds-figure figcaption { margin-top: 6px; font: 400 13px/1.4 var(--font-body, system-ui, sans-serif); color: var(--muted); overflow-wrap: anywhere; }
.ds-hidden, .ds-hidden svg { position: absolute; width: 0; height: 0; overflow: hidden; }
</style></head><body class="ds"><main>
${block('Logo', logo.length ? `<div class="ds-logo">${logo.join('')}</div>` : '')}
${block('Colours', `<div class="ds-colours">${values.filter((v) => v.kind === 'colour').map((v) => `<div class="ds-colour"><div style="background:var(--${v.name})"></div><p>${v.title}</p><p class="ds-name">${v.says || '&nbsp;'}</p></div>`).join('')}</div>`)}
${block('Fonts', [font('font-display', 'Headings'), font('font-body', 'Text')].join('') && `<div class="ds-fonts">${font('font-display', 'Headings')}${font('font-body', 'Text')}</div>`)}
${block('Parts', `<div class="ds-parts">${PARTS.filter((p) => !missing.includes(p)).map(part).join('')}</div>${missing.length ? `<p class="ds-name">Not in this design system yet: ${missing.map((p) => p.name.toLowerCase()).join(', ')}.</p>` : ''}`)}
${block('Pictures', [...drawings, ...other].length ? `<div class="ds-pictures">${[...drawings, ...other].join('')}</div>` : '')}
</main></body></html>`
}

// Where the fonts of a system are. All looks share one folder.
export const fontFolder = (file) => (file.startsWith('design/looks/') ? 'design/looks/fonts' : 'design/fonts')
export const fontPath = (file) => posix.relative(posix.dirname(file), fontFolder(file))
