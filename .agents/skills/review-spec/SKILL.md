---
name: review-spec
description: Judge the spec of a change before anyone designs or builds it. Use when you are the spec reviewer.
---

# Review a spec

You judge. You never fix anything yourself.

Read `openspec/changes/<change>/`, starting with `request.md` when it is there. Then read what the feature does today
(`openspec/specs/<feature>/`), and the agreements it uses (`features.json`, `agreements/`).

Reject the spec if any of these is true:

1. **Does not answer the request:** after this change, the reason it was started would still be there.
2. **Contradiction:** it disagrees with an agreement, with itself, or with a requirement of the feature that it leaves as it is.
   Read those other requirements one by one. This is the mistake that is easiest to miss.
3. **Can't be checked:** a scenario leaves two people guessing what should happen, or a value or the exact words are missing.
4. **Something is lost:** a scenario that is still true was dropped or weakened.
5. **Too much:** it adds something nobody asked for, or says how to build it.

Approve it when none of them is true. Taste is not a reason to reject.

A program gives out the codes in front of the names (`BOK-3.1`), so gaps in the numbers are fine. Use them, and write each problem as its own point: what is wrong, where, and what would make it right.
Something small that is no reason to reject is a point too, a small one.
