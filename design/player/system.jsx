// The page of a design system: every value and every living part, drawn with its own files. tools/design.js makes the list it shows.
import { Component, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Logo } from 'parts' // first, so every part is there before one is opened by itself

const system = JSON.parse(document.getElementById('system').textContent)
const root = document.documentElement
const now = (name) => getComputedStyle(root).getPropertyValue(`--${name}`).trim()
const has = (name) => system.all.some((v) => v.name === name)

const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
const rgb = (colour) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = colour; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3) }
const hex = (colour) => `#${rgb(colour).map((n) => n.toString(16).padStart(2, '0')).join('')}`
const light = (colour) => rgb(colour).map((n) => n / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const [high, low] = [light(a), light(b)].sort((x, y) => y - x); return ((high + 0.05) / (low + 0.05)).toFixed(1) }

class Safe extends Component {
  state = {}
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { reportError(error) }
  render() { return this.state.error ? <p className="ds-quiet">This does not draw yet: {this.state.error.message}</p> : this.props.children }
}
const Show = ({ what: What }) => <Safe>{typeof What === 'function' ? <What /> : What}</Safe>
// part: what an owner can take from this look by clicking on it, see dashboard/server/frame.js.
const Section = ({ title, says, part, children }) => <section className="ds-section" {...(part && system.from ? { 'data-part': part, 'data-title': title, 'data-look': system.from[part] } : {})}><header><h2>{title}</h2>{says ? <p className="ds-quiet">{says}</p> : null}</header>{children}</section>

// What the text is on, so a colour that is hard to read shows at once.
const ON = { text: 'page', muted: 'page', 'accent-text': 'accent' }
function Colours() {
  const [copied, setCopied] = useState('')
  const copy = (name) => { navigator.clipboard?.writeText(`var(--${name})`).catch(() => {}); setCopied(name); setTimeout(() => setCopied(''), 1200) }
  return (
    <div className="ds-colours">
      {system.values.filter((v) => v.kind === 'colour').map((v) => (
        <button key={v.name} type="button" className="ds-colour" onClick={() => copy(v.name)} title={`Copy var(--${v.name})`}>
          <span className="ds-swatch" style={{ background: `var(--${v.name})` }}>{ON[v.name] ? <span className="ds-aa" style={{ background: `var(--${ON[v.name]})`, color: `var(--${v.name})` }}>Aa {contrast(now(v.name), now(ON[v.name]))}</span> : null}</span>
          <b>{v.title}</b><span className="ds-quiet">{copied === v.name ? 'Copied' : hex(now(v.name))}</span>
          {v.says ? <span className="ds-quiet">{v.says}</span> : null}
        </button>
      ))}
    </div>
  )
}

const FAMILY = (name) => now(name).split(',')[0].replaceAll('"', '').trim()
function Fonts() {
  const sizes = system.all.filter((v) => /^(fs|font-size)-/.test(v.name)).map((v) => ({ ...v, px: 0 }))
  const big = (name) => /title|display|h\d|hero|head/.test(name)
  return (
    <>
      <div className="ds-two">
        {[['font-display', 'Headings'], ['font-body', 'Text']].filter(([name]) => has(name)).map(([name, says]) => (
          <div key={name} style={{ fontFamily: `var(--${name})` }}>
            <p className="ds-quiet">{says}</p><p className="ds-family">{FAMILY(name)}</p>
            <p className="ds-letters">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 &amp;?!</p>
          </div>
        ))}
      </div>
      <div className="ds-sizes">
        {sizes.map((s) => <div key={s.name}><span className="ds-quiet">{s.name.replace(/^(fs|font-size)-/, '')}</span><span style={{ fontSize: `var(--${s.name})`, fontFamily: `var(--font-${big(s.name) ? 'display' : 'body'})`, lineHeight: 1.2 }}>The quick brown fox</span></div>)}
      </div>
    </>
  )
}

function Shapes() {
  const of = (re) => system.all.filter((v) => re.test(v.name))
  const [corners, shadows, spaces] = [of(/corner|radius/), of(/shadow/), of(/^(space|gap|gutter)/)]
  return (
    <div className="ds-shapes">
      {corners.map((v) => <figure key={v.name}><div style={{ borderRadius: `var(--${v.name})` }} /><figcaption>{v.name}<br />{now(v.name)}</figcaption></figure>)}
      {shadows.map((v) => <figure key={v.name}><div style={{ boxShadow: `var(--${v.name})` }} /><figcaption>{v.name}</figcaption></figure>)}
      {spaces.map((v) => <figure key={v.name}><div className="ds-space"><i style={{ width: `var(--${v.name})` }} /></div><figcaption>{v.name}<br />{now(v.name)}</figcaption></figure>)}
    </div>
  )
}

const eases = system.all.filter((v) => /^(cubic-bezier|linear|steps)\(/.test(v.value))
const times = system.all.filter((v) => /^\d*\.?\d+m?s$/.test(v.value))
function Movement() {
  const [there, setThere] = useState(false)
  const slowest = [...times].sort((a, b) => parseFloat(b.value) * (b.value.endsWith('ms') ? 1 : 1000) - parseFloat(a.value) * (a.value.endsWith('ms') ? 1 : 1000))[0]
  const track = (name, says, ease, time) => <div key={name} className="ds-track"><span><b>{name.replaceAll('-', ' ')}</b><span className="ds-quiet">{says}</span></span><span className="ds-line"><i style={{ left: there ? 'calc(100% - 22px)' : 0, transition: `left ${time} ${ease}` }} /></span></div>
  useEffect(() => { const t = setTimeout(() => setThere(true), 600); return () => clearTimeout(t) }, [])
  return (
    <>
      <button type="button" className="ds-play" onClick={() => setThere(!there)}>Play</button>
      {eases.map((v) => track(v.name, 'how it starts and stops', `var(--${v.name})`, slowest ? `var(--${slowest.name})` : '400ms'))}
      {times.map((v) => track(v.name, v.value, eases[0] ? `var(--${eases[0].name})` : 'ease', `var(--${v.name})`))}
    </>
  )
}

function Part({ part }) {
  const [module, setModule] = useState()
  useEffect(() => { import(part.url).then(setModule, reportError) }, [])
  const examples = Object.entries(module?.examples ?? {})
  return (
    <article className="ds-part" id={`part-${part.name}`}>
      <header><h3>{part.title}</h3>{part.says ? <p className="ds-quiet">{part.says[0].toUpperCase() + part.says.slice(1)}</p> : null}</header>
      <div className={`ds-examples${module?.wide ? ' ds-wide' : ''}`}>
        {examples.map(([name, example]) => <figure key={name}><div><Show what={example} /></div><figcaption>{name}</figcaption></figure>)}
      </div>
      {module?.advice ? <ul className="ds-advice">{module.advice.map((a) => <li key={a}>{a}</li>)}</ul> : null}
    </article>
  )
}

function System() {
  const [, again] = useState(0)
  useEffect(() => { const paint = () => again((n) => n + 1); addEventListener('painted', paint); return () => removeEventListener('painted', paint) }, [])
  const other = system.pictures.filter((p) => !/\/logo\.\w+$/.test(p))
  return (
    <main>
      {Logo ? <Section title="Logo"><div className="ds-logos">{['page', 'card', 'soft'].filter(has).map((on) => <div key={on} style={{ background: `var(--${on})` }}><div><Show what={Logo} /></div></div>)}</div></Section> : null}
      <Section title="Colours" part="colours" says="Click one to copy its name."><Colours /></Section>
      <Section title="Fonts" part="fonts"><Fonts /></Section>
      <Section title="Corners, shadows and space"><Shapes /></Section>
      {eases.length || times.length ? <Section title="Movement"><Movement /></Section> : null}
      <Section title="Parts" says="These are the real parts. Point at them, click them and type in them.">{system.parts.filter((p) => p.name !== 'logo').map((p) => <Part key={p.name} part={p} />)}</Section>
      {other.length ? <Section title="Pictures"><div className="ds-pictures">{other.map((p) => <figure key={p}><div>{p.endsWith('.json') ? <canvas data-animation={p} data-loop="" width="160" height="160" /> : <img src={p} alt="" />}</div><figcaption>{decodeURIComponent(p.split('/').pop())}</figcaption></figure>)}</div></Section> : null}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<System />)
