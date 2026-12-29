// Runs a command, and stops it when it has cost too much or takes too long.
//   spent() says how many dollars it has cost so far, or null when it can't tell. Without a limit (Infinity) nobody asks.
// It looks every 5 seconds, so a step can go a little over: what the AI is answering at that moment is still paid.
import { spawn } from 'node:child_process'

// The AI service refuses to go on, and trying again does not help: only the owner can change it.
const REFUSED = /requires more credits|insufficient credits|key limit exceeded|no auth credentials|invalid api key|user not found/i
export const refusal = (output) => {
  const line = output.replace(/\x1b\[[\d;]*m/g, '').trim().split('\n').at(-1)
  return /^Error:/.test(line) && REFUSED.test(line) ? line.slice(0, 400) : undefined
}

// Resolves to why it was stopped, or to nothing when it ended by itself. output() gets the last part of what it wrote. signal stops it at once.
export const runWithLimit = (command, args, { limit, spent, output, signal, minutes = 30, every = 5, ...options }) => new Promise((resolve) => {
  const child = spawn(command, args, { ...options, detached: process.platform !== 'win32' }) // a group of its own, so everything it started stops too
  let tail = ''
  for (const [from, to] of output ? [[child.stdout, process.stdout], [child.stderr, process.stderr]] : []) from.on('data', (d) => { to.write(d); tail = (tail + d).slice(-4000) })
  const end = Date.now() + minutes * 60_000
  let stopped, blind = 0
  const stop = () => {
    clearInterval(look)
    try { process.kill(-child.pid, 'SIGKILL') } catch { child.kill('SIGKILL') }
  }
  const look = setInterval(() => {
    const usd = limit < Infinity ? spent() : 0
    blind = usd === null ? blind + 1 : 0
    if (usd >= limit) stopped = `It reached the spending limit of $${limit.toFixed(2)} for this step.`
    else if (blind === 6) stopped = 'The runner could not see what it costs, so it stopped to be safe.'
    else if (Date.now() > end) stopped = `It was not finished after ${minutes} minutes.`
    else return
    stop()
  }, every * 1000)
  const now = () => { stopped = signal.reason; stop() }
  if (signal?.aborted) now(); else signal?.addEventListener('abort', now)
  child.on('error', (e) => { clearInterval(look); resolve(`It could not start: ${e.message}`) })
  // Not 'close': a web server the agent left running keeps the output open, and the step would wait for it.
  child.on('exit', () => {
    clearInterval(look)
    setTimeout(() => { child.stdout?.destroy(); child.stderr?.destroy(); output?.(tail); resolve(stopped) }, output ? 500 : 0)
  })
})
