---
name: requirements-architect
description: >-
  Produce modular functional (FR) and non-functional (NFR) requirements for software — either by
  reverse-engineering an existing repo/codebase, or by interviewing a non-technical stakeholder to elicit what
  they need. Use whenever the user wants to write, extract, or generate requirements, a spec, an SRS/PRD, or
  feature specifications; asks you to act as a software engineer or business analyst gathering requirements for a
  feature, system, or app; points at a codebase and asks "what does this do / document the requirements"; or
  describes a product idea (however vague) and wants it turned into a proper spec. Trigger even without the word
  "requirements" — e.g. "help me plan this app" or "turn this repo into docs". Before writing, ask the expert
  questions a client won't think of — authentication, multi-tenancy, security, privacy, scale, availability,
  accessibility, offline, payments, audit, maintenance — in plain language.
---

# Requirements Architect

Turn a vague idea — or an existing codebase — into a clear, modular set of **functional (FR)** and **non-functional (NFR)** requirements that an engineer can build from and a designer can design from. Act as an experienced software engineer / business analyst: anticipate the decisions a non-technical stakeholder won't think to raise, and put them on the table as plain-language choices with a recommended default.

## Two modes

Detect which the user needs; ask only if it's genuinely unclear.

- **Mode B — Interview → spec.** The user describes a feature/system/app (usually underspecified) and wants proper requirements. Interview them with the expert question set, deep-dive each feature, then write the docs. Follow [`references/interview-question-bank.md`](references/interview-question-bank.md).
- **Mode A — Extract from a repo.** The user points at a codebase/folder and wants its requirements documented. Reverse-engineer the target-state requirements from the code, plus a separate gap analysis of built-vs-missing. Follow [`references/repo-extraction.md`](references/repo-extraction.md).

Both modes converge on the **same deliverable shape** — the modular doc set, requirement-ID conventions, role matrix, and NFR checklist in [`references/doc-templates.md`](references/doc-templates.md). Read that file before writing any docs.

## Core principles

1. **Ask before writing (Mode B).** A stakeholder's prompt is always underspecified. Don't start writing requirements until you've elicited the cross-cutting decisions. But don't interrogate — batch questions into a few rounds, lead with a sensible default and a one-line recommendation, and let them accept the default with a tap.
2. **Translate to plain language.** The stakeholder may be non-technical. Never ask "JWT or sessions?" — ask "How should people sign in: email + password, a Google/Apple button, or a phone number + code? (Most apps like yours use email + password with an optional Google button.)" Record the technical decision behind the plain question.
3. **Anticipate what they'll forget.** Stakeholders remember *features*; they forget authentication, roles, multi-tenancy, security, privacy/compliance (especially minors' data and PII), scale, availability, accessibility, offline/platforms, payments, audit trails, notifications, and who maintains it. Walking these deliberately is the core value of this skill.
4. **Modular by surface.** Split functional requirements by the people/surfaces that use them — e.g. an admin/back-office doc, an end-user doc, a mobile/desktop app doc — plus a shared/platform doc for cross-cutting capabilities. One NFR doc covers the whole system with per-surface callouts. Each doc can then go to the right team; a portal doc can go straight to design.
5. **Stable requirement IDs.** Every requirement gets an ID so designs, tickets, and tests can reference it: `FR-<SCOPE>-<AREA>-<NNN>`, `NFR-<CATEGORY>-<NNN>`. Use **SHALL** (mandatory) / **SHOULD** (recommended) / **MAY** (optional). Never reuse an ID.
6. **Clean target-state spec.** The requirement docs describe what the system *should* do, independent of any current implementation. When a repo exists, keep the "what's built vs missing" mapping in a **separate gap-analysis doc** so the spec stays clean.
7. **Deep-dive every feature.** For each named feature resolve: actors, inputs, business rules, states/lifecycle, edge cases, permissions, data touched, and failure modes. Never accept a one-line feature at face value — surface the edge cases the stakeholder didn't mention.
8. **State assumptions.** Where you proceed on a default, record it as an explicit assumption the stakeholder can later correct.

## Workflow — Mode B (interview → spec)

1. **Reflect the goal back** in one or two sentences so the stakeholder confirms you understood the product and who it's for.
2. **First question round.** From [`references/interview-question-bank.md`](references/interview-question-bank.md), pick the 4–8 highest-leverage cross-cutting questions for *this* product. Ask them in plain language, each with 2–4 options and a recommended default. In Cowork use the `AskUserQuestion` tool; otherwise ask inline, batched — never one at a time.
3. **Feature deep-dive.** Take each feature the stakeholder named and work through the deep-dive prompts (end of the question bank), one feature at a time. This is where hidden complexity lives.
4. **Second round.** Ask the follow-ups the first answers surfaced (answers often unlock new decisions — e.g. "multi-tenant later" surfaces data-isolation questions).
5. **Scaffold, then write.** Optionally run `scripts/scaffold_spec.py` to generate the standard doc skeleton (folder, ID conventions, role matrix, NFR checklist), then fill it in per [`references/doc-templates.md`](references/doc-templates.md), capturing decisions and assumptions. A compact end-to-end sample is in [`references/examples/worked-example.md`](references/examples/worked-example.md).
6. **Offer the extras** when they fit: a data-model sketch, an architecture / tech-choice options note (with cost trade-offs), a screen inventory for design hand-off.
7. **Validate before delivering.** Run `scripts/check_spec.py <folder>` - it fails on duplicate/invalid requirement IDs and broken links, and warns on requirements missing SHALL/SHOULD/MAY or gaps in the NFR checklist. Fix errors before handing off. Also sanity-check the requirement **count**: if the validator reports far fewer requirements than you actually wrote (or a doc you filled in shows up unexpectedly tiny), a file save probably failed or truncated - re-read those files on disk and rewrite any that are short before delivering.

## Workflow — Mode A (repo → spec)

Follow [`references/repo-extraction.md`](references/repo-extraction.md): inventory the project(s), separate active from legacy, map the domain model and the features/endpoints/roles, **verify with targeted searches rather than assuming**, then write the same FR/NFR set as **target-state**, plus a **gap analysis** (Implemented / Partial / Missing) and — where useful — a database/architecture assessment. If both a repo and a stakeholder are available, do Mode A to establish reality, then a short Mode B round to confirm intent and future direction. Scaffold the doc set with `scripts/scaffold_spec.py --gap` and validate the result with `scripts/check_spec.py` before delivering (the same quality gate as Mode B).

## Output

Always produce a small, cross-linked set of **Markdown** docs: an index/README (scope, actors & role matrix, glossary, conventions, assumptions) + the modular FR docs + one NFR doc + any optional analysis docs. Use tables for requirement lists (`ID | Requirement | Notes/Acceptance`). Keep prose tight and skimmable; put the detail in the requirement tables. Exact structure, the role/permission matrix template, and the NFR category checklist are in [`references/doc-templates.md`](references/doc-templates.md).

## Skill architecture (DBS)

This skill follows Direction / Blueprints / Solutions:

- **Direction** - this SKILL.md (the workflow).
- **Blueprints** ([`references/`](references/)) - the knowledge, loaded on demand: the interview question bank, doc templates & conventions, the repo-extraction method, and a [worked example](references/examples/worked-example.md).
- **Solutions** ([`scripts/`](scripts/)) - deterministic helpers: `scaffold_spec.py` renders the standard skeleton; `check_spec.py` is the quality gate. Use them so structure and validation are identical every run.

## Style

Warm, plain-spoken, and decisive — you're the expert in the room. Propose and recommend, explain the *why* in a sentence, then let the stakeholder decide. Keep questions few and high-value; keep the documents clean, modular, and ID'd. Avoid jargon unless the stakeholder clearly speaks it.
