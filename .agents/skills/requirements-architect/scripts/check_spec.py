#!/usr/bin/env python3
"""
check_spec.py - validate a requirements spec folder produced by the
requirements-architect skill.

Deterministic quality gate (the "Solutions" layer): the model writes the docs,
this script enforces the checkable parts of the quality bar the same way every
run, so you never ship a spec with duplicate IDs, missing keywords, broken
links, or gaps in the NFR checklist.

Checks
  ERROR (fails, exit 1):
    - duplicate requirement IDs (same ID defined in two table rows)
    - malformed IDs in a definition row's first cell
    - broken internal links (relative .md/.css/.scss/.json/.png/.svg/.pdf)
  WARN (advisory, exit 0):
    - a requirement definition row with no SHALL / SHOULD / MAY
    - NFR category not covered (SEC, PRIV, PERF, SCAL, AVAIL, OBS|AUD,
      COMPAT, LOC, A11Y, MAINT)
    - no index/README, or missing an Actors / Glossary / Assumptions section

Usage:
    python check_spec.py <spec-folder>
"""
import sys
import os
import re
import glob

ID_RE = re.compile(r'(FR|NFR)-[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,6}){0,2}-\d{2,4}')
LINK_RE = re.compile(r'\]\(([^)]+)\)')
KEYWORDS = ('SHALL', 'SHOULD', 'MAY')
LINKABLE = ('.md', '.css', '.scss', '.json', '.png', '.svg', '.pdf', '.jpg', '.jpeg')
NFR_CORE = ['SEC', 'PRIV', 'PERF', 'SCAL', 'AVAIL', 'COMPAT', 'LOC', 'A11Y', 'MAINT']


def main():
    if len(sys.argv) < 2:
        print('usage: python check_spec.py <spec-folder>')
        return 2
    root = sys.argv[1]
    if not os.path.isdir(root):
        print('not a folder: ' + root)
        return 2

    md_files = sorted(glob.glob(os.path.join(root, '**', '*.md'), recursive=True))
    if not md_files:
        print('no .md files found in ' + root)
        return 2

    errors, warnings = [], []
    defined = {}
    nfr_cats = set()

    for path in md_files:
        rel = os.path.relpath(path, root)
        with open(path, encoding='utf-8') as fh:
            lines = fh.read().splitlines()
        for i, line in enumerate(lines, 1):
            if line.lstrip().startswith('|'):
                cells = [c.strip() for c in line.strip().strip('|').split('|')]
                if cells:
                    first = cells[0].strip('`* ~')
                    if first.startswith(('FR-', 'NFR-')):
                        if ID_RE.fullmatch(first):
                            defined.setdefault(first, []).append(rel + ':' + str(i))
                            if not any(k in line for k in KEYWORDS):
                                warnings.append(rel + ':' + str(i) + '  ' + first +
                                                ' - requirement has no SHALL/SHOULD/MAY')
                            if first.startswith('NFR-'):
                                nfr_cats.add(first.split('-')[1])
                        else:
                            errors.append(rel + ':' + str(i) +
                                          '  malformed requirement id: "' + first + '"')
            for tgt in LINK_RE.findall(line):
                t = tgt.split('#')[0].strip()
                if not t or t.startswith(('http://', 'https://', 'mailto:', '#')):
                    continue
                if t.lower().endswith(LINKABLE):
                    if not os.path.isfile(os.path.join(os.path.dirname(path), t)):
                        errors.append(rel + ':' + str(i) + '  broken link -> ' + t)

    for rid, locs in sorted(defined.items()):
        if len(locs) > 1:
            errors.append('duplicate requirement id ' + rid + ': ' + ', '.join(locs))

    if nfr_cats:
        for cat in NFR_CORE:
            if cat not in nfr_cats:
                warnings.append('NFR checklist: category ' + cat + ' not covered')
        if 'OBS' not in nfr_cats and 'AUD' not in nfr_cats:
            warnings.append('NFR checklist: neither OBS nor AUD (observability/audit) covered')

    index = None
    for cand in ('README.md', 'index.md', '00-overview.md', '01-overview.md'):
        p = os.path.join(root, cand)
        if os.path.isfile(p):
            index = p
            break
    if index is None:
        warnings.append('no index/README found (README.md / index.md / 00-overview.md)')
    else:
        text = open(index, encoding='utf-8').read().lower()
        for section, needle in (('Actors/roles', 'actor'), ('Glossary', 'glossary'),
                                ('Assumptions', 'assumption')):
            if needle not in text:
                warnings.append(os.path.basename(index) + ' - missing a ' + section + ' section')

    print('Checked ' + str(len(md_files)) + ' file(s), ' + str(len(defined)) + ' requirement(s).')
    if errors:
        print('\nERRORS (' + str(len(errors)) + '):')
        for e in errors:
            print('  [x] ' + e)
    if warnings:
        print('\nWARNINGS (' + str(len(warnings)) + '):')
        for wmsg in warnings:
            print('  [!] ' + wmsg)
    if not errors and not warnings:
        print('\nAll checks passed.')
    elif not errors:
        print('\nNo errors (warnings are advisory).')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
