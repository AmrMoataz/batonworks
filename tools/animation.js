// Checks an animation in the real player, without a browser, and makes pictures of it:
//   baton animation design/<feature>/motion/<name>.json [--out <folder>]
// One picture per state, "motion-<name>-<state>.png": six moments from its start to its end, left to right, with a grey line between them.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { DotLottie } from '../design/player/dotlottie-web.js'
import { rules } from '../design/player/states.js'

const MOMENTS = 6, WIDTH = 220, MAX_KB = 200

// Things the player leaves out without a word, so the page would look different from what the designer meant.
export function unsupported(data) {
  let found
  ;(function look(v) {
    if (found || !v || typeof v !== 'object') return
    if (v.ef?.length) found = `"${v.nm ?? 'a layer'}" uses an effect such as blur, which the player ignores. Draw a soft glow as a radial gradient that fades out.`
    else if (typeof v.x === 'string') found = 'It uses an expression, which the player ignores. Write the keyframes out.'
    else if (v.ty === 5) found = `"${v.nm ?? 'a layer'}" is a text layer. Draw the letters as shapes, or put the words in the page.`
    else if (typeof v.p === 'string' && !v.layers && v.w && v.h) found = 'It uses a picture file. Draw it as shapes.'
    else Object.values(v).forEach(look)
  })(data)
  return found
}

// The names in the list of states must be real states, and each one a marked part of the animation.
export function statesProblem(data, { start, states = {} }) {
  if (!states[start]) return `"start" is "${start}", which is not one of the states.`
  if (states[start].leave) return `It starts in "${start}", but that state ends as soon as no mouse is on it. Start in another one.`
  for (const [name, s] of Object.entries(states)) {
    if (!data.markers?.some((m) => m.cm === name && m.dr > 0)) return `The state "${name}" has no marker with that name and a length in the animation.`
    for (const k of ['hover', 'leave', 'click', 'then']) {
      if (s[k] && !states[s[k]]) return `"${name}" goes to "${s[k]}", which is not one of the states.`
      if (s[k] === name) return `"${name}" goes to itself. Use "loop": true to repeat a state.`
    }
    if (s.loop && s.then) return `"${name}" repeats for ever, so its "then" never comes. Choose one.`
  }
}

const chunk = (type, body) => {
  const b = Buffer.concat([Buffer.from(type), body]), n = Buffer.alloc(4), c = Buffer.alloc(4)
  n.writeUInt32BE(body.length); c.writeUInt32BE(crc32(b))
  return Buffer.concat([n, b, c])
}
const png = (width, height, rgb) => { // rgb: 3 bytes per pixel
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 2], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) rows.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

export async function check(file, out) {
  const text = readFileSync(file, 'utf8'), name = basename(file, '.json'), statesFile = file.replace(/\.json$/, '.states.json')
  if (text.length > MAX_KB * 1024) return `It is ${Math.round(text.length / 1024)} KB, and ${MAX_KB} KB is the most. Use fewer points and keyframes.`
  const data = JSON.parse(text), list = existsSync(statesFile) ? JSON.parse(readFileSync(statesFile, 'utf8')) : undefined
  const wrong = unsupported(data) ?? (list && statesProblem(data, list))
  if (wrong) return wrong

  DotLottie.setWasmUrl('data:application/wasm;base64,' + readFileSync(new URL('../design/player/dotlottie-player.wasm', import.meta.url)).toString('base64'))
  const height = Math.round((WIDTH * data.h) / data.w) || 1
  const p = new DotLottie({ canvas: { width: WIDTH, height }, data: text, autoplay: false, renderConfig: { devicePixelRatio: 1, autoResize: false } })
  const failed = await new Promise((done) => { p.addEventListener('load', () => done()); p.addEventListener('loadError', (e) => done(String(e.error?.message ?? e.error))) })
  if (failed) return `The player can not read it: ${failed}`
  if (list && !p.stateMachineLoadData(JSON.stringify(rules(list)))) return 'The player can not read its states.'

  const card = existsSync('design/tokens.css') ? readFileSync('design/tokens.css', 'utf8').match(/--card:\s*#([0-9a-f]{6})/i)?.[1] : undefined
  const paper = [0, 2, 4].map((i) => parseInt((card ?? 'ffffff').slice(i, i + 2), 16))
  const parts = list ? Object.keys(list.states).map((s) => ({ title: `-${s}`, ...data.markers.find((m) => m.cm === s) })) : [{ title: '', tm: data.ip, dr: data.op - data.ip }]
  const seen = new Set()
  mkdirSync(out, { recursive: true })
  for (const { title, tm, dr } of parts) {
    const width = WIDTH * MOMENTS, rgb = new Uint8Array(width * height * 3)
    let visible = false
    for (let i = 0; i < MOMENTS; i++) {
      p.setFrame(tm + ((dr - 1) * i) / (MOMENTS - 1))
      const px = new Uint8Array(p.buffer.buffer ?? p.buffer, p.buffer.byteOffset ?? 0, WIDTH * height * 4)
      seen.add(crc32(px))
      for (let y = 0; y < height; y++) for (let x = 0; x < WIDTH; x++) {
        const a = px[(y * WIDTH + x) * 4 + 3] / 255
        if (a) visible = true
        for (let c = 0; c < 3; c++) rgb[(y * width + i * WIDTH + x) * 3 + c] = i && !x ? 128 : px[(y * WIDTH + x) * 4 + c] * a + paper[c] * (1 - a)
      }
    }
    if (!visible) return `Nothing can be seen${title && ` in the state "${title.slice(1)}"`}. Check the order of the layers, the colours and the size.`
    writeFileSync(`${out}/motion-${name}${title.replace(/[^\w-]+/g, '-')}.png`, png(width, height, rgb))
  }
  if (seen.size === 1) return 'Nothing moves.'
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, , out = '.references'] = process.argv.slice(2)
  const problem = await check(file, out).catch((e) => e.message)
  console.log(problem ? `${file}: ${problem}` : `${file} plays. Look at the pictures in ${out}/motion-${basename(file, '.json')}*.png`)
  process.exit(problem ? 1 : 0)
}
