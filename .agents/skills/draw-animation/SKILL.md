---
name: draw-animation
description: Draw a logo, an icon or an illustration that moves, as a Lottie file that the page plays. Use when a screen needs a moving picture, and not for simple changes such as a button press.
---

# Draw an animation

First ask what the movement is for. No clear answer means no movement. A button press, a panel that opens or a colour that changes is a line of CSS
in `screens.css`, not an animation. Draw one for a logo, an illustration, waiting, or a picture that shows what is going on.

1. **Learn the craft** in `references/`, next to this file. Always read `lottie-spec-map.md` (how the file is built) and `motion-taste.md` (timing and easing).
   Then read the one that fits: `recipe-logo.md`, `recipe-loaders-icons.md`, `recipe-ui-microinteractions.md`, or `recipe-svg-animation.md` with
   `svg-compatibility.md` when you start from an SVG. They were written for another player, so ignore what they say about slots, controls and text layers.
2. **Draw the resting picture first.** It must be good without any movement: clear at its real size, with the same care as the rest of the page.
   Then let it move, and let it come back to rest.
3. **Save it** as `design/<feature>/motion/<name>.json`. Often it is easier to write a small Node script that makes the file. Save that script
   next to it as `<name>.make.mjs`, so the next person changes the script and not a thousand numbers.
4. **Use only the colours of `design/tokens.css`**, written as numbers from 0 to 1. Leave the background empty.
5. **Leave out what the player can't show:**

   | Not possible | Do this |
   |---|---|
   | Blur, shadow and other effects | A radial gradient that fades out |
   | Text | Letters drawn as shapes, or words in the page |
   | Bones | Turn a part around its joint, or give the outline a keyframe per pose with the same number of points |
   | Expressions, picture files | Keyframes, shapes |

6. **States.** When the picture reacts to the mouse, a click or the app, put all states one after another in the same file. Give each one a marker,
   `{"cm": "Opening", "tm": 60, "dr": 45}`, and end each state with a key that holds (`"h": 1`), so it does not slide into the next one.
   Then write `design/<feature>/motion/<name>.states.json`:

```json
{ "start": "Closed", "blend": 0.15, "states": {
    "Closed":  { "hover": "Peek", "click": "Opening" },
    "Peek":    { "loop": true, "leave": "Closed", "click": "Opening" },
    "Opening": { "then": "Open" },
    "Open":    { "loop": true } } }
```

   `hover`, `leave` and `click` say where the mouse takes it, `then` what comes when it has played, and `blend` how many seconds a change takes.
   A state with `leave` only lasts while the mouse is on the picture, so never start in one.
   The app can go to every state by name. Hover does not exist on a phone, so never hide something important behind it.
7. **Put it on the screen** with these two lines, and a label that says what the picture shows:

```html
<canvas data-animation="motion/box.json" data-states="motion/box.states.json" width="240" height="240" role="img" aria-label="A closed box"></canvas>
<script type="module" src="../player/play.js"></script>
```

   In a React screen the same `canvas` is enough, without the script. In a part, take the address from an import: `import box from '../assets/box.json'` and `data-animation={box}`.
   Without `data-states` it plays once, or for ever with `data-loop`. `data-start="Open"` shows the screen in that state. People who ask for less movement
   get the last picture of the state by themselves, so that picture must say everything.
8. **Check it:** `baton animation design/<feature>/motion/<name>.json`. Then open the pictures in `.references/`, six moments per state from left to right:
   - Is it drawn well, and do you see at once what it is?
   - Is anything cut off, in the wrong order or in the wrong place on the way?
   - Are the first and the last picture of a loop the same? If not, it jumps.
   - Can you tell the states apart without knowing their names?
   Fix the weakest part and look again.
9. **See the whole screen:** `baton design picture design/<feature>/<state>.html .references/screen.png`. It shows the finished picture of every animation,
   just like the pictures the reviewer gets. So never add anything to the drawing only to make its first moment look finished: a logo that draws itself starts empty.

In the details, name each animation, what it is for, and what makes it move.

The files in `references/` come from [Text to Lottie](https://github.com/diffusionstudio/lottie) (MIT, commit 3c72912), unchanged.
