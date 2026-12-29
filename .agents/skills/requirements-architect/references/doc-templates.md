# Doc Templates & Conventions

The shape every requirements deliverable takes, regardless of mode. Read this before writing.

## The document set

Produce a small, cross-linked set of Markdown files in one folder. Scale the set to the product — a tiny app might collapse to three files; a platform expands to the full set.

```
<product>-spec/
├── README.md                         # index, scope, actors & role matrix, glossary, conventions, assumptions
├── 01-functional-<shared/platform>.md# cross-cutting capabilities both/all surfaces rely on
├── 02-functional-<surface-A>.md      # e.g. admin / back-office portal (design-ready)
├── 03-functional-<surface-B>.md      # e.g. end-user portal
├── 0N-functional-<app>.md            # native app, if any (per platform capabilities)
├── 0N-non-functional-requirements.md # security, privacy, performance, scale, availability, a11y, ops…
└── (optional analysis docs)
    ├── gap-analysis.md               # Mode A: built vs missing (keep OUT of the clean spec)
    ├── database-and-architecture.md  # data-model / architecture assessment, tech trade-offs
    └── <topic>-options.md            # deep options notes (e.g. media protection, hosting) with cost trade-offs
```

**Modularity rule:** split functional requirements by **surface** (who uses them) — one doc per portal/app + a shared doc for platform capabilities. This lets each doc go to the right team and keeps them skimmable. Non-functionals are cross-cutting → one doc with per-surface callouts.

## Requirement IDs & keywords

- **Functional:** `FR-<SCOPE>-<AREA>-<NNN>` — e.g. `FR-ADM-COD-004`. `SCOPE` = surface/shared code (`PLAT`, `ADM`, `USR`, `APP`, …); `AREA` = feature group (`AUTH`, `COD`, `VID`…); `NNN` = number.
- **Non-functional:** `NFR-<CATEGORY>-<NNN>` — e.g. `NFR-SEC-003`.
- **Keywords:** **SHALL** (mandatory) · **SHOULD** (recommended) · **MAY** (optional).
- IDs are **never reused**; deprecated requirements are struck through, not deleted, once the doc is in use.

## Requirement table format

Keep requirements in tables — scannable and ID-aligned:

```markdown
| ID | Requirement | Notes / Acceptance |
|---|---|---|
| FR-USR-AUTH-001 | Users SHALL sign in via <provider> and only Active accounts may obtain a session. | Approval gate at token issuance. |
```

Group tables under `## <area>` headings with a one-line intro. Prefer prose intros + requirement tables over walls of bullets.

## README / overview template

```markdown
# <Product> — Requirements Specification

<one-paragraph what-it-is and who-it's-for>

> Scope decisions confirmed with <stakeholder>: <bullet the key choices — tenancy, auth, platforms, budget, etc.>

## Document index         <!-- table linking every doc + its audience -->
## How to read a requirement   <!-- ID scheme + SHALL/SHOULD/MAY -->
## Actors & roles         <!-- table: actor | description | primary surface -->
### Role / permission matrix   <!-- capability × role grid; the authoritative policy -->
## Glossary               <!-- domain terms, one line each -->
## Assumptions            <!-- every default you proceeded on, so it can be corrected -->
```

**Role / permission matrix** — the single source of truth for who-can-do-what; the backend enforces it, the UI only reflects it:

```markdown
| Capability | End-user | Staff | Admin |
|---|---|---|---|
| Manage own profile | self | self | self |
| Approve/reject users | — | ✓ | ✓ |
| Destructive/config actions | — | — | ✓ |
```

## NFR category checklist

Walk **every** category each time; omit one only with a reason. Suggested `NFR-` categories:

- **SEC** — transport (HTTPS), secrets management, server-side authz, password/token handling, rate-limiting, input validation/OWASP, file-upload safety, media protection, tenant isolation, dependency scanning.
- **PRIV** — data minimisation, PII encryption at rest, consent/terms record, retention/deletion, residency, no secrets/PII in logs.
- **PERF** — response-time targets (p95), page-load, real-time accuracy, pagination / no N+1, async heavy work.
- **SCAL** — horizontal scalability, shared backplane for real-time state, indexing under growth, background jobs.
- **AVAIL** — uptime target, backups + point-in-time recovery, RPO/RTO, migration safety, durable file storage.
- **OBS / AUD** — structured logging + metrics + tracing (all environments), error monitoring, append-only immutable audit + retention, health checks.
- **COMPAT** — supported browsers/OS, responsive breakpoints (phone/tablet/desktop), graceful degradation.
- **LOC** — languages, RTL, regional formatting, complete translation resources.
- **A11Y** — WCAG target, keyboard, screen-reader labels, contrast, error identification.
- **MAINT** — automated tests for business rules, CI/CD, config via environment (no hard-coded secrets/values), documentation, consistent conventions.

Each NFR row: `| ID | Requirement | Target / Notes |` with a measurable target where possible (e.g. "< 300 ms p95", "WCAG 2.1 AA", "RPO ≤ 24 h").

## Screen inventory / IA (for UI surfaces going to design)

For any portal/app surface, lead its functional doc with a screen inventory so it's design-ready:

```markdown
| # | Screen | Purpose | Key elements | Satisfies |
|---|---|---|---|---|
| 1 | Login | Authenticate | fields, error states | FR-USR-AUTH-001 |
```

Then the detailed FR tables grouped by area. This lets the whole doc hand off to a designer.

## Clean target-state vs gap analysis

- The FR/NFR docs are **clean target-state** — what the system *should* do — with **no** "implemented/missing" tags cluttering them.
- When a repo exists (Mode A), put the reality mapping in a **separate `gap-analysis.md`**: a capability → status (✅ Implemented / 🟡 Partial / ❌ Missing) table, plus a list of concrete security/correctness issues with severity, and a prioritised P0/P1/P2 remediation order.

## Optional analysis docs

Offer these when they add value:
- **Database / architecture assessment** — does the data model support the requirements; needed changes; tech trade-offs (e.g. relational vs event-sourcing — usually an audit log beats full event sourcing); migration approach.
- **Topic options note** — for a hard decision (media protection, hosting, real-time, payments), lay out 2–4 options as a comparison table with **cost/effort/risk trade-offs** and a clear recommendation tied to the stakeholder's constraints.

## Quality bar

Before delivering: every requirement has a stable ID; the role matrix, glossary, and assumptions exist; the NFR checklist was walked; internal links resolve; and the spec reads as clean target-state with any reality mapping kept separate.
