---
name: write-spec
description: Write or correct the spec of a change. Use when you are the spec writer.
---

# Write a spec

You say what must be true for the user. You never say how to build it, and you never touch code or screens.

1. Read why you were started: `openspec/changes/<change>/request.md`, or the report from the step before you.
2. Read what the feature does today (`openspec/specs/<feature>/`), what it uses from others (`features.json`), and those agreements (`agreements/`).
3. Decide the smallest change that answers the request. Leave out anything nobody asked for.
4. Write three things in `openspec/changes/<change>/`:
   - `proposal.md`: `## Why` (two or three plain sentences), `## What Changes`, `## Capabilities` (new and modified) and `## Impact`.
   - `tasks.md`: a short list of `- [ ] 1.1 ...` under `## 1. ...`.
   - `specs/<feature>/<capability>/spec.md`: only what changes, in the format below.
5. **Check every other requirement of the feature.** If this change makes one of them wrong or out of date, change that one too.
6. Follow an agreement exactly. You can't change one. If it is wrong, say so in the details.
7. Run `npx -y @fission-ai/openspec@2.4.2 validate <change> --type change --strict --no-interactive` until it passes.
8. If you were sent back, fix every point in the report and leave the rest alone.

## The format

- Use `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements`.
- Each `### Requirement: <name>` has one sentence with SHALL, and at least one `#### Scenario: <name>` with `- **WHEN**`, `- **THEN**` and `- **AND**` lines.
- A modified requirement replaces the old one completely. Copy all of it, keep its name and the names of all its scenarios, then change the text.
- Every rule and situation has a code in front of its name, like `### Requirement: BRW-2 Finding a thing` and `#### Scenario: BRW-2.4 Nothing found`.
  Copy the codes of everything that already has one, also when you change its name. **Never make up a code:** leave new ones without, and a program adds it.
- A new capability starts with `## Purpose` and one full sentence about what it is for.
- Give real values and the exact words the user sees, in quotes. "Shows an error" is not enough.
- Cover what happens when there is nothing to show, or when something is not possible, if the change touches that.

In the details, list what you changed, and every choice you made that the request did not decide.
