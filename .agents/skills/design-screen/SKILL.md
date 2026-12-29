---
name: design-screen
description: Draw a missing screen or fix a rejected one. Use when you are the designer.
---

# Design a screen

1. Read what is asked for: the change, the report from the step before you, the open points, and the matching requirement in the spec.
2. Look at the screens that already exist in `design/<feature>/`. The new one must look like part of the same page.
3. Follow the `find-references` skill, so you start from the best ideas of every source and not from a guess.
   **Skip this for a screen that only gets other words, or where something is only taken away.** It needs no examples, so don't add any.
4. Draw only what is missing, and correct only what was asked or no longer matches the spec. One screen per state: `design/<feature>/<state>.html`.
   Keep the same frame, heading and order as the other screens.
5. **Build it from the design system of the product**, so it feels like the rest and works like the rest:
   - `design/tokens.css` has the values and `design/parts/` the parts. See them all with every state: `baton design picture design/system.html .references/parts.png 1000,900,4000`
   - A screen is written in React, because that is the best way to show something alive. It has nothing to do with what the product is built with. Copy the frame of an
     existing screen: the `.html` links `../tokens.css` and loads the `.jsx`, and the `.jsx` starts with `import { Button, Header } from 'parts'`.
     It can also import `react`, `motion/react`, its own CSS, files in this folder and pictures from `../assets/`. Nothing is installed or built.
   - It works: what a user can click, open, choose or type in this state answers. Several states can share one `.jsx` for the page, with a small `.jsx` each.
   - Something the parts don't have yet? Draw it in this folder with the same values, and say so in the details. Never change `design/parts/` or `design/tokens.css`:
     they belong to the whole product.
   - No colour, font or text size of your own, and nothing from another website.
   - **No `design/parts/` in this project?** Then it is plain HTML with the classes of `../tokens.css`, and `design/<feature>/screens.css` for a layout they don't have. No scripts, no `style` attributes.
6. Draw icons and small pictures yourself as inline SVG in `currentColor` or `var(--...)`, and only when they help the user understand.
   Movement needs a reason, stops by itself, and is off for people who ask for less motion. For a picture that moves, follow the `draw-animation` skill.
7. Give the screen `<meta name="app-url" content="...">` with the address that shows this state on the real page, for example `?booked=10:30`,
   or a full path when the page has its own address, for example `/products/linen-shirt`.
   Give it `<meta name="spec" content="...">` too, with the codes of the situations it shows, like `BOK-3.1`.
8. Use the exact words from the spec. Where the spec gives none, write short, friendly words that say what happened and what to do next.
   Never show a fact the page cannot know, such as a date or a phone number that is not in the spec.
9. Look at it, on a phone and on a laptop. It says what is wrong when the screen does not draw:
   `baton design picture design/<feature>/<state>.html .references/mine.png`, and the same with `.references/wide.png 1280,800,2400`.
   Compare it with the examples you chose, and fix the weakest part before you finish.
10. If you were sent back, fix every point in the report and leave the rest alone.
    In a tidy up, solve every open point about a drawing and leave the rest alone. A fix in a `.jsx` that several states share needs no new examples.

In the details, say which file you drew, what the user sees and can do there, which idea came from which source, and any words you made up.
If a good idea needs something the spec does not allow, name it there for the owner. Do not build it.
