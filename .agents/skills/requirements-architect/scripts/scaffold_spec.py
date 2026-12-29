#!/usr/bin/env python3
"""
scaffold_spec.py - generate the standard requirements doc-set skeleton.

The "Solutions" layer for structure: instead of re-deriving the folder layout,
ID conventions, role matrix, and NFR checklist by hand each time (and drifting),
this renders a consistent skeleton the model then fills in. The output passes
check_spec.py as-is.

Usage:
    python scaffold_spec.py <out-folder> --name "My Product" \
        --surfaces admin,user [--app] [--gap]

    --surfaces  comma-separated surface names (each becomes a functional doc)
    --app       also create a native-app functional doc
    --gap       also create a gap-analysis doc (use when documenting a repo)
"""
import argparse
import os

SCOPE_MAP = {'admin': 'ADM', 'user': 'USR', 'student': 'STU', 'staff': 'STF',
             'app': 'APP', 'platform': 'PLAT', 'shared': 'PLAT'}


def scope_code(name):
    key = name.strip().lower()
    if key in SCOPE_MAP:
        return SCOPE_MAP[key]
    letters = ''.join(c for c in key.upper() if c.isalpha())
    return letters[:3] or 'SUR'


def w(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text.lstrip('\n'))
    print('  created ' + os.path.basename(path))


def fr_table(scope, area, example):
    return ('| ID | Requirement | Notes / Acceptance |\n'
            '|---|---|---|\n'
            '| FR-' + scope + '-' + area + '-001 | ' + example + ' | - |\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--name', default='Product')
    ap.add_argument('--surfaces', default='admin,user')
    ap.add_argument('--app', action='store_true')
    ap.add_argument('--gap', action='store_true')
    a = ap.parse_args()

    root = a.out
    os.makedirs(root, exist_ok=True)
    surfaces = [s.strip() for s in a.surfaces.split(',') if s.strip()]

    plan = [{'fn': '01-functional-platform-shared.md', 'title': 'Platform / shared', 'kind': 'shared'}]
    n = 2
    for s in surfaces:
        plan.append({'fn': str(n).zfill(2) + '-functional-' + s.lower() + '.md',
                     'title': s.title(), 'kind': 'surface', 'surface': s})
        n += 1
    if a.app:
        plan.append({'fn': str(n).zfill(2) + '-functional-app.md', 'title': 'Native app', 'kind': 'app'})
        n += 1
    plan.append({'fn': str(n).zfill(2) + '-non-functional-requirements.md',
                 'title': 'Non-functional requirements', 'kind': 'nfr'})
    n += 1
    if a.gap:
        plan.append({'fn': str(n).zfill(2) + '-gap-analysis.md', 'title': 'Gap analysis', 'kind': 'gap'})

    index_rows = '\n'.join('| [' + p['title'] + '](' + p['fn'] + ') | |' for p in plan)

    readme = (
        '# ' + a.name + ' - Requirements Specification\n\n'
        '<one paragraph: what it is and who it is for>\n\n'
        '> Scope decisions confirmed with the stakeholder: <tenancy, auth, platforms, budget, ...>\n\n'
        '## Document index\n\n'
        '| Document | Audience |\n|---|---|\n' + index_rows + '\n\n'
        '## How to read a requirement\n\n'
        '`FR-<SCOPE>-<AREA>-<NNN>` (functional) and `NFR-<CATEGORY>-<NNN>` (non-functional).\n'
        'Keywords: **SHALL** (mandatory) / **SHOULD** (recommended) / **MAY** (optional). '
        'IDs are never reused.\n\n'
        '## Actors & roles\n\n'
        '| Actor | Description | Primary surface |\n|---|---|---|\n'
        '| End-user | <who> | <surface> |\n| Admin | <who> | <surface> |\n\n'
        '### Role / permission matrix\n\n'
        '| Capability | End-user | Staff | Admin |\n|---|---|---|---|\n'
        '| Manage own profile | self | self | self |\n'
        '| Destructive/config actions | - | - | yes |\n\n'
        '## Glossary\n\n'
        '| Term | Definition |\n|---|---|\n| <term> | <one line> |\n\n'
        '## Assumptions\n\n'
        '- <every default you proceeded on, so the stakeholder can correct it>\n')
    w(os.path.join(root, 'README.md'), readme)

    nfr_sections = [
        ('SEC', 'Security', 'All traffic SHALL be HTTPS; privileged actions SHALL be authorised server-side.'),
        ('PRIV', 'Privacy & data protection', 'PII SHALL be encrypted at rest and access-restricted.'),
        ('PERF', 'Performance', 'Interactive reads SHALL respond < 300 ms p95 under expected load.'),
        ('SCAL', 'Scalability', 'Services SHALL be horizontally scalable; heavy work SHALL run async.'),
        ('AVAIL', 'Availability & DR', 'The system SHALL take automated daily backups with tested point-in-time recovery.'),
        ('OBS', 'Observability & audit', 'Structured logging, metrics, and an append-only audit log SHALL exist in all environments.'),
        ('COMPAT', 'Compatibility', 'Supported browsers/OS and responsive phone/tablet/desktop SHALL be defined.'),
        ('LOC', 'Localization', 'User-facing copy SHALL be externalised (no hard-coded strings).'),
        ('A11Y', 'Accessibility', 'The UI SHOULD meet WCAG 2.1 AA.'),
        ('MAINT', 'Maintainability & delivery', 'Business rules SHALL have automated tests; CI/CD SHALL deploy repeatably.'),
    ]

    for p in plan:
        path = os.path.join(root, p['fn'])
        if p['kind'] == 'shared':
            w(path, '# Functional Requirements - Platform / Shared\n\n'
                    'Cross-cutting capabilities every surface relies on (identity, roles, data, audit).\n\n'
                    '## 1. Authentication & identity\n\n'
                    + fr_table('PLAT', 'AUTH',
                               'Users SHALL authenticate via <provider>; only Active accounts may sign in.'))
        elif p['kind'] == 'surface':
            sc = scope_code(p['surface'])
            w(path, '# Functional Requirements - ' + p['title'] + '\n\n'
                    '<who uses this surface and what for>\n\n'
                    '## Screen inventory\n\n'
                    '| # | Screen | Purpose | Key elements | Satisfies |\n|---|---|---|---|---|\n'
                    '| 1 | <screen> | <purpose> | <elements> | FR-' + sc + '-CORE-001 |\n\n'
                    '## A. <area>\n\n'
                    + fr_table(sc, 'CORE', 'The ' + p['surface'].lower() + ' SHALL <capability>.'))
        elif p['kind'] == 'app':
            w(path, '# Functional Requirements - Native App\n\n'
                    '<platforms and why a native app (capability the browser lacks)>\n\n'
                    '## A. Core\n\n'
                    + fr_table('APP', 'CORE', 'The app SHALL <capability>.'))
        elif p['kind'] == 'nfr':
            body = '\n'.join(
                '## ' + title + '\n\n| ID | Requirement | Target / Notes |\n|---|---|---|\n'
                '| NFR-' + cat + '-001 | ' + ex + ' | - |\n'
                for cat, title, ex in nfr_sections)
            w(path, '# Non-Functional Requirements\n\n' + body)
        elif p['kind'] == 'gap':
            w(path, '# Implementation Gap Analysis\n\n'
                    'Reality mapping - kept separate from the clean target-state spec.\n\n'
                    '## Capability status\n\n'
                    '| Capability | Status | Notes |\n|---|---|---|\n'
                    '| <capability> | Partial | Implemented / Partial / Missing |\n\n'
                    '## Correctness & security issues\n\n'
                    '| # | Issue | Severity | Where |\n|---|---|---|---|\n'
                    '| 1 | <issue> | High | <file> |\n\n'
                    '## Priority order\n\n'
                    '**P0 - <do first>** / **P1 - <next>** / **P2 - <later>**\n')

    print('\nScaffolded "' + a.name + '" spec into ' + root)
    print('Next: fill in the requirements, then run  python check_spec.py ' + root)


if __name__ == '__main__':
    main()
