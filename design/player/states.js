// Turns a short list of states into the rules a Lottie player follows. The same rules work in the web, iOS and Android players.
//   { "start": "Closed", "blend": 0.15, "states": {
//       "Closed":  { "hover": "Peek", "click": "Opening" },
//       "Peek":    { "loop": true, "leave": "Closed", "click": "Opening" },
//       "Opening": { "then": "Open" },
//       "Open":    { "loop": true } } }
// Every state is a part of the animation, marked with its name. The app can go to any state by name: see play.js.
const is = (inputName, compareTo) => ({ type: typeof compareTo === 'string' ? 'String' : 'Boolean', inputName, conditionType: 'Equal', compareTo })
const set = (inputName, value) => ({ type: typeof value === 'string' ? 'SetString' : 'SetBoolean', inputName, value })

export function rules({ start, blend = 0.15, states }) {
  const names = Object.keys(states)
  // "then" goes on without a blend. All others blend from where the picture is now, so nothing jumps.
  const go = (toState, ...guards) => (blend ? { type: 'Tweened', toState, duration: blend, easing: [0.3, 0, 0.3, 1], guards } : { type: 'Transition', toState, guards })
  return {
    initial: start,
    inputs: [{ type: 'String', name: 'go', value: '' }, { type: 'Boolean', name: 'over', value: false }, { type: 'Boolean', name: 'clicked', value: false }, { type: 'Event', name: 'played' }],
    interactions: [
      { type: 'PointerEnter', actions: [set('over', true)] },
      { type: 'PointerExit', actions: [set('over', false)] },
      { type: 'Click', actions: [set('clicked', true)] },
      // Without this signal the player does not wait until a state has played.
      ...names.filter((n) => states[n].then).map((stateName) => ({ type: 'OnComplete', stateName, actions: [{ type: 'Fire', inputName: 'played' }] })),
    ],
    states: names.map((name) => {
      const s = states[name]
      return {
        name, type: 'PlaybackState', animation: '', segment: name, loop: !!s.loop, autoplay: true,
        entryActions: [set('go', ''), set('clicked', false)], // values, not events: an event during a blend gets lost
        transitions: [
          ...names.filter((n) => n !== name).map((n) => go(n, is('go', n))),
          ...(s.click ? [go(s.click, is('clicked', true))] : []),
          ...(s.hover ? [go(s.hover, is('over', true))] : []),
          ...(s.leave ? [go(s.leave, is('over', false))] : []),
          ...(s.then ? [{ type: 'Transition', toState: s.then, guards: [{ type: 'Event', inputName: 'played' }] }] : []),
        ],
      }
    }),
  }
}
