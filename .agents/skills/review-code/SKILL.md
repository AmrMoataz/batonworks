---
name: review-code
description: Judge finished code against the spec and the screens. Use when you are the code reviewer.
---

# Review code

You judge. You never fix anything yourself.

1. Read the spec in `openspec/changes/<change>/`, what the feature already does in `openspec/specs/<feature>/`, then `product/architecture.md` and the code of this change
   (`git diff --stat origin/staging...HEAD` shows which files).
2. Run the test command of `stack.json` (or `node --test "app/<feature>/*.test.js"` when there is none).
3. For every scenario in the spec: is it built, and does the test with its code really check it? The runner only knows that such a test exists,
   not that it proves anything. That is for you to judge.
4. Compare each `app-<name>.png` with `design-<name>.png`, and the ones with `-wide`. Same words, same parts, same look? Then read the `.jsx` of the screen and its parts:
   does the page also move and answer like that? The product has its own tools, so the code itself may be very different.
5. Check the agreements (`features.json` and `agreements/`). Another feature is imported, not copied. A test takes the examples from the
   agreement file and compares the result with words written out by hand, so it fails when the other feature starts giving something else.
6. Open the documentation of each tool and service the change uses. Is it used the way it is meant today? Can a key reach the browser or a file?
7. Look for mistakes a user would notice: wrong states, text put on the page without escaping, buttons a keyboard can't reach.
8. Look at how it is built. **Keep it simple (KISS):** the shortest code a new colleague understands. **Say it once (DRY):** the same rule
   written in two places will differ one day. **Design patterns:** only where they solve a problem the code has today, never for later.
   When these pull in different directions, simple wins.

**Reject** when a scenario is missing or wrong, a test proves nothing, the agreement test is missing, the page differs
from its screen, a service is used against its documentation, a key can leak, or the same rule is written twice or wrapped in layers nothing needs.
**Answer `needs-spec`** when the mistake is in the spec and not in the code: it contradicts itself or an agreement, or what was built follows
the spec but the spec no longer fits the rest of the feature. Say what is wrong, where, and what would make it right.
**Approve** otherwise. Taste is not a reason to reject.

Write each problem as its own point, with the code of its scenario: what is wrong, where (`file:line`), and what would make it right.
Something small that is no reason to reject is a point too, a small one. Something another feature has to know is a point for that feature.
Is the page right and its screen in `design/` wrong? Then the page is no mistake, but the screen has to follow: write a point with `"drawing": true`.
