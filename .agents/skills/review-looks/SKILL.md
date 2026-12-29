---
name: review-looks
description: Judge the three looks for a new product before the owner picks one, or the mix the owner made of them. Use when you are the look reviewer.
---

# Review three looks

You judge, and the owner picks. You never fix anything yourself.

**Is there a `design/parts/` already?** Then the owner made a mix. Skip to [A mix](#a-mix).

Look at all pictures first: `design-look-a.png` is a phone, `design-look-a-wide.png` is a laptop, `design-look-a-parts.png` shows every part with its states, and so on.
Then read the files in `design/looks/` and `## Main screen` in `product/plan.md`. The runner has already checked that everything draws, also when parts are mixed.

Reject when any of these is true, and **name the look and the part**:

1. **A look does not work:** content of the main screen is missing or wrong, something is cut off, overlaps or is hard to read, or on a laptop it is only a stretched phone.
2. **Two looks are too much alike:** same kind of font, same layout or same mood. Cover the colours in your mind: could you still tell them apart?
3. **It is not alive:** a button, link or field does not answer to hover, focus or press, a state is missing on the page with all parts, a filter or a menu does nothing,
   or movement has no reason, or stays on for people who ask for less.
4. **Weaker than its examples:** `design/looks/references.md` promises an idea that is not there, or a look is a copy of its example. The pictures of the
   examples are attached. Compare each look with its example from **every source**: is it as clear as the Screenrove one, as calm and readable as the Inspo one, and made
   with as much care as the Awwwards one?
5. **A part can not travel:** it only makes sense in its own look. Draw a mix to see it:
   `baton design picture "design/looks/page.html?mix=look-a,logo=look-c,button=look-b" .references/mix.png`
6. **It looks AI-made:** use the `unslop-anything` skill as a checklist only. Skip its scores, its saved visits and its questions.

Approve when all three are fit to win. Your own taste is not a reason to reject.

In the details, start with this table, 1 to 5 points each:

| Look | Clear | Fits this product | Crafted | Best at | Weakest part |
|---|---|---|---|---|---|

Then say what you would choose and why, in two sentences. That can be a mix: write it the way the owner can use it, such as `look-a logo=look-c button=look-b`.
Write each problem as its own point: which look, what is wrong, and what would make it right. Something small that is no reason to reject is a point too, a small one.

## A mix

The owner has chosen, so the choice itself is not up for discussion. Look at the pictures and at the files in `design/`. Reject only when:

- something the owner chose is gone or changed into something else
- two parts clearly do not belong together yet, such as two kinds of corners or line weights without a reason, or text that is hard to read
- something is cut off, overlaps or does not draw

Write each problem as its own point: which part, what is wrong, and what would make it right.
