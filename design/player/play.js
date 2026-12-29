// Plays every animation on the page:
//   <canvas data-animation="motion/box.json" data-states="motion/box.states.json" width="240" height="240" role="img" aria-label="A closed box"></canvas>
//   <script type="module" src="../player/play.js"></script>
// Without data-states it plays once, or for ever with data-loop. To go to a state from the app: canvas.go('Open').
// People who ask for less movement see the last picture of the state, and nothing moves.
import { DotLottie } from './dotlottie-web.js'
import { rules } from './states.js'

DotLottie.setWasmUrl(new URL('./dotlottie-player.wasm', import.meta.url).href) // our own copy, nothing from another website
const less = matchMedia('(prefers-reduced-motion: reduce)').matches
const read = async (file) => {
  const r = await fetch(new URL(file, document.baseURI))
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}

export async function play(canvas) {
  const { animation, states: statesFile, loop, start } = canvas.dataset
  let wanted = start
  canvas.go = (name) => { wanted = name } // called before the animation is there: remember it
  const [data, list] = await Promise.all([read(animation), statesFile && read(statesFile)])
  const p = new DotLottie({ canvas, data, autoplay: !less && !list, loop: loop !== undefined, renderConfig: { autoResize: true } })
  await new Promise((done, failed) => { p.addEventListener('load', done); p.addEventListener('loadError', (e) => failed(e.error)) })
  const last = (name) => { const m = data.markers?.find((m) => m.cm === name); return m ? m.tm + m.dr - 1 : data.op - 1 }
  if (less) canvas.go = (name) => p.setFrame(last(name))
  else if (list) {
    p.stateMachineLoadData(JSON.stringify(rules({ ...list, start: wanted ?? list.start })))
    p.stateMachineStart()
    canvas.go = (name) => p.stateMachineSetStringInput('go', name)
  }
  if (less) canvas.go(wanted ?? list?.start)
  canvas.dispatchEvent(new Event('ready'))
}

// Also the ones that come on the page later, because a script or React puts them there.
const seen = new WeakSet()
const look = () => {
  for (const canvas of document.querySelectorAll('canvas[data-animation]')) {
    if (seen.has(canvas)) continue
    seen.add(canvas)
    play(canvas).catch((e) => reportError(new Error(`This animation does not play: ${canvas.dataset.animation}: ${e?.message ?? e}`)))
  }
}
new MutationObserver(look).observe(document, { childList: true, subtree: true })
look()
