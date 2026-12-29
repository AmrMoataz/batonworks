# Mode A — Extracting Requirements from a Repo

Reverse-engineer a clean, target-state FR/NFR set from an existing codebase, plus a separate gap analysis. The goal is to describe what the system *does and should do* (the spec) while honestly recording what's *built vs missing* (the gap doc) — kept apart so the spec stays clean.

Golden rule: **verify, don't assume.** Read the code (or its docs) and confirm with targeted searches before asserting a behaviour. Note anything you couldn't confirm as "unverified" rather than guessing.

## Step 1 — Inventory the project(s)

- List the top-level projects/folders. A "repo" is often several: frontend(s), backend(s), mobile/desktop apps, infra.
- For each, read the **README** and any `docs/` — they're the fastest route to intent, stack, and known issues. Good docs often already flag tech debt and gaps you can reuse.
- Identify **active vs legacy**: stub READMEs, old framework versions, "education"→"new-name" renames, and duplicate backends usually mean legacy. Confirm which codebase is the one going forward; document the rest as legacy and scope your spec to the active one.
- Capture the **stack** (languages, frameworks, DB, hosting) — it informs the NFRs and the gap analysis.

## Step 2 — Map the domain model

The data model is the backbone of the functional requirements.

- Find the entities/models: domain entities, ORM models, database migrations, schema files.
- For each, note fields, relationships, enums/states, and invariants (validation, business rules enforced in the entity).
- Sketch the entity map (who owns whom; join entities; embedded/owned types).
- Watch for **snapshot/immutability patterns** (copies frozen at a point in time) — they usually encode a real rule (fairness, audit) worth stating as a requirement.
- Note the persistence approach (single DB, separate read/write models, event sourcing) — feeds the architecture assessment.

## Step 3 — Map features, endpoints & roles

- Enumerate the API surface: controllers/routes/handlers → each is one or more capabilities. Note the auth attribute on each (anonymous / any-authenticated / role-restricted) — this reveals the intended **role model** and any **authorization gaps** (e.g. a privileged endpoint with no role check).
- Enumerate the frontend routes/screens per surface → the screen inventory + user-facing features.
- Map background jobs, event handlers, real-time hubs, scheduled tasks → side effects and cross-cutting behaviour (grading, notifications, audit).
- Derive the **actors/roles** from user-type enums + endpoint restrictions, and build the role/permission matrix.

## Step 4 — Verify with targeted searches

Before writing, confirm the specifics that requirements hinge on. Examples:
- Does entity X actually have field Y? (grep the entity.)
- Is action Z audited / rate-limited / role-gated? (grep the handler + middleware.)
- Is capability C implemented, or just declared? (find its consumers — a buffer that's written but never read is dead code, i.e. a gap.)
- Are secrets committed? Migrations auto-applied? Tests present? (these become NFR/gap findings.)

Correct your assumptions from what the code actually shows — it's common to find a feature is present (or absent) contrary to the README.

## Step 5 — Write the deliverables

Using [`doc-templates.md`](doc-templates.md):

1. **Functional requirements (clean target-state)**, modular by surface (shared/platform + each portal/app). Describe what the system *should* do — includes both what's built and what's clearly intended-but-incomplete — without status tags.
2. **Non-functional requirements** — walk the full checklist; fold in the real findings (committed secrets → a secrets NFR; no tests → a maintainability NFR; single-instance real-time state → a scalability NFR).
3. **Gap analysis (separate doc)** — a capability → status table (✅/🟡/❌) mapping the spec to the current code, a severity-ranked list of security/correctness issues (with file references), and a P0/P1/P2 remediation order.
4. **Database / architecture assessment (optional)** — does the schema support the requirements; required changes; tech trade-offs; migration approach.

## Step 6 — Confirm intent (if a stakeholder is available)

Code tells you *what is*, not *what should be next*. If you can reach the owner, run a short **Mode B** round on the forward-looking forks the code can't answer: future multi-tenancy, target scale, auth direction, monetization, platform expansion. Fold those decisions into the target-state spec and note them as assumptions if unconfirmed.

## Practical tips

- Prefer the project's own docs for orientation, but treat them as claims to verify against code.
- Preserve real, load-bearing names/typos from the codebase verbatim in any code-referencing note — don't "correct" identifiers that the running system depends on.
- Keep findings honest and specific (file + line where you can); a credible gap analysis cites evidence.
- Don't boil the ocean: map breadth first (every surface/feature), then deepen where it matters.
