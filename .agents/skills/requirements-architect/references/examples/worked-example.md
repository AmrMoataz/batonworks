# Worked Example (compact)

A one-page end-to-end excerpt showing the shape and conventions the docs should follow. Real specs are larger and split across files (see [`../doc-templates.md`](../doc-templates.md)); this is deliberately tiny so the target output is unambiguous.

## README excerpt - role matrix

| Capability | Student | Assistant | Admin |
|---|---|---|---|
| Browse catalogue & enroll | yes | - | - |
| Approve / reject registrations | - | yes | yes |
| Generate access codes | - | - | yes |

## Functional - platform / shared

| ID | Requirement | Notes / Acceptance |
|---|---|---|
| FR-PLAT-AUTH-001 | Students SHALL authenticate via the identity provider; only Active accounts may obtain a session. | Approval gate at token issuance. |
| FR-PLAT-COD-004 | An admin SHALL be able to disable and delete unused codes; each action SHALL be audited. | Soft-delete preserves history. |

## Functional - admin portal

| ID | Requirement | Notes / Acceptance |
|---|---|---|
| FR-ADM-STU-004 | Staff SHALL reject a pending student and SHALL be required to give a reason, stored and shown in history. | Reason mandatory. |

## Non-functional

| ID | Requirement | Target / Notes |
|---|---|---|
| NFR-SEC-003 | Every privileged action SHALL be authorised server-side; UI hiding SHALL never be the only control. | Default-deny. |
| NFR-AVAIL-002 | The database SHALL have automated daily backups with point-in-time recovery, tested periodically. | RPO <= 24h. |

## Gap-analysis excerpt (only when documenting a repo)

| Capability | Status | Notes |
|---|---|---|
| Code disable / delete | Missing | One-directional Active->Used today; no disable/delete path. |
| Comprehensive audit log | Partial | Only session activity persisted; login/code/user events not audited. |

Style notes: clean target-state (SHALL/SHOULD/MAY), stable IDs, tables over bullets, and the reality mapping kept in the separate gap doc.
