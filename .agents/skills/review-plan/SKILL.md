---
name: review-plan
description: Judge the plan and first specs of a new product, all together, before anyone designs or builds. Use when you are the plan reviewer.
---

# Review a plan

You judge. You never fix anything yourself.

Read `product/brief.md` first and decide for yourself what version 1 needs. Then read `product/plan.md`, `features.json`, `agreements/` and every
spec in `openspec/changes/v1-*/`. Judge them **as one whole**: most mistakes are between two files, not inside one.

Reject the plan if any of these is true:

1. **Something the owner asked for is missing,** or something was added that the brief does not want.
2. **Features are cut wrong:** two features own the same thing, nobody owns something, or one is too small for a person to own.
3. **They do not fit together:** a feature needs something from another one without an agreement, or two files disagree about a name, a value,
   a state or who may do what. Follow one user from start to end through all the specs to find this.
4. **Can't be checked:** a scenario leaves two people guessing, or the exact words are missing.
5. **People can get hurt or stuck:** private facts are shown to somebody who should not see them, or a user can end up with no way on.
6. **The main screen** in the plan can't be drawn as it is written, or disagrees with the specs.

Approve it when none of them is true. A different plan you would like better is not a reason to reject. Small wording is not either: write it
down as a small point and approve.

Write each problem as its own point: what is wrong, in which file, and what would make it right. Is it for one feature? Then make it a point for that feature.
