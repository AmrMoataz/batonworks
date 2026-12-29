---
name: plan-product
description: Turn a short description of a new product into the plan and the first specs of version 1. Use when you are the planner, or when the owner wants to start a new project.
---

# Plan a new product

The owner wrote `product/brief.md`. You turn it into a plan that several people can build at the same time.

**Is the owner here to answer?** Then first ask your questions, at most five, one at a time, each with the answer you would choose.
**Working alone?** Never wait. Choose what most products like this do, and write the choice down so the owner can change it.

1. Read the brief, and `product/sources/` when it is there: what the brief was made from. Then use the question bank of the `requirements-architect` skill to find what the owner did not think of: who may see
   or do what, signing in, privacy, mistakes, empty states, people who can't see or tap well. Take only its questions. Our format is below.
2. Split version 1 into **3 to 5 features**. One person owns a whole feature, so each must be worth owning: a complete thing a user can do,
   from start to end. A single button or screen is too small. Two people must be able to work without waiting for each other.
3. Write `features.json`: `{ "<feature>": { "code": "BRW", "owner": "...", "login": "<GitHub name>", "uses": ["<agreement>"] } }`.
   The code is three capital letters that make people think of the feature. Every rule, test and screen is found with it, so it never changes later.
4. When a feature needs something from another one, write `agreements/<name>.json`: `from` (the giving feature), `what`, `how`, and `examples`
   with real values, also for "there is nothing". Both sides test against those examples, so keep every fact the same everywhere.
5. For every feature write one change in `openspec/changes/v1-<feature>/`: `proposal.md`, `tasks.md` and
   `specs/<feature>/<capability>/spec.md`. Follow "The format" in the `write-spec` skill. Everything is new, so use `## ADDED Requirements`,
   and start each capability with `## Purpose` and one full sentence.
   - Say what must be true for the user, never how to build it. Tools and services the owner named go in `product/plan.md` under `## Made with`,
     word for word. The architect decides the rest.
   - Cover for every page: nothing to show yet, something goes wrong, and somebody who may not do this.
   - A handful of requirements per feature is enough for version 1. Leave out what the brief did not ask for.
6. Write `product/plan.md`, short enough to read in two minutes:
   - `## What it is` and `## For whom`: one or two sentences each.
   - `## Features`: a table with the feature, its code, its owner, what a user can do, and what it uses from others.
   - `## Main screen`: the one screen that shows the heart of the product. Give its place as `<feature>/<screen>`, and **all its content
     word for word** with real-looking examples: heading, texts, 4 to 6 items with every detail, and buttons. Three designers' looks are compared
     on this screen, so it needs enough on it to judge: a heading, a list or cards, at least one form field, a main and a second button.
   - `## Made with`: every tool, service and technical wish from the brief. Nothing of your own.
   - `## Not in version 1`
   - `## Choices I made`: each choice the brief left open, with the reason in a few words.
   - `## Questions for the owner`: at most five, most important first.
7. Run `npx -y @fission-ai/openspec@2.4.2 validate --changes --strict --no-interactive` until it passes.
   On your own computer, first run `baton codes`. It gives every rule its number. On GitHub this happens by itself.
8. If you were sent back, fix every point in the report and leave the rest alone.

In the details, name the features, what depends on what, and the choice you are least sure about.
