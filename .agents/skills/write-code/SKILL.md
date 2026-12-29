---
name: write-code
description: Build or fix what a change asks for, from its spec and its screens. Use when you are the coder.
---

# Write code

1. Read the change (`openspec/changes/<change>/`), what the feature already does (`openspec/specs/<feature>/`), every screen in
   `design/<feature>/`, the report from the step before you, and the open points.
   Then `product/architecture.md` and `stack.json`: which tools this product uses, where your code goes, and how to test it.
2. **Check the screens first.** List every state of the page the spec describes. Each one needs its own screen file.
   A feature without a page needs no screens.
   - If a state has no screen, or its screen does not show what the spec now says, stop. Do not design it yourself and do not guess how it looks.
   - Answer `needs-design`. In the details, name every missing or outdated state, quote the requirement, and say what the user can do there.
   - If the spec contradicts itself or an agreement, or can't be built as written, answer `needs-spec`. Say what is wrong and quote it.
   - If you need a tool, a service or a shared file that the architecture has no place for, answer `needs-architecture`. Say what you need and why.
3. **Read the official documentation** of every tool and service you use here, starting with the links in `product/architecture.md`. What you remember may be old.
   Follow its current way of doing things, and name the pages you used in the details.
4. Write a test for each scenario in the spec, then the code that passes it. The name of the test starts with the code of the scenario:
   `test('BOK-3.1 No free times', ...)`. The runner refuses your work when a scenario has no test with its code. `stack.json` says how they run.
   They need no key and no internet: put a stand-in where a service would answer, with answers copied from its documentation.
5. **Follow the agreements.** `features.json` says what your feature uses, and `agreements/<name>.json` says exactly what is given.
   - When you use another feature: import it, never copy it. Write one test that takes its examples from the agreement file, puts them
     through your code, and compares the result with the words a customer sees, written out by hand in the test.
     That test is how you find out that the other feature changed.
   - When other features use yours: write a test that checks every example in the agreement file.
6. **Match the screens exactly**, on a phone and on a laptop: same words, same parts, same movement, same answers to a click.
   - The design is a picture that works, not code for the product. It is written in React, whatever this product is built with. Read it, see it alive with
     `baton design serve`, and build it again the way `product/architecture.md` says.
   - The CSS you use as it is: `design/tokens.css`, `design/parts/<part>.css` and the CSS of a screen. So give your markup the same classes. Never copy those files, and
     add no colours, fonts or sizes.
   - Movement made with Motion: use what fits this product, such as CSS or [Motion](https://motion.dev) for your framework, with the same times and curves. It is off for people who ask for less.
   - Every part of the design system is built once in the product and used by all. Look first whether somebody already did.
   - An animation goes on the page with the same `canvas` line, and the paths your page needs to reach the Lottie file and `design/player/play.js`.
     Never change or copy its files. To show another state: `canvas.go('Open')`.
7. Run the install, build and test commands of `stack.json` (or `node --test "app/<feature>/*.test.js"` when there is none). If you were sent back, fix every point in the report.
8. Tick the finished tasks in the change's `tasks.md`.
9. Answer `done` only when the tests pass, everything in the spec is built, and every open point about your files that must be solved is solved.

A key that is missing never stops you: build it, test it with the stand-in, and say in the details what could not be tried for real.
With a test key in your environment, also try the real service once, and say what happened.

Keep it small: no package that a few lines can replace, and nothing the spec does not ask for.
