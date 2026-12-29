// A dot that slides `far` to the right and back, with a state for each side. For the tests and the fake designer.
const still = (k) => ({ a: 0, k }), soft = { o: { x: 0.4, y: 0 }, i: { x: 0.4, y: 1 } }
export const dot = (far, layer = {}) => ({
  v: '5.9.0', fr: 60, ip: 0, op: 120, w: 240, h: 120, markers: [{ cm: 'Left', tm: 0, dr: 60 }, { cm: 'Right', tm: 60, dr: 60 }],
  layers: [{ ty: 4, nm: 'Dot', ind: 1, ip: 0, op: 120, st: 0,
    ks: { o: still(100), r: still(0), s: still([100, 100]), a: still([0, 0]), p: { a: 1, k: [{ t: 0, s: [40, 60], ...soft }, { t: 90, s: [40 + far, 60], ...soft }, { t: 119, s: [40, 60] }] } },
    shapes: [{ ty: 'gr', it: [{ ty: 'el', p: still([0, 0]), s: still([40, 40]) }, { ty: 'fl', c: still([0.04, 0.39, 0.32]), o: still(100) },
      { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) }] }], ...layer }],
})
