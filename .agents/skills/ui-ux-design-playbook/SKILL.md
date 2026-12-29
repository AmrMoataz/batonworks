---
name: "ui-ux-design-playbook"
description: "Practical UI/UX playbook for designing, building or reviewing any app, website, webshop, dashboard or system UI: process, hierarchy, type, color, spacing, depth, cards, layout, states, motion."
---

# UI/UX Design Playbook

A working method for designing interfaces that are easy to use and look professional. Use it whenever the person is designing, building, redesigning or reviewing a website, landing page, webshop, web app, dashboard, internal system or mobile UI.

The whole playbook rests on one idea: **design is solving users' problems, one at a time, starting with whatever hurts the experience most.** It is not art and not decoration. Every element, color, font and animation must have a job.

---

## 0. How to use this skill

- **Designing something new** → follow the Workflow (section 2) in order, then apply the matching Pattern guide (section 4) and finish with the Review checklist (section 7).
- **Reviewing or redesigning something existing** → look at it as a user first, list problems, order them worst-first, then fix one at a time using sections 3–5. Report findings worst-first, with a concrete fix for each.
- **Building in code** → start from the Starter tokens (section 6), never hard-code colors, sizes or spacing.
- Always state the decisions you made (font, accent color, spacing scale, layout) and why. A design without stated decisions drifts into defaults.

---

## 1. Core principles

1. **Solve the biggest user problem first.** Fix where things go before how they look.
2. **Don't make me think.** Users scan and click the first reasonable option. Make the right option the most obvious one. Follow conventions: buttons look like buttons, nav at top or side, cart top-right, search = magnifying glass, profile/settings bottom of sidebar.
3. **Simple ≠ minimal.** Simplicity is not element count. Sometimes users need more: context, labels, previews, help. Remove what adds nothing; add what helps the user at that moment.
4. **Emphasize by de-emphasizing.** Hierarchy comes from muting the competing elements, not only from making the important thing louder.
5. **Consistency beats cleverness.** Repeat the same type, colors, spacing, radius and components everywhere. Good design repeats itself.
6. **Premium = decisions, not defaults.** Generic pages are built from defaults. Replace each default with a choice made for this product.
7. **Originality is overrated.** Start from proven patterns in real shipped products and execute them better. Personal touches live in small doses: color, type, micro-interactions.
8. **Design first, build second.** Sketch the layout and how it responds before writing code.
9. **Ship, test with real users, iterate.** Version 1 will not be perfect.
10. **Design the screens nobody draws.** Every screen that loads data has five versions: loading, empty, error, overflow, loaded. Users will see every one of them, and loading always comes first. A design file shows the one perfect moment; production shows the other four.

---

## 2. Workflow

### Step 1 — Understand the job
- Who are the users, and what are the 3–5 questions or tasks they come here for?
- Define the main action of each screen (buy, sign up, check numbers, find a product…).
- Write a short user flow for one concrete persona (e.g. "David, 24, needs black Oxford shoes for an interview"): the shortest, most obvious path from landing to goal. Add search as a shortcut for users who don't want to click through.
- Use real content from the start, never lorem ipsum. Spacing and hierarchy depend on real content.

### Step 2 — Gather references
- Look at 3–5 real, shipped products solving the same problem (e.g. via Mobbin, competitors, top apps in the category). Note what they do well: context, empty states, filters, flows.
- Remix and improve; don't invent from a blank page.
- If a Mobbin connector or MCP is available, research before designing: pull the most relevant real screens or flows for this exact piece (hero, pricing, empty state, selected card, checkout), then write down the common patterns, what the best ones do differently and what everyone gets wrong. Build from that, not from a guess.

### Step 3 — Layout and placement
- Think in **boxes** (parent/child tree) and **rows and columns**. Responsive design is mostly moving boxes between rows and columns.
- Sketch desktop, tablet and phone. Decide how sidebars, tables and multi-column sections collapse.
- Place things where users need them (filters next to what they change, primary action where people expect it, usually right/bottom).
- Order by importance top to bottom.
- Start with the core function of the screen (often just a heading, an input and a button), not with the header or the overall shell. Design as little as possible around it, then add only what it needs.

### Step 4 — Define tokens (section 6)
Colors, type scale, spacing scale, radius, shadows as variables. Nothing hard-coded.

### Step 5 — Build with components
- A design system is just your repeating elements: buttons (primary + secondary), links, inputs, cards, sections, nav items.
- Most marketing sites are 2–4 section components reused with different content. Apps render dynamic data into the same card/row components.

### Step 6 — Hierarchy pass (section 3)
Start everything at base size, regular weight, muted. Then promote only what users look for first. Zoom out: does the important thing still stand out?

### Step 7 — Depth pass (section 3)
Layer shades, add shadows, remove borders that color already handles.

### Step 8 — Decision pass
Go element by element and ask: was this chosen for this product, or is it a default? Replace defaults (see Anti-patterns, section 8).

### Step 9 — States and expected features
Hover, focus, active, disabled, light/dark, responsive, plus the five versions of every data screen: loading, empty, error, overflow, loaded. Then break the design on purpose with real-world data: a missing value, a very long name, a huge number, a slow connection, a failed request, exactly one result. See section 5.

### Step 10 — Review and test
Run the Review checklist. Then a quick usability test: give a target user a task on your design and on a competitor's. Results settle arguments with bosses and clients.

---

## 3. Visual fundamentals

### Typography (the 20% that gives 80% of the result)
- Hierarchy tools: **size, weight, color (lightness)**. Spacing groups.
- Pick a **base size of 14px or 16px** (apps/dashboards often 14, content sites 16). Design almost everything at base. Go ±2px only when needed. Marketing headlines can use a larger type scale.
- De-emphasize secondary text by lowering lightness (e.g. muted text ≈ 60–75% lightness in dark mode) rather than shrinking everything.
- Headings: big + bold can be harsh; try big + medium weight.
- **Line height acts as built-in margin.** Smaller text needs proportionally larger line height (body ~1.5–1.6, large headings ~1.1–1.2).
- Use **rem** for font sizes so users' browser settings are respected.
- Tag for document structure, style for visual hierarchy: an H3 may be visually larger than an H2 if context demands.
- Fonts: one clean sans for UI (Inter, DM Sans, Work Sans, Source Sans 3, Lexend, Open Sans). For distinctive sites, give fonts jobs: one display face with character for headlines + one readable body face (+ a mono for code/data if relevant). Max 2–3 families.
- Don't center paragraphs or small text. Left-align by default.
- Numbers in tables: right-aligned, tabular figures.

### Color
- Three groups only: **neutrals** (most of the UI), **one brand/accent**, **semantic** (success, warning, error, info).
- Work in **OKLCH** (best, even steps) or **HSL**, never hex/RGB, so shades are simple lightness math.
- **Design in grayscale first, then add color only where it means something** (data, the primary action, things switched on). If everything is colored, color means nothing.
- Tint neutrals slightly toward the brand hue (very low chroma/saturation) for a cohesive feel.
- **Dark mode surfaces:** base ≈ 0–5% L, surface/cards ≈ 5–10%, raised/important ≈ 10–15%. Lighter = closer to the user = more important.
- **Text:** headings not pure white (≈ 95% L); body/secondary muted (≈ 70–75% L).
- **Light mode:** start by flipping (L → 100 − L), then fix by eye: the top/raised layer must be the lightest, the page the darkest. Name tokens by role (`--bg-dark`, `--bg`, `--bg-light`) so they work in both modes.
- Accents that read on dark (yellow, light tints) may fail on white; adjust per theme (e.g. yellow → blue). Check contrast (WCAG AA: 4.5:1 body text, 3:1 large text/UI).
- One accent, two at most. Ignore "color psychology"; ensure legibility.
- Don't rely on red/green alone for meaning: add arrows, icons, labels or shade.

### Spacing
- **Consistency first.** Even imperfect spacing looks fine if consistent.
- Scale in **0.25rem (4px) steps**. Everything divisible by 4.
- Spacing's job is **grouping and separating** (law of proximity):
  - closely related items: < 1rem (0.25–0.75rem)
  - padding inside cards/controls, gaps between buttons in a group: ~1rem
  - separating distinct groups/sections: 1.5–2rem (larger on marketing pages)
  - 0.5 / 1 / 2rem alone cover most cases
- **Inner spacing ≤ outer spacing.** The gap between a button's icon and label must be smaller than the button's padding; items inside a card closer than the card's padding.
- **Optical weight:** buttons and pills need horizontal padding ≈ 2–3× vertical padding.
- **Start generous, then reduce.** Too much space rarely hurts; too little does.
- Align equal-height rows; use grid for equal-width cards.
- Card gap ≈ card padding looks balanced. In a grid of image-plus-caption cards, the gap between rows must be clearly larger than the gap between an image and its own caption, and larger than the column gap (about double works), so each caption stays attached to its own image.
- **Radius is a brand choice, not a size rule.** Sharper reads serious, rounder reads friendly. Bigger cards do not get bigger corners. Pick one that fits the product and repeat it.
- **Nested radius:** inner radius = outer radius − padding gives an even gap, because both corners then share one center. It only works for small gaps: once padding is larger than the radius the result is zero or negative and the inner corners go square. Give it a floor: `border-radius: max(calc(var(--outer-r) - var(--pad)), 0.5rem)`. For large gaps the eye can't compare the two corners anyway, so 8 or 12px (or whatever looks right) is fine.
- **Pick radius and padding together; start with padding ≥ radius.** A large radius with small padding makes content poke out of the corner, because big corners eat into the space the content sits in.
- **Equal padding around text looks bigger on top.** Every line of text sits in a box taller than its letters, and that extra line height adds to the padding. `text-box: trim-both cap alphabetic` trims the line to the letters so all four sides look equal (Chromium and Safari today; ignored elsewhere, so treat it as an enhancement and retune the padding when you use it).
- Smoother, Apple-style corners: `corner-shape: squircle` on top of `border-radius` (Chromium only for now; falls back to normal round corners).

### Depth
- Create **3–4 shades** of the surface color and layer them: page darkest, cards lighter, important/interactive elements lightest.
- **Shadows:** combine a light inset highlight on top with a dark shadow below, and mix a short dark shadow with a longer soft one for realism. Keep small/medium/large variants.
- **Inset shadows recess** things (progress tracks, table wells, inputs).
- Once shades separate elements, **remove heavy borders**; keep at most a thin, subtle one.
- A subtle top-to-bottom gradient plus a lighter top border sells "light from above".
- In dark mode shadows are weak; rely on lighter surfaces for elevation.
- Average → good is cheap (depth, hierarchy, spacing). Good → S-tier is expensive. Get the cheap wins first.

---

## 4. Pattern guides

### Websites and landing pages
**Hero formula:** headline that answers "what problem do you solve for me?" → 2–3 sentence supporting paragraph → image/video/live demo of the actual product → one clear call to action. Two-column heroes adapt most easily.

**Sections after the hero:** each must have one purpose (explain, prove, compare, convert). Headlines should be specific offers or answers to common user questions, not slogans. Transparent features, benefits and pricing build trust.

**Premium in six steps** (to escape the generic/AI look):
1. A font with a job (personality matched to the product's truth: engineered grotesk for a tool, high-contrast serif for something warm/analog).
2. A layout that isn't dead-centered; give the page a real axis.
3. Grayscale + one accent you actually chose (often pulled from the product/brand).
4. Specific content: real copy, real outputs, real logos/integrations, real numbers. No generic slogans, fake logos or invented stats.
5. A signature centerpiece that **demonstrates the product** (live demo, interactive preview), not a decorative illustration.
6. Craft carried down the whole page: varied layouts (e.g. bento), purposeful motion where every animation shows something true.

**Website vs web app:** marketing sites lean on content, imagery and flair; web apps lean on simplicity, consistency and function.

### Web apps and dashboards
1. **Placement first:** content users came for at the top; filters beside the data they affect.
2. **Consistent type and radius, gray-first UI.** Style native controls (no browser-default selects/checkboxes). Same radius for controls, larger for cards.
3. **Numbers need context:** KPI cards with change vs previous period, direction arrow, maybe sparkline. Big number is the most prominent; everything around it muted.
4. **Charts answer a question in one second:** axis with soft grid lines, tooltip with exact value, comparison series (dashed/gray previous period), a title phrased as the question. Pick the right chart (line = trend over time, bar = compare categories, table = exact values) instead of offering a chart-type picker. Data gets the color; comparison gets gray.
5. **Cut duplicate controls; make them live and correct.** No Apply button if updates can be live. Toggle for on/off, checkboxes for multi-select, radio/segmented for single choice, labeled slider for trade-offs. Global filters (date range, workspace) in one place; local filters next to their chart.
6. **Add what pro apps have:** hover states on everything clickable incl. table rows, right-aligned numbers, nav icons + labels, breadcrumbs, search, workspace switcher, profile + settings at sidebar bottom, recognizable logos/avatars, light/dark mode (or follow system).

**Dashboard layout:** header (breadcrumbs, date range, search, theme) → KPI row → one hero chart (the #1 question) → secondary charts grouped by topic → tables last, side by side. If there are many charts, prioritize; move the rest behind tabs or drill-down pages.

### Webshops / e-commerce
- Homepage says what you sell within seconds and offers a direct path into products (top categories with product photos, prominent search).
- **Cart icon (with count) and account link top-right**, always visible.
- Product cards show what buyers compare: image, clear distinct name, key attributes (size/volume/variant/spec), price or "from X" or "price on request", and one clear action. Don't repeat the category label on every card inside its own category.
- Filters + sorting for any category with more than ~10 products, based on attributes buyers actually choose by.
- Product page: image carousel → name + price → key rating → variant selectors → delivery estimate → primary action (one emphasized button, secondary de-emphasized) → scannable spec table → description → downloads (data sheets, manuals, safety sheets where relevant) → related products.
- Don't force login to buy; offer guest checkout. Show delivery cost/time and return policy early.
- Right before a click users get nervous. Find the worry and answer it right beside the button: "You won't be charged yet", the total including taxes and fees, "Cancel anytime" on a pricing card, "No card needed" on a sign-up form. It costs one line of text.
- On long product or booking pages, make the buy/booking box sticky so the button is right there the moment the user decides.
- Don't show empty counters that hurt trust ("Reviews (0)", a zero-star rating). Tell the truth in a useful way instead: label it "New", or invite the first review.
- B2B: price incl./excl. VAT toggle, quote requests, bulk sizes, approvals/certifications as tags, company details (phone, email, VAT/CVR number) in the footer.

### Cards
A card is everything about one thing, grouped together. Test: move the chunk to another page. If it still makes sense on its own, it is a card. A border, a different shade or a shadow does not make something a card (a dropdown menu has all three and means nothing elsewhere).

1. **If a card needs its box to hold together, fix the layout first.** A box makes anything look organized. A list of same-size labels with equal gaps is still a mess inside a border. Get hierarchy, alignment and spacing right, then decide whether the box is even needed.
2. **Use the strongest card for the most interactive element.** The thing users actually operate (booking form, checkout box, composer) gets the lighter shade and the shadow so it pops. Supporting info gets a thin border at most, only to separate it.
3. **Pick radius and padding together** (rules in Spacing): padding at least as big as the radius, nested radius with a floor.
4. **Find what users are worried about and answer it beside the button** (see Webshops).
5. **For every field on a browse card, ask: would someone still click without this?** If yes, delete it. A browse card is not the detail page shrunk down; nobody reads all of it while comparing six others.
6. **A card won't upgrade a design by itself.** Inside it the usual work remains: emphasize the one thing users want to know, give that number context, line things up in columns, show progress as a line, then add depth and corners.
7. **Picking with the eyes → cards. Comparing numbers or reading names → rows.** Ask what the user is doing right now. Photos, covers and thumbnails sell in a grid; prices, flights, search results and song titles compare faster down a column, even if it looks plainer. The same items can be a grid when browsing and rows when searching, or both on one page (albums as cards, songs as rows).

**Card details that separate pro from amateur:**
- Media cards: no padding around the image, padding only on the text. An image already has its own edge, so the box can often go completely, which leaves more room for text and still reads as a card.
- Let content shrink gracefully; always show a placeholder when an image is missing or still loading.
- Icons sitting on photos (bookmark, heart, close): dark fill with a light edge or the reverse, or a solid circle behind them, so they survive both the brightest and the darkest image.
- Whole card clickable plus a button on it: a button cannot live inside a link. Make the link cover the card and place the button on top of it as a sibling, not inside.
- Choice cards (pricing, plans): a filled button on one card gives the obvious next step, a colored border marks it as the chosen one, a lighter shade lifts it. The decision is half made before a word is read.
- Cards with unequal content: `margin-top: auto` pushes each button to the bottom of its card. When content also sits below the button, that can't help; use `subgrid` so all cards share the same rows and titles, prices, buttons and features line up.
- A row of equal cards gives no starting point. Make one bigger and it says "read me first". Bigger cards can also change their own layout with the room they get (container queries).

### Forms, lists and dense information
- Group related fields; label clearly; use the right input type and `inputmode` for mobile keyboards.
- **Validation timing:** leave users alone while they type and check a field when they leave it. A field that is red before a single keystroke is a hostile pattern. Once an error shows, clear it the moment it is fixed so users know they got it right.
- **Errors are never color alone:** add an icon and a message at the field. Check by imagining the color switched off: can you still tell which field is wrong? About 1 in 12 men is colorblind.
- **Submitting:** the button keeps its width (no jump), shows a spinner inside so users know the click landed, and ignores further clicks until the server answers. Otherwise an impatient user creates three records.
- **Failed save:** keep everything the user typed, show the error at the top of the form, and make trying again one click. A form that clears itself loses the user.
- For walls of text (tickets, receipts, profiles): make everything one muted style, then promote only the items users need first; drop labels when the value is self-explanatory; group into separate pockets with spacing; color-code status only where people already expect it.
- Search results: show snippets/previews and breadcrumbs, not bare titles. Never just "0 results" for a typo; suggest alternatives.

---

## 5. States, interaction and motion

**Every interactive element needs:** hover (pointer devices only, wrap in `@media (hover: hover)`), focus-visible, active, disabled. Clickable text is underlined or clearly styled; use `text-underline-offset` for readability.

**The five versions of every data screen:** loading, empty, error, overflow, loaded. Design all five.
- **Loading**
  - Keep the page and swap only the box that holds the data. Sidebar, title, search and labels are already known; replacing the whole page with a spinner leaves users not knowing where they are.
  - Fast requests: wait about half a second before showing any spinner (the data usually arrives first), and once a spinner shows keep it up at least ~200ms. A spinner that blinks on and off looks broken.
  - Long work (first sync, import, report): tell users what it is doing and how far along it is. Ten seconds of bare spinner reads as a frozen app.
  - Skeletons: build them from the real content, with the same card size, row height and columns, so nothing jumps when the data lands (layout shift). A few generic gray bars are not a skeleton. Don't gray out what is already on the page.
  - Refreshing: keep the old rows on screen, faded, until the new ones come in. Going back to a skeleton takes away something the user already had.
  - Optimistic updates: for actions that almost never fail (tick a checkbox, mark as paid, like), show the result right away and save in the background; if it does fail, undo it and tell the user. Never for payments or deletes.
  - In code, start data as `null`, not `[]`. `null` means still loading (show the skeleton); an empty array means the server really said zero. Starting with `[]` tells every returning user they have nothing, right before their data pops in. When a request fails, don't set `[]` either, or the lie stays on screen.
- **Empty** has three different causes, and each needs its own message:
  - First use: a short headline (3–4 words), one sentence on what goes here and how it gets here, and one button that does exactly that (e.g. "Send your first invoice").
  - No results: show what they searched for and a button that clears it; suggest alternatives for typos.
  - All done: say so, and let it feel good.
- **Error**
  - Say what failed in plain words and whose fault it is, so users know it wasn't them. "Something went wrong" answers nothing. Put it next to where it happened.
  - Always give a way out: a Try again button first; if retrying doesn't help, an error ID with a copy button so nobody retypes a long code into a support chat.
  - Only break the box that actually broke. If one chart's request fails, the price and details that loaded fine stay on screen.
  - Partial failure: say how much failed ("1 of 5 accounts didn't sync"), not "Sync failed", and put the fix on that item (its own Reconnect button). Add a small persistent warning on the item itself, because a toast goes away when closed and the problem doesn't.
- **Overflow and imperfect data.** In a design file names are short and every row is complete; real data is neither.
  - Missing value: show a fallback (the category's icon, "Not set"), never `undefined`, `NaN` or `null` on screen. Totals add up only the values that exist.
  - Huge numbers: exact below a thousand, rounded/compact above (1.2K, 3.4M), so one balance can't squeeze the name next to it down to nothing.
  - Long text: let it wrap to two lines, then cut it. Strings with no spaces (domains, URLs, IDs) need `overflow-wrap: anywhere` or they run straight out of the panel. An ellipsis inside a flex row does nothing until the text's box has `min-width: 0`.
  - Counts: zero, one and many each get their own words ("No results", "1 result", "12 results"), never "1 results".
- **Loaded / success:** confirm the action (e.g. cart count pulses when an item is added).

**Motion:**
- Every animation needs a job (show cause and effect, guide attention, confirm an action). Decorative motion is noise.
- Basics: `transition` for state changes (~150–300ms), `@keyframes` + `animation` for sequences. Ease-out for things entering, ease-in for leaving; a custom `cubic-bezier` with slight overshoot adds physical weight.
- Timing matters: chain delays so related animations finish in a logical order (e.g. update the cart count when the flying item lands).
- Useful patterns: sliding active-tab highlight (measured with JS, moved with CSS transition), shine sweep on primary buttons, 3D card flip (`perspective`, `transform-style: preserve-3d`, `backface-visibility: hidden`), SVG line drawing (`pathLength="1"`, animate `stroke-dashoffset` 1 → 0), motion along a path (`offset-path` / SVG `animateMotion`). Shape morphing needs equal point counts (fix with shapeshifter.design).
- Trigger animations from real buttons for accessibility; respect `prefers-reduced-motion`.

**Handy native features:** `<dialog>` + `showModal()` for modals, `<details>/<summary>` for disclosure, `<progress>`/`<meter>`, `<datalist>` for autocomplete, `inert` for disabling regions, `aspect-ratio` for media, `<picture>` + WebP for responsive images, inline SVG icons, scroll-snap, `clamp()` for fluid type.

---

## 6. Starter tokens (CSS)

Adjust hue (`--h`) and chroma (`--c`) to the brand; keep lightness steps. Dark is default here; swap if the product is light-first.

```css
:root {
  --h: 264;          /* brand hue */
  --c: 0.01;         /* neutral tint; keep tiny */

  /* surfaces: dark → light = back → front */
  --bg-dark:  oklch(0.13 var(--c) var(--h));
  --bg:       oklch(0.18 var(--c) var(--h));
  --bg-light: oklch(0.23 var(--c) var(--h));

  --text:       oklch(0.96 var(--c) var(--h));
  --text-muted: oklch(0.76 var(--c) var(--h));
  --border:     oklch(0.30 var(--c) var(--h));
  --highlight:  oklch(0.40 var(--c) var(--h)); /* top edge of raised elements */

  --accent:       oklch(0.75 0.14 var(--h));
  --accent-hover: oklch(0.82 0.14 var(--h));
  --success: oklch(0.72 0.15 150);
  --warning: oklch(0.80 0.15 85);
  --danger:  oklch(0.68 0.18 25);

  --gradient: linear-gradient(to bottom, var(--bg-light), var(--bg));

  --shadow-s: inset 0 1px 0 oklch(1 0 0 / 0.08),
              0 1px 2px oklch(0 0 0 / 0.30), 0 2px 4px oklch(0 0 0 / 0.15);
  --shadow-m: inset 0 1px 0 oklch(1 0 0 / 0.08),
              0 2px 4px oklch(0 0 0 / 0.30), 0 6px 12px oklch(0 0 0 / 0.15);
  --shadow-l: inset 0 1px 0 oklch(1 0 0 / 0.08),
              0 4px 8px oklch(0 0 0 / 0.30), 0 16px 32px oklch(0 0 0 / 0.15);

  /* type: base 1rem (16px) or 0.875rem (14px) */
  --font-ui: "Inter", system-ui, sans-serif;
  --fs-sm: 0.875rem;  --lh-sm: 1.6;
  --fs-base: 1rem;    --lh-base: 1.55;
  --fs-lg: 1.125rem;  --lh-lg: 1.45;
  --fs-xl: 1.5rem;    --lh-xl: 1.25;
  --fs-display: clamp(2rem, 4vw + 1rem, 3.5rem); --lh-display: 1.1;

  /* spacing: 0.25rem steps */
  --s-1: 0.25rem; --s-2: 0.5rem; --s-3: 0.75rem; --s-4: 1rem;
  --s-6: 1.5rem;  --s-8: 2rem;   --s-12: 3rem;  --s-16: 4rem;

  --radius-control: 0.5rem;
  --radius-card: 1rem;
  --t-fast: 150ms ease-out;
  --t: 250ms cubic-bezier(.2, .8, .2, 1);
}

@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --bg-dark:  oklch(0.92 var(--c) var(--h));
    --bg:       oklch(0.96 var(--c) var(--h));
    --bg-light: oklch(1 0 0);
    --text:       oklch(0.20 var(--c) var(--h));
    --text-muted: oklch(0.45 var(--c) var(--h));
    --border:     oklch(0.88 var(--c) var(--h));
    --highlight:  oklch(1 0 0);
    --accent:       oklch(0.52 0.16 var(--h));
    --accent-hover: oklch(0.46 0.16 var(--h));
    --shadow-s: 0 1px 2px oklch(0 0 0 / 0.08), 0 2px 4px oklch(0 0 0 / 0.05);
    --shadow-m: 0 2px 4px oklch(0 0 0 / 0.08), 0 6px 12px oklch(0 0 0 / 0.06);
    --shadow-l: 0 4px 8px oklch(0 0 0 / 0.08), 0 16px 32px oklch(0 0 0 / 0.08);
  }
}

*, *::before, *::after { box-sizing: border-box; margin: 0; }
body { background: var(--bg-dark); color: var(--text);
       font: var(--fs-base)/var(--lh-base) var(--font-ui); }
.card { background: var(--bg); border: 1px solid var(--border);
        border-top-color: var(--highlight); border-radius: var(--radius-card);
        padding: var(--s-4); box-shadow: var(--shadow-s); }
.btn { padding: var(--s-2) var(--s-4); border-radius: var(--radius-control);
       transition: background var(--t-fast); }
.btn-primary { background: var(--accent); color: var(--bg-dark); }
@media (hover: hover) { .btn-primary:hover { background: var(--accent-hover); } }
.grid-cards { display: grid; gap: var(--s-4);
  grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
```

Layout defaults: Flexbox for flexible arrangements (`flex: 1 1 auto` for items that should grow), Grid for strict structures and equal card grids. Sticky elements inside a flex parent need `align-self: flex-start`. Put media queries after base styles. Use descriptive class names. On small screens let the sidebar overlay the content (absolute/fixed, parent `position: relative`) instead of pushing the layout around.

**Robustness helpers** (cards, overflow, sending states):

```css
/* text that must not break the layout */
.truncate  { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.clamp-2   { display: -webkit-box; -webkit-box-orient: vertical;
             -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.break-any { overflow-wrap: anywhere; }   /* domains, URLs, IDs with no spaces */
.min-0     { min-width: 0; }              /* on the flex/grid child, so ellipsis works */

/* nested radius with a floor */
.card > .inner { border-radius: max(calc(var(--radius-card) - var(--s-4)), var(--radius-control)); }

/* optical padding and smooth corners: enhancements, ignored where unsupported */
.trim { text-box: trim-both cap alphabetic; }
@supports (corner-shape: squircle) { .card { corner-shape: squircle; } }

/* cards whose rows line up (e.g. title / price / button / features) */
.plans { display: grid; gap: var(--s-4);
         grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); }
.plans > .card { display: grid; grid-template-rows: subgrid; grid-row: span 4; }

/* whole card clickable, with a real button on top of it */
.card-click { position: relative; }
.card-click > a.cover::after { content: ""; position: absolute; inset: 0; }
.card-click > button { position: relative; z-index: 1; }

/* button while sending: same width, spinner inside, no extra clicks */
.btn[aria-busy="true"] { position: relative; pointer-events: none; }
.btn[aria-busy="true"] > .label { visibility: hidden; }
.btn[aria-busy="true"]::after { content: ""; position: absolute; inset: 0; margin: auto;
  width: 1em; height: 1em; border: 2px solid currentColor; border-right-color: transparent;
  border-radius: 50%; animation: spin 0.6s linear infinite; }
@keyframes spin { to { rotate: 1turn; } }

/* sticky action card on long detail pages */
.sticky-card { position: sticky; top: var(--s-6); align-self: flex-start; }
```

```js
// null = still loading, [] = the server said zero, error = the request failed
let state = { data: null, error: null };

// compact numbers above 1,000; zero / one / many get their own words
const compact = n => Math.abs(n) < 1000 ? n.toLocaleString()
  : new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
const results = n => n === 0 ? "No results" : n === 1 ? "1 result" : `${compact(n)} results`;

// spinner that never blinks: wait 500ms before showing, then keep it at least 200ms
```

---

## 7. Review checklist

Score each item ✅ / ⚠️ / ❌ and fix ❌ items worst-first.

**Clarity**
- [ ] Within 5 seconds a new user knows what this is and what to do next.
- [ ] One obvious primary action per screen; secondary actions visibly weaker.
- [ ] Conventions respected (nav, cart, search, profile, button looks).
- [ ] Text is scannable: headings, short paragraphs, bullets, no walls of text.

**Hierarchy and type**
- [ ] The most important element stands out when zoomed out.
- [ ] One base font size; hierarchy via size, weight, lightness.
- [ ] Line height suits each size; no centered paragraphs.

**Color**
- [ ] Gray-first UI; accent used only for meaning (primary action, data, active state).
- [ ] One accent (two max); no rainbow, no default purple gradient.
- [ ] Contrast passes WCAG AA in both themes; meaning not carried by color alone.

**Spacing and layout**
- [ ] Spacing from the scale, used consistently.
- [ ] Related items grouped tightly; groups separated clearly; inner ≤ outer spacing.
- [ ] Button padding optically balanced (horizontal > vertical).
- [ ] Works on phone, tablet, desktop and wide screens.

**Depth and consistency**
- [ ] Surfaces layered by shade; shadows consistent; no heavy borders where shade suffices.
- [ ] Same radius, control styles and component patterns everywhere; no browser-default controls.
- [ ] Cards hold together without their box; the strongest card treatment sits on the most interactive element; padding ≥ radius.
- [ ] Grid of cards where users pick by eye, rows where they compare numbers or read names.

**Content**
- [ ] Copy is specific to this product; no generic slogans, fake logos or invented stats.
- [ ] Numbers have context; charts answer a question in one second.
- [ ] Images are real and relevant (product, team, output), optimized (WebP, sized).

**States and polish**
- [ ] Hover/focus/active/disabled on every interactive element.
- [ ] Every data screen has all five versions: loading, empty, error, overflow, loaded.
- [ ] Loading keeps the page chrome, skeletons match the real layout (no layout shift), spinners don't blink.
- [ ] First-use, no-results and all-done empty states each say something different and useful.
- [ ] Errors say what failed and whose fault, offer Try again, and break only the box that broke.
- [ ] Survives ugly data: missing values, very long names, unbroken strings, huge numbers, exactly one item.
- [ ] Forms: no errors before typing, input kept on failure, submit can't fire twice, errors not color-only.
- [ ] The user's last worry is answered next to the primary button.
- [ ] Light/dark (or follows system); motion has a purpose and respects reduced-motion.

---

## 8. Anti-patterns (the "defaults" to replace)

- Indigo-to-purple gradient backgrounds.
- Dead-centered hero with a vague headline ("Ship faster than ever", "Everything you need").
- Three feature cards with emoji or generic icons and abstract words (Quality / Flexibility / Reliability).
- Grey rows of fake partner logos; made-up big-number stats.
- Stock photos that could be on any website (handshakes, seedlings in hands, people pointing at laptops).
- Every element bordered and boxed; mismatched corner radii; three-plus button styles.
- Color everywhere so nothing stands out; red/green as the only signal.
- Many font sizes with no system; everything bold; pure white text on pure black.
- Hidden essentials (cart, account, settings) inside menus.
- Blank "No data" screens, bare spinners, "0 results" with no suggestions.
- Redundant controls and Apply buttons where live updates are possible.
- Animations that only decorate.
- A box around everything as the fix for a messy layout.
- The detail page shrunk into a browse card; a card grid where users need to compare numbers.
- Same radius on a card and the card inside it; big radius with tiny padding.
- Full-page spinner that hides the sidebar and title; generic gray-bar skeletons that jump when content loads.
- One "No data" message for first use, no results and all done.
- "Something went wrong" with no cause and no way out; a whole panel turned into an error because one request failed.
- Fields marked red before the user has typed; forms that clear themselves when a save fails; buttons that can be clicked three times.
- `undefined`, `NaN` or "1 results" on screen; long names pushing prices and buttons out of the card.

---

## 9. Mindset

- Start doing; learn what you need while building (just-in-time, not just-in-case).
- Use AI as a co-pilot, not an autopilot: understand what it produces. When AI writes the code, taste and decisions are what make the work yours.
- Don't chase originality. Combine proven patterns well, for this audience.
- Step away from a hard design problem, then return; fresh ideas come after a break.
- Don't fall in love with a design; test it, and finish something.