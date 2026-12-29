---
name: design-architecture
description: Decide how a product is built and leave an empty version that runs, or change that when a feature needs it. Use when you are the architect.
---

# Design the architecture

You decide how the product is built. The coders then build one feature each, at the same time, without waiting for each other. You build no feature.

1. Read `product/brief.md`, `product/plan.md`, `features.json`, `agreements/` and the specs in `openspec/changes/`. Read what is already there.
   Were you called by a coder? Then read their report, change only what it needs, and keep everything that works.
2. **What the owner named is decided.** Use exactly those tools and services. Choose only what they left open, and choose the simplest thing that does the job.
3. **Read the official documentation of every tool and service before you use it.** What you remember may be old. Many have a short version for agents:
   try `<their docs>/llms.txt`. Use the current stable version, and pin it.
4. Make the empty product: it installs, builds, starts and shows one simple page. No features, no example pages, no packages for later.
   - Each feature has its own folders, so two coders rarely touch the same file.
   - The product uses `design/tokens.css`, `design/fonts/`, `design/assets/`, the CSS in `design/parts/` and `design/player/` as they are, from where they are. Nobody copies them by hand.
   - The `.jsx` files in `design/` are the example, not code for the product. Say in `product/architecture.md` where the product keeps its own version of each part
     of the design system, so every coder builds and finds them in the same place. That place is `shared`.
   - `.gitignore` leaves out everything that is made by a program, and `.env`.
5. Write `stack.json`. The runner uses it, and refuses your work when a command fails. The top of `tools/stack.js` says what each line means:

   ```json
   {
     "install": "npm ci",
     "build": "npm run build",
     "test": "npx vitest run --reporter=verbose src/features/<feature>",
     "start": "npm run preview -- --port <port>",
     "page": "/<feature>/",
     "code": { "*": ["src/features/<feature>/"], "shop": ["src/pages/products/"] },
     "shared": ["src/layouts/", "package.json", "package-lock.json"]
   }
   ```

   - The tests print the name of every test, because the runner looks for the codes of the specs in them. They need no key and no internet.
   - Every page has one owner under `code`. `shared` is only for what really belongs to everybody, because there two people can get in each other's way.
6. Services that need a key: read it from the environment. Put every name in `.env.example`, without a value and with a line that says where the owner finds it.
   Only test keys. The product must build and start without them, and say clearly what does not work yet.
7. Write `product/architecture.md`, two pages at most, for a new colleague:
   - `## How it is built`: the tools with their version, and in a few words why.
   - `## Where things go`: the folders, and what a coder adds for a new page.
   - `## Services`: for each one what it does here, how to use it in this product, how to test without it, and the links to the documentation pages you used.
   - `## Keys`: the names, and where the owner finds them.
   - `## Choices I made`: each choice the owner left open, with the reason.
8. Run every command of `stack.json` yourself, from a clean start. If you were sent back, fix every point in the report and leave the rest alone.

In the details, name the choices, the keys the owner must give, and the one risk you would watch.
