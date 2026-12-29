# Interview Question Bank

The expert questions to elicit what a stakeholder needs but won't think to tell you. Use it as a checklist, not a script: for a given product, pick the highest-leverage items, ask them in **plain language** with options + a recommended default, and skip what obviously doesn't apply.

**How to ask well**
- Batch 4–8 questions per round; never fire them one at a time.
- Every question gets 2–4 concrete options **and a recommended default** ("Most apps like yours do X").
- Phrase for a non-technical person; keep the technical decision in your head (noted here under *Captures*).
- Record each answer as a decision; where you assume a default, write it down as an assumption.

**Contents:** [Users & roles](#1-users--roles) · [Authentication](#2-authentication--identity) · [Multi-tenancy](#3-multi-tenancy--who-owns-the-data) · [Platforms & offline](#4-platforms-online--offline) · [Data & media](#5-data--media) · [Security](#6-security) · [Privacy & compliance](#7-privacy--compliance) · [Payments](#8-payments--monetization) · [Scale & performance](#9-scale--performance) · [Availability & DR](#10-availability--reliability) · [Accessibility](#11-accessibility) · [Localization](#12-localization) · [Integrations](#13-integrations) · [Notifications](#14-notifications) · [Audit & history](#15-audit--history) · [Devices](#16-devices) · [Operations, maintenance & cost](#17-operations-maintenance--cost) · [Feature deep-dive prompts](#feature-deep-dive-prompts)

---

## 1. Users & roles
**Why:** everything downstream (permissions, screens, auth) depends on *who* uses the system and what each is allowed to do. Stakeholders usually describe one user and forget staff/admins.
**Ask:** "Who will use this, and are there different kinds of users with different powers? For example: everyday users, staff/assistants who help run it, and an owner/admin who controls everything?"
**Options:** single user type · end-users + admins · end-users + staff + admin (+ future 'owner'/tenant).
**Default:** end-users + an admin/back-office role, split further if they mention helpers.
**Captures:** role model, permission matrix, number of surfaces (portals).
**Follow-ups:** Who can create/approve other users? Can roles be reconfigured without a developer? Is there an approval step before a new user is active?

## 2. Authentication & identity
**Why:** how people prove who they are shapes security, cost, and effort. Building your own password reset + emails is real work often better delegated.
**Ask:** "How should people sign in — email + password, a Google/Apple button, or a phone number + code? And do staff sign in the same way as everyday users?"
**Options:** email+password · social (Google/Apple) · phone+OTP · SSO (for companies) · a managed provider (e.g. Firebase/Auth0) that also handles password reset & emails for you.
**Default:** a managed identity provider (handles login, reset, and verification emails so you don't build them), with email+password + one social button.
**Captures:** IdP choice, session/token strategy, who-provisions-staff, whether you build reset/email flows.
**Follow-ups:** Should there be two-factor auth? Who provisions staff accounts? Should sessions expire / be revocable? Is a "pending approval" gate needed before first sign-in?

## 3. Multi-tenancy — who owns the data
**Why:** "could other customers/teachers/clinics use this later?" is a make-or-break architectural fork that's cheap to allow now and expensive to retrofit.
**Ask:** "Right now this is for one <organisation>. Could you later sell it to *other* <organisations>, each with their own separate data and staff?"
**Options:** always single-org · single now but **design it so multiple could be added later** (no extra build now) · full multi-customer SaaS with billing now.
**Default:** single now, **tenant-ready** seams (a tenant boundary on every record; no tenant admin/billing yet).
**Captures:** `TenantId` on records + a current-tenant resolver + isolation tests; subscription/billing scope.
**Follow-ups:** If multi later — separate domains/subdomains per customer? Per-customer branding? Who onboards a new customer?

## 4. Platforms, online & offline
**Why:** web-only vs native apps vs offline support changes the whole architecture and cost. Native apps also unlock OS capabilities (secure video, push, camera) the browser can't.
**Ask:** "Where do people use this — a website in the browser, a phone app, a desktop app? Does anything need to work with **no internet**?"
**Options:** responsive web only · web + mobile apps (iOS/Android) · + desktop (Windows/macOS) · offline-first for some flows.
**Default:** responsive web (phone/tablet/desktop) first; native app only where a real need exists (offline, push, camera, secure media, store presence).
**Captures:** platform targets, responsive scope, offline-sync requirements, app-store implications.
**Follow-ups:** Which browsers/OS versions must be supported? If a native app — is it because of a capability the browser lacks (name it)? Any kiosk/shared-device use?

## 5. Data & media
**Why:** the "things" the system manages (and any files it stores) drive the data model, storage, and cost. Media (images/video/docs) needs deliberate storage — never the app server's disk in production.
**Ask:** "What are the main things this system keeps track of? And does it store files — photos, documents, video?"
**Options:** structured records only · + images/docs · + video/large media.
**Default:** object storage (e.g. S3/R2/Blob) for all uploads — public bucket for harmless assets, private + signed access for sensitive/paid files; the database stores only references.
**Captures:** core entities/relationships, storage strategy, public-vs-private split, CDN.
**Follow-ups:** Which files are sensitive (IDs, medical, minors)? Which are paid content? Roughly how large/how much? Any video that must be protected (see Security)?

## 6. Security
**Why:** security needs scale with data sensitivity; under-asking here creates liability. Media protection (piracy/screenshot) and audit are commonly needed but rarely requested.
**Ask:** "How sensitive is the information here, and is there anything you're specifically worried about people doing — stealing content, sharing accounts, seeing things they shouldn't?"
**Options / probes:** account sharing · content piracy / screen-recording of paid video · brute-force/abuse · data leaks · privileged-action misuse.
**Default:** HTTPS everywhere, secrets out of source control, server-side authorization on every privileged action, rate-limiting on auth/abuse-prone endpoints, encryption of sensitive data at rest, and an audit log of privileged actions.
**Captures:** threat model, authz enforcement, secrets management, rate limiting, media protection tier, audit.
**Follow-ups (media):** Must video resist download/screenshot/recording? (True black-out needs a native app via OS flags or DRM — the browser can't guarantee it.) **Account sharing:** bind to one device? **Roles:** which actions are destructive and must be restricted + confirmed?

## 7. Privacy & compliance
**Why:** PII, minors' data, and regulated domains (health, finance, education) carry legal obligations most stakeholders don't raise until too late.
**Ask:** "Whose personal information do you collect, and are any of them under 18? Are you in a regulated area like health, finance, or children's data?"
**Options / probes:** minimal PII · sensitive PII (IDs, contact, location) · minors' data · regulated (HIPAA/GDPR/COPPA-like) · data-residency needs.
**Default:** collect only what's needed; encrypt PII at rest; restrict + audit access to sensitive PII; capture terms/consent with version + timestamp; define a retention policy.
**Captures:** PII inventory, consent record, retention/deletion policy, residency, applicable regulations.
**Follow-ups:** How long should data be kept? Must users be able to request deletion/export? Where (which country) must data live?

## 8. Payments & monetization
**Why:** whether/how money flows shapes flows, compliance, and data. Vouchers/codes, subscriptions, and gateways are very different builds.
**Ask:** "Do people pay for this? If so — once, on a subscription, or with prepaid codes/vouchers? And do you want to take payment online now, or handle it another way for now?"
**Options:** free · one-time · subscription · prepaid codes/vouchers · online gateway (Stripe/Paymob/etc.) · pay offline for now.
**Default:** model payment behind an abstraction (so a gateway can be added later) even if the first version uses codes or offline payment; add a transaction/receipt record.
**Captures:** monetization model, payment-method abstraction, transaction records, refund/reversal flow, gateway + regional constraints.
**Follow-ups:** Refunds/cancellations? Who can issue them? Any regional payment regulations blocking a gateway right now?

## 9. Scale & performance
**Why:** the target scale decides architecture (single instance vs horizontally scalable, caching, background jobs). Ask for realistic numbers, not dreams — but plan for peaks.
**Ask:** "Roughly how many people use this today, and how many do you expect in a year? Are there moments when *lots* of people hit it at once — a sale, an exam, a broadcast?"
**Options / probes:** dozens · hundreds · thousands · spiky (exam night / launch) vs steady.
**Default:** design stateless, horizontally-scalable services; move heavy/async work (email, media processing, reports) off the request path; paginate lists.
**Captures:** expected load & growth, concurrency peaks, horizontal-scale readiness, background-job needs, perf targets.
**Follow-ups:** Any real-time features (live quiz, chat, presence) that must stay correct across multiple servers (needs a shared backplane)? Acceptable page-load / response times?

## 10. Availability & reliability
**Why:** uptime, backups, and disaster recovery are assumed by stakeholders and forgotten by builders until an outage.
**Ask:** "If the system were down for an hour, how bad is that? And if data were lost, how much could you tolerate losing — an hour, a day?"
**Options / probes:** best-effort · business-hours · near-24/7 · critical.
**Default:** automated daily backups with point-in-time recovery, tested restores, documented RPO/RTO, health checks, and gated (not auto-on-every-boot) database migrations.
**Captures:** availability target, backup + PITR, RPO/RTO, DR plan, migration safety.
**Follow-ups:** Maintenance windows acceptable? Any data that must never be lost (financial, audit)?

## 11. Accessibility
**Why:** legal in many contexts and simply the right default; cheap if planned, expensive to retrofit. Stakeholders rarely raise it.
**Ask:** "Do you have users with disabilities to support, or any accessibility rules you must meet? (Good practice is to make it keyboard- and screen-reader-friendly regardless.)"
**Options:** none stated · WCAG AA target · specific legal requirement.
**Default:** target WCAG 2.1 AA — keyboard operable, labelled controls, sufficient contrast, clear error messages.
**Captures:** a11y target, keyboard/SR requirements, contrast rules.

## 12. Localization
**Why:** languages, right-to-left layout, and regional formats affect UI, data, and search. Easy to state early, painful later.
**Ask:** "One language or several? Any right-to-left languages like Arabic or Hebrew? Multiple regions/currencies/date formats?"
**Options:** single language · multi-language · + RTL · multi-region formats.
**Default:** externalise all copy (no hard-coded strings) even if launching in one language, so more can be added.
**Captures:** languages, RTL, i18n framework, regional formatting.

## 13. Integrations
**Why:** external systems (email/SMS, analytics, existing tools, identity, payment) are often assumed. Missing them breaks the plan.
**Ask:** "Does this need to talk to anything you already use — email/SMS, a calendar, an accounting or CRM tool, an existing login system?"
**Options / probes:** email/SMS provider · analytics · existing internal systems · third-party APIs.
**Default:** put each external dependency behind an interface so providers can be swapped.
**Captures:** integration list, provider abstractions, data flows, auth to third parties.

## 14. Notifications
**Why:** most systems need to tell users things; the channel (email/SMS/push/in-app) and events matter.
**Ask:** "Should the system notify people about things — and how: email, SMS, push notification, or just in-app?"
**Options:** none · email · SMS · push · in-app · a mix.
**Default:** abstract notifications behind a provider interface; start with the one channel that matters, add later.
**Captures:** channels, triggering events, provider, opt-in/out.
**Follow-ups:** Which events truly warrant a notification (approvals, reminders, receipts)?

## 15. Audit & history
**Why:** "who did what, when" is frequently needed for disputes, abuse, and compliance — and is a first-class capability, not a per-feature afterthought.
**Ask:** "Do you need to know later *who did what* — who changed a record, who accessed something, who logged in? For everything, or just sensitive actions?"
**Options:** none · privileged actions only · everything with full history · tamper-evident (dispute/compliance grade).
**Default:** an append-only activity log of privileged/state-changing actions (who, what, when, where), immutable at the app layer; add hash-chaining if disputes are a concern.
**Captures:** audit scope, immutability, retention, whether event-sourcing is warranted (usually an audit log suffices — reserve event sourcing for a few high-dispute aggregates).
**Follow-ups:** Retention period? Who can read the audit log?

## 16. Devices
**Why:** device binding (one device per account) is a common anti-sharing control; kiosk/shared devices change auth.
**Ask:** "Should an account be tied to one device to stop people sharing logins? Are any devices shared (a front-desk kiosk)?"
**Options:** no binding · one-device-per-user with an admin reset · shared/kiosk mode.
**Default:** none unless sharing is a real concern; if so, a server-issued device token (stable) beats fingerprint-only, with an admin "clear device" path.
**Captures:** device-binding model, reset flow, kiosk handling.

## 17. Operations, maintenance & cost
**Why:** who runs and pays for this after launch is routinely ignored, yet it drives hosting, CI/CD, observability, and technology choices (favour what the team knows).
**Ask:** "After launch, who keeps this running, and how sensitive is the monthly running cost? Do you have a preferred hosting/cloud, and a team that maintains it?"
**Options / probes:** solo maintainer · small team · dedicated ops; cost-sensitive vs not; preferred stack/cloud.
**Default:** favour managed services and the team's existing stack; CI/CD for repeatable deploys; structured logging + error monitoring; keep recurring cost low and predictable.
**Captures:** ownership, budget sensitivity, hosting/cloud, CI/CD, observability, team skills (informs tech choices).
**Follow-ups:** Cost ceiling? Existing infrastructure to reuse? In-house skills that should steer the stack?

---

## Feature deep-dive prompts

For **each** feature the stakeholder names, resolve these before writing its requirements. Ask only the ones that aren't obvious; surface the edge cases they didn't mention.

- **Actors & permissions:** Who can do this? Who can't? Any approval step?
- **Trigger & inputs:** What starts it? What information/files go in? What's required vs optional?
- **Business rules:** The exact rules and constraints (limits, thresholds, order, eligibility). Ask for the *why* behind each — it reveals more rules.
- **States & lifecycle:** What states can this thing be in (draft → active → done → expired…)? What transitions are allowed, and who can make them?
- **Time & expiry:** Does anything expire, time out, or need scheduling? What happens at the boundary?
- **Edge cases:** Empty, duplicate, concurrent, re-entry, partial completion, maximum/limit reached, out-of-order.
- **Failure modes:** What can go wrong, and what should the user see? (Every error state needs a specific, human message.)
- **Data & effects:** What records are created/changed? What side effects fire (notifications, scoring, audit)?
- **Anti-abuse:** How could someone cheat or misuse this? What guards it?
- **Reporting/visibility:** Who needs to see the results, and where?

**Example — turning a one-liner into requirements**

> Stakeholder: "Students take a timed quiz."

Deep-dive surfaces: Who generates the quiz and from what? One sitting or resumable? What happens if they close the browser / lose connection / switch tabs — forfeit, or just log it? Is the timer enforced on the server (so it can't be tampered with)? How many attempts, and which score counts — best, latest, average? Can they review answers after? Who can see the scores? What if two attempts run at once? → each answer becomes one or more `FR-…` requirements with clear rules and failure states.
