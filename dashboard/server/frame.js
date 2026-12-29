// Runs inside every screen on the dashboard. A screen has an address of its own (see project.mjs), so it and the dashboard only send each other messages.
//   to the dashboard:   ready, missing, height, picture, go, wheel, picked
//   from the dashboard: values, faces, pick, show, rate, zoom
(() => {
  const tell = (what) => parent.postMessage({ screen: what }, '*')
  const root = document.documentElement
  if (root.dataset.missing !== undefined) return tell({ missing: true })
  const canvas = window.name.includes('canvas'), compare = window.name.includes('compare')
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))

  // On the canvas a page is as tall as its content. "100vh" then means the height of a real screen, see css() in tools/design.js.
  if (canvas) root.style.setProperty('--vh', innerWidth < 600 ? '7.8px' : '8px')
  if (canvas) root.style.overflow = 'hidden'

  // Everything that decides how a page looks, as one number, to tell whether a change can be seen at all.
  // ponytail: skips ::before and ::after, compare real pictures if a change hides in those
  const pictureOf = () => {
    let hash = 5381
    for (const element of [document.body, ...document.body.querySelectorAll('*')]) {
      const style = getComputedStyle(element)
      const own = [...element.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent.trim()).join(' ')
      const all = [element.tagName, own, element.getAttribute('d'), ...[...style].map((name) => style.getPropertyValue(name))].join().replace(/files\/[0-9a-f]{40}/g, '')
      for (let i = 0; i < all.length; i++) hash = (hash * 33 + all.charCodeAt(i)) % 9007199254740991
    }
    return String(hash)
  }

  const measure = () => tell({ height: Math.ceil(root.scrollHeight) })
  addEventListener('load', async () => {
    const own = document.getElementById('root')
    for (let i = 0; i < 100 && own && !own.childElementCount && !root.dataset.broken; i++) await wait(30)
    await document.fonts.ready
    await Promise.race([wait(3000), Promise.all([...document.images].map((i) => i.decode().catch(() => {})))])
    if (compare) {
      await wait(own ? 1200 : 0) // what comes in when the page opens
      for (const a of document.getAnimations()) try { a.finish() } catch { a.cancel() } // one that never ends
      tell({ picture: pictureOf() })
    }
    measure()
    let tall = document.body.offsetHeight
    if (canvas) new ResizeObserver(() => { if (document.body.offsetHeight > tall) { tall = document.body.offsetHeight; measure() } }).observe(document.body)
  })

  // A link goes to the screen that shows that page, when somebody has drawn it. A form goes nowhere.
  addEventListener('click', (e) => {
    const href = e.target.closest?.('a[href]')?.getAttribute('href')
    if (!href || href.startsWith('#') || e.defaultPrevented) return
    e.preventDefault()
    tell({ go: href })
  })
  addEventListener('submit', (e) => e.preventDefault())
  // The wheel belongs to the canvas there, also when the mouse is on a screen.
  if (canvas) addEventListener('wheel', (e) => { e.preventDefault(); tell({ wheel: { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }, x: e.clientX, y: e.clientY }) }, { passive: false })
  else addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) tell({ close: true }) })

  // Which part of the design system something on the page belongs to. React keeps for each element which component made it.
  let parts
  const partAt = (element) => {
    const own = element.closest?.('[data-part]') // the colours and the fonts on the page of a design system
    if (own) return { part: own.dataset.part, title: own.dataset.title, look: own.dataset.look, element: own }
    parts ??= globalThis.designParts?.() ?? new Map()
    for (let e = element; e; e = e.parentElement) {
      const key = Object.keys(e).find((k) => k.startsWith('__reactFiber$'))
      for (let f = key && e[key]; f; f = f.return) {
        const part = parts.get(f.type)
        if (!part) continue
        let first = f
        while (first && !(first.stateNode instanceof Element)) first = first.child
        return { ...part, element: first?.stateNode ?? e }
      }
      if (key) return undefined
    }
  }
  const box = Object.assign(document.createElement('div'), { hidden: true })
  box.style.cssText = 'position:absolute;z-index:2147483647;pointer-events:none;box-sizing:border-box;border-radius:4px;outline:calc(2px / var(--zoom, 1)) solid #2f7bff;background:#2f7bff22'
  const label = document.createElement('span')
  label.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;transform:scale(calc(1 / var(--zoom, 1))) translateY(-100%);padding:3px 8px;border-radius:4px 4px 0 0;background:#2f7bff;color:#fff;font:600 12px/1.5 system-ui,sans-serif;white-space:nowrap;letter-spacing:0;text-transform:none'
  box.append(label)
  root.append(box)
  const around = (part, says) => {
    box.hidden = !part
    if (!part) return
    const r = part.element.getBoundingClientRect()
    Object.assign(box.style, { left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` })
    label.textContent = says
    label.style.translate = r.top < 40 ? `0 calc(${r.height}px + 100% / var(--zoom, 1))` : ''
  }

  let picking = false, showing = false
  const LETTER = (look) => look.slice(-1).toUpperCase()
  addEventListener('pointermove', (e) => { if (picking) { const p = partAt(e.target); around(p, p && `Take the ${p.title.toLowerCase()} of ${LETTER(p.look)}`) } })
  document.addEventListener('pointerleave', () => { if (!showing) around() })
  for (const kind of ['pointerdown', 'mousedown', 'click']) addEventListener(kind, (e) => {
    if (!picking) return
    e.preventDefault()
    e.stopImmediatePropagation()
    const p = kind === 'click' && partAt(e.target)
    if (p) tell({ picked: { part: p.part, look: p.look } })
  }, true)

  let rate = 1
  const slow = () => { if (rate === 1) return; for (const a of document.getAnimations()) if (a.playbackRate !== rate) a.playbackRate = rate; requestAnimationFrame(slow) }

  addEventListener('message', async ({ source, data }) => {
    if (source !== parent) return
    if (data.zoom) root.style.setProperty('--zoom', data.zoom)
    if ('pick' in data) { picking = data.pick; root.style.cursor = picking ? 'pointer' : ''; if (!picking) around() }
    if ('show' in data) {
      const first = data.show && [...document.body.querySelectorAll('*')].map(partAt).find((p) => p?.part === data.show)
      if (first || showing) around(first, first && `${first.title} of ${LETTER(first.look)}`)
      showing = Boolean(first)
    }
    if ('bars' in data) root.style.scrollbarWidth = data.bars ? '' : 'none' // a phone shows no scrollbar
    if (data.rate) { rate = data.rate; for (const a of document.getAnimations()) a.playbackRate = rate; slow() }
    if (!data.values) return
    for (const { name, value, text } of data.values) {
      value === undefined ? root.style.removeProperty(`--${name}`) : root.style.setProperty(`--${name}`, value)
      if (text) for (const e of document.querySelectorAll(`[data-value="${name}"]`)) e.textContent = text
    }
    let style = document.getElementById('not-saved')
    if (!style) document.head.append(style = Object.assign(document.createElement('style'), { id: 'not-saved' }))
    if (style.textContent !== data.faces) style.textContent = data.faces
    dispatchEvent(new Event('painted'))
    // Two moments later, because a font that was just added only starts to load when the page is drawn again.
    requestAnimationFrame(() => requestAnimationFrame(async () => { await document.fonts.ready; if (document.readyState === 'complete') measure() }))
  })
  tell({ ready: true })
})()
