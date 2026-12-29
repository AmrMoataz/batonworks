---
name: design-looks
description: Design three really different looks for a new product, as living design systems, so the owner can pick one or mix them. Use when you are the look designer.
---

# Design three looks

Each look is a whole design system that works: people click it, type in it and see it move. The owner picks one, or takes the logo of one and the buttons
of another. So each look must be good enough to win, and each part must be good enough to be taken.

**Is there a `design/parts/` already?** Then the owner has chosen. Skip to [After a mix](#after-a-mix).

## 1. Choose three directions

1. Read `product/brief.md`, `product/plan.md` and `product/sources/` when it is there. A logo, colours or pictures the owner wants to keep are in **all three**
   looks, unchanged. The looks then differ in everything else.
2. For each direction, write down: the idea in one sentence, the fonts, the colours, how space and shapes work, how things move, and the one thing people will
   remember. They must differ in **all** of these. If two only differ in colour, they are one look.
   Start from the product and its people, not from what is in fashion. Your first idea is usually everybody's first idea: put it aside and look further.
3. Follow the `find-references` skill **once for each direction**, with style words that fit that direction. Every direction uses all sources.
   The searches add up, and the pictures start with the number of the search.
4. Get real fonts: `baton font "<font name>" design/looks/fonts` fetches a free font and prints the lines for your CSS.
   At most two per look, and no font in two looks. Choose fonts for their character, and check that they read well in small text.

## 2. Draw them

A design is written in React, because that is the best way to show something alive. It has nothing to do with what the product is built with: the coders
rebuild it in their own tools. Nothing is installed and nothing is built. You can import `react`, `motion/react` ([Motion](https://motion.dev/docs/react)) and
`parts`, and nothing else.

```
design/looks/
  page.html            the frame of the main screen
  page.jsx             the main screen itself, once, for all three looks
  assets/              pictures, also the ones of the owner that you copy from product/sources/
  fonts/
  references.md
  look-a/tokens.css    the values: fonts, colours, sizes, corners, movement
  look-a/parts/        one file for each part, with its CSS next to it: button.jsx and button.css
  look-b/ look-c/      the same files with the same names
```

**`page.html`** is always this, with your own title and codes:

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="screen" content="<feature>/<screen>">   <!-- the place the plan gives under "## Main screen" -->
<meta name="app-url" content="">
<meta name="spec" content="SHP-1.1 SHP-2.1">         <!-- the situations it shows, from the spec of that feature -->
<title>Name of the product</title>
<link rel="stylesheet" href="tokens.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="page.jsx"></script>
</body>
</html>
```

**`page.jsx`** puts the parts together, with real words and facts from the spec: `import { Button, Header } from 'parts'`, and at the end
`createRoot(document.getElementById('root')).render(<Page />)` from `react-dom/client`. It works: a filter filters, a menu opens.
It has no style of its own. A layout that differs between the looks belongs in a part, such as `hero` or `items`.

**A part** is one file:

```jsx
// Button: what people press to do something
import './button.css'
export function Button({ kind = 'primary', busy, ...rest }) {
  return <button type="button" className={`btn btn-${kind}`} aria-busy={busy || undefined} {...rest} />
}
export const examples = {
  'Main': () => <Button>Shop the collection</Button>,
  'Second': () => <Button kind="second">Read the journal</Button>,
  'Switched off': () => <Button disabled>Sold out</Button>,
}
export const advice = ['One main button on a page.']   // only when there is something to know
export const wide = true                                // only when it needs the whole width, like a header
```

- The first line says what it is and what it is for. `examples` shows **every state** on the page of the design system: busy, chosen, wrong, empty, switched off.
- Every look has these parts: `logo`, `header`, `heading`, `button`, `field`, `card`, `item`, `badge`, `note` and `footer`. Add the ones your page needs, such as
  `hero`, `tabs` or `dialog`. A list and the things in it are one part.
- **All three looks have the same parts, with the same names and the same props.** Only how they look and move differs. That is what makes a mix possible.
- **A part must also work in the other looks.** It uses `var(--name)` for every colour, font, corner and time, and only names that all three `tokens.css` have.
  No colour is written in a part. For a shade: `color-mix(in oklab, var(--text) 40%, transparent)`.
  CSS classes start with the name of the part, so two parts never style each other.
- Pictures come from `assets/`: `import photo from '../../assets/satin.jpg'`, or `url(../../assets/satin.jpg)` in the CSS. Copy a file of the owner there
  first. Nothing comes from another website.

**`tokens.css`** starts with the fonts (`url(../fonts/...)`) and `:root`, then a few lines for `body`, headings and links.
A dark look also has `color-scheme: dark` in `:root`, so scrollbars and lists of choices are dark too.
It has at least `--page`, `--card`, `--text`, `--muted`, `--line`, `--accent`, `--accent-text` and `--soft` for colours, `--font-display` and `--font-body`,
`--fs-body`, `--fs-small` and `--corner`. Add what the looks need, in all three. The owner can change these on the dashboard.

## 3. Make it alive, and make it good

- Everything answers: hover, focus, press, busy, chosen. A menu opens and closes, a field says what is wrong. Follow the `motion-polish` skill.
- Movement has a reason and one character per look. It is off for people who ask for less: `@media (prefers-reduced-motion: reduce)`, and `useReducedMotion()` for Motion.
  Whatever comes in on the way down is also there without movement.
- A logo or illustration that moves is a Lottie file in `assets/`. The `draw-animation` skill says how to draw one, and
  `<canvas data-animation={logo} width="240" height="240" role="img" aria-label="..." />` in a part plays it, with `import logo from '../../assets/logo.json'` at the top.
- It works on a phone of 360 px and on a laptop of 1280 px. On a laptop it uses the space, and is not a stretched phone.
- Text has a contrast of at least 4.5 to 1, and everything you can tap is at least 44 px high.
- Drawings and icons are your own inline SVG, in the style of that look.

## 4. Look at your work

```
baton design picture "design/looks/page.html?mix=look-a" .references/a.png                    a phone
baton design picture "design/looks/page.html?mix=look-a" .references/a-wide.png 1280,800      a laptop, and 1280,800,2400 shows what is further down
baton design picture "design/looks/system.html?mix=look-a" .references/a-parts.png 1000,900,4000   every part with all its states
baton design picture "design/looks/page.html?mix=look-a,logo=look-c,button=look-b" .references/mix.png   a mix
```

It says what is wrong when something does not draw. Do this for all three looks, and for a few mixes: is a part still good among the parts of another look?
Open the pictures next to the examples you chose. Then ask: would somebody remember this one tomorrow? Fix the weakest part of each look, and look again.

The runner checks all of this, and also draws each look with every part taken from the others. It refuses the looks when one of them breaks.

Write `design/looks/references.md` with one part per look, `## look-a`, `## look-b` and `## look-c`, in the form of the `find-references` skill.
If you were sent back, change only what the report is about, and leave the other looks alone.

In the details, give each look a name, its idea in one sentence, what it is best at, which of its parts is worth taking into another look, and which idea came from which source.

## After a mix

The owner took parts from more than one look. `design/tokens.css`, `design/parts/` and the first screen in `design/<feature>/` are now the real ones.
Your work is small: make them feel like one design, as if they were drawn together.

1. Look at it: `baton design picture "design/<feature>/<screen>.html" .references/mine.png`, the same with `1280,800,2400`, and `design/system.html` with `1000,900,4000`.
2. **What the owner chose stays**: that logo, those buttons, those colours. You only fit things together: spacing, line weights, corners, sizes, how things move, and
   contrast that got too weak.
3. Say in the details what you changed and why. When nothing needs a change, say that. Never start over.
