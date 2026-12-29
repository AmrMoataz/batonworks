// A design system in files: tokens.css has its values (colours, fonts, sizes), and every file in parts/ is one part of it, such as the button.
// A look of a new project is a whole system. All looks have the same parts, so an owner can take the logo of one and the button of another: a mix.
// No imports here, because the dashboard uses this file in the browser too.

const ROOT = /(:root\s*{)([^}]*)(})/
const FACE = /@font-face\s*{[^}]*}\s*?\n?/g
const isColour = (value) => /^(#|oklch\(|oklab\(|rgba?\(|hsla?\()/.test(value)
const kindOf = (name, value) =>
  isColour(value) ? 'colour'
    : /^font-(?!size)/.test(name) ? 'font'
      : !/^\d*\.?\d+(px|rem)$/.test(value) ? undefined
        : /^(fs|font-size|text)-/.test(name) ? 'size' : /corner|radius/.test(name) ? 'corner' : undefined

// What people call a value, and what it is for. Any other value goes by its own name.
const NAMES = {
  page: ['Page', 'Behind everything'], card: ['Card', 'Cards and fields'], text: ['Text', 'Most words'], muted: ['Quiet text', 'Less important words'], line: ['Lines', 'Borders'],
  accent: ['Accent', 'Main buttons and links'], 'accent-text': ['Text on the accent', 'Words on buttons'], soft: ['Soft', 'Quiet blocks'],
  'font-display': ['Headings', ''], 'font-body': ['Text', ''], 'fs-body': ['Text', ''], 'fs-small': ['Small text', ''], corner: ['Corners', ''],
}
export const words = (name) => name.replace(/^(fs|font)-/, '').replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase())

// Every value in :root, also the ones that are mixed from others: [{ name, value }].
export const allValues = (css) => [...(css.match(ROOT)?.[2] ?? '').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => ({ name, value: value.trim() }))
// What a person can change: [{ name, value, kind, title, says }]. Values that are mixed from others follow by themselves, so they are not in the list.
export const valuesOf = (css) => allValues(css).map(({ name, value }) => ({ name, value, kind: kindOf(name, value), title: NAMES[name]?.[0] ?? words(name), says: NAMES[name]?.[1] ?? '' })).filter((v) => v.kind)

// "look-a logo=look-c colours=look-b" is look A with the logo of C and the colours of B.
export function parseMix(text) {
  const [base = '', ...rest] = (text ?? '').trim().split(/[\s,]+/).filter(Boolean)
  return { base, from: Object.fromEntries(rest.map((r) => r.split('='))) }
}
export const mixText = ({ base, from }, between = ' ') => [base, ...Object.entries(from).filter(([, look]) => look !== base).map(([part, look]) => `${part}=${look}`)].join(between)
// These two are in tokens.css. Everything else somebody can take from another look is a file in parts/.
export const VALUES = ['colours', 'fonts']
export const lookOf = ({ base, from }, part) => from[part] ?? base

const isFontValue = (name) => /^(font|fs)-/.test(name)
// The values of one look, with the colours or the fonts of another. Everything only the first one has stays.
export function mixTokens(css, { colours, fonts } = {}) {
  const take = (other, wanted) => {
    for (const { name, value } of allValues(other).filter(wanted)) {
      const line = new RegExp(`(--${name}:\\s*)[^;]+;`)
      css = css.replace(ROOT, (_, open, inside, close) => open + (line.test(inside) ? inside.replace(line, (_all, start) => `${start}${value};`) : `${inside.trimEnd()}\n  --${name}: ${value};\n`) + close)
    }
  }
  if (colours) take(colours, (v) => isColour(v.value) || v.value.startsWith('color-mix('))
  if (fonts) {
    css = css.replace(FACE, '').replace(/(?=:root)/, () => `${(fonts.match(FACE) ?? []).map((f) => f.trim()).join('\n')}\n\n`)
    take(fonts, (v) => isFontValue(v.name))
  }
  return css
}

// The first line of a part says what it is: "// Button: what people press to do something".
export function aboutPart(name, source) {
  const [, title, says] = source.match(/^\/\/ ([^:\n]+): (.+)/) ?? []
  return { name, title: title ?? words(name), says: says?.trim() ?? '' }
}
