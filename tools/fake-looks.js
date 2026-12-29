// Three small looks that follow every rule, for the tests and the fake designer: { file: text }.
import { LOOKS, PARTS } from './rules.js'

const name = (part) => part.replace(/^./, (c) => c.toUpperCase())
const part = (p) => `// ${name(p)}: a fake one
import './${p}.css'
export const ${name(p)} = ({ children, ...rest }) => <div className="${p}" {...rest}>{children ?? '${p}'}</div>
export const examples = { 'Normal': () => <${name(p)} /> }
`
const tokens = (look, accent) => `/* ${look} */
:root {
  --page: #fff; --card: #fff; --text: #111; --muted: #444; --line: #ccc; --accent: ${accent}; --accent-text: #fff; --soft: #eee;
  --font-body: sans-serif; --fs-body: 16px; --corner: 8px;
}
body { margin: 0; background: var(--page); color: var(--text); font: var(--fs-body) var(--font-body); }
`
export const fakeLooks = ({ screen, spec, says = 'Fake' }) => Object.fromEntries([
  ['page.html', `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="screen" content="${screen}">
<meta name="app-url" content="">
<meta name="spec" content="${spec}">
<title>Fake</title>
<link rel="stylesheet" href="tokens.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="page.jsx"></script>
</body>
</html>
`],
  ['page.jsx', `// The main screen
import { createRoot } from 'react-dom/client'
import { ${PARTS.map(name).join(', ')} } from 'parts'
createRoot(document.getElementById('root')).render(<main><h1>${says}</h1>${PARTS.map((p) => `<${name(p)} />`).join('')}</main>)
`],
  ...LOOKS.flatMap((look, i) => [
    [`${look}/tokens.css`, tokens(look, ['#0a5', '#06c', '#b03'][i])],
    ...PARTS.flatMap((p) => [[`${look}/parts/${p}.jsx`, part(p)], [`${look}/parts/${p}.css`, `/* ${look} */\n.${p} { padding: ${8 + i * 4}px; border-radius: var(--corner); background: var(--${p === 'button' ? 'accent' : 'card'}); color: var(--${p === 'button' ? 'accent-text' : 'text'}); }\n`]]),
  ]),
].map(([file, text]) => [`design/looks/${file}`, text]))
