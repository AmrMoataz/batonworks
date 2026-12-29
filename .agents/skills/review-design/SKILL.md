---
name: review-design
description: Judge a new or changed screen before anyone builds it. Use when you are the design reviewer.
---

# Review a design

You judge. You never fix anything yourself, and you save no files except your answer.

Look at the pictures (`design-<name>.png` is a phone, `design-<name>-wide.png` a laptop) first, as a user would who sees this page for the first time. Then read the file in
`design/<feature>/` and the spec.

## 1. Does it work?

Reject the screen if any of these is true:

1. **Wrong or missing content:** it leaves out something the spec asks for, uses different words than the spec gives, or shows a fact the page cannot know.
2. **Dead end:** the user can't tell what happened or what to do next.
3. **Does not belong:** the frame, heading, order or spacing differ from the other screens of this page for no reason.
4. **Own style:** colours, fonts or text sizes that are not in `design/tokens.css`, or something drawn again that `design/parts/` already has. New layout classes in this folder are fine.
5. **Not alive:** something a user can click, open or type in does not answer in the design.
6. **Hard to read or use:** weak contrast, tiny text, cut-off or overlapping parts, or something clickable that is not a button or link.

## 2. Is it the best we can make of the examples?

Skip this part for a screen that only got other words, or where something was only taken away. It needs no examples.

`design/<feature>/references.md` says which examples were chosen from each source and what we take from them. Their pictures are attached,
with the source in their name. Hold our screen next to the example of **each source in turn**, so you judge it in as many ways as there are sources:

| Source | Ask |
|---|---|
| Screenrove, Mobbin | Is our screen at least as clear about what happened and what to do next? |
| Inspo | Is it as calm, readable and well spaced on a phone? |
| Awwwards | Is there at least one detail made with the same care? |

Reject it when an idea the notes promise to take is not there, or when our screen is clearly weaker than an example in what we wanted from it.
Reject a copy too: ideas come from the examples, the design is ours.

## 3. Does the movement help?

Only when there are pictures called `motion-<name>-<state>.png`. Each shows one state of an animation at six moments, from left to right.
Its files are in `design/<feature>/motion/`, and the `draw-animation` skill says what they must do. Reject it when:

- the drawing is weaker than the rest of the screen: rough shapes, parts in the wrong place, something cut off, or you have to guess what it is
- you can't say what the movement is for, or it draws attention away from what the user came to do
- a loop jumps (its first and last picture differ), a state looks the same as another, or something important only shows on hover
- the last picture of a state does not say everything on its own, because people who ask for less movement see only that one

## 4. Does it look AI-made?

Use the `unslop-anything` skill as a checklist only: its short list and `reference/web.md`. Skip its scores, its saved visits and its questions.
Our colours and cards in `design/tokens.css` are the brand, so they are not a reason to reject.

Approve it when none of this is true. Your own taste is not a reason to reject.

In the details, give one line per source: how our screen compares. Write each problem as its own point: what is wrong, where, and what would make it right.
Something small that is no reason to reject is a point too, a small one.
Open points about a drawing are yours to close, and nobody else can. Look in the file in `design/` itself, in every language: a built page that is right does not count.
