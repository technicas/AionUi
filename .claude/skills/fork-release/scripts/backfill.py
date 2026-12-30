#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generic placeholder backfill template (dry-run by default; writes only with --apply).

All values come from a mapping JSON — no fork/version-specific text is hard-coded here.

Mapping JSON:
{
  "rules": [
    {"find": "<literal>", "replace": "<literal>", "count": 6},     # "count" (optional) = exact expected total hits across all .md files
    {"find": "<literal>", "replace": "<literal>"}                   # without "count": must hit at least once
  ],
  "residual": ["待回填", "<待回填", "<HEAD>", ...]                   # tokens that must be 0 after all rules (optional; default ["待回填"])
}

Behaviour: every .md under --docs is loaded; rules are applied in order (literal replace, all files);
any rule whose hit count does not match (or is 0 when no count is given) fails the run; any residual token
left after the rules fails the run. Only when everything is OK: dry-run prints the plan; --apply first
copies every scanned .md into --backup-dir (default: <docs>/.backfill-before is NOT used; default = mapping
directory / "before_docs") and then writes the changed files. Nothing is written on failure.

Usage:
  python backfill.py --docs D:\\AionUi\\AionUi\\docs\\fork --map map.json [--backup-dir <dir>] [--apply]
Exit: 0 ok (dry-run OK / APPLIED); 1 validation failed (nothing written); 2 usage/input error.
"""
import argparse
import hashlib
import io
import json
import os
import shutil
import sys


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def main(argv=None):
    ap = argparse.ArgumentParser(description='Generic placeholder backfill (dry-run default; --apply writes).')
    ap.add_argument('--docs', required=True, help='docs root (scans every .md recursively)')
    ap.add_argument('--map', required=True, help='mapping JSON (rules / residual)')
    ap.add_argument('--backup-dir', default='', help='backup directory for the pre-apply copies (default: <map dir>/before_docs)')
    ap.add_argument('--apply', action='store_true', help='write the changed files (after backing up all scanned .md)')
    args = ap.parse_args(argv)

    if not os.path.isdir(args.docs):
        sys.stderr.write('ERROR: --docs is not a directory: %s\n' % args.docs)
        return 2
    if not os.path.isfile(args.map):
        sys.stderr.write('ERROR: missing --map: %s\n' % args.map)
        return 2
    try:
        with io.open(args.map, 'r', encoding='utf-8') as f:
            spec = json.load(f)
    except Exception as e:
        sys.stderr.write('ERROR: bad mapping JSON: %s\n' % e)
        return 2
    rules = spec.get('rules', [])
    residual = spec.get('residual', ['待回填'])
    if not isinstance(rules, list) or not rules:
        sys.stderr.write('ERROR: mapping has no rules\n')
        return 2

    files = []
    for root, _, names in os.walk(args.docs):
        for n in names:
            if n.endswith('.md'):
                files.append(os.path.join(root, n))
    files.sort()
    conns = {}
    for f in files:
        conns[f] = open(f, 'rb').read()
    before_hash = {f: sha256_bytes(b) for f, b in conns.items()}
    print('files=%d' % len(files))

    ok = True
    for i, rule in enumerate(rules):
        if 'find' not in rule or 'replace' not in rule:
            sys.stderr.write('ERROR: rule #%d needs find/replace\n' % (i + 1))
            return 2
        fb = str(rule['find']).encode('utf-8')
        rb = str(rule['replace']).encode('utf-8')
        exp = rule.get('count', None)
        total = 0
        per = []
        for f in files:
            n = conns[f].count(fb)
            if n:
                line = conns[f][:conns[f].find(fb)].count(b'\n') + 1
                total += n
                per.append('%s:L%d:%d' % (os.path.basename(f), line, n))
                conns[f] = conns[f].replace(fb, rb)
        if exp is None:
            good = total >= 1
            exp_txt = '>=1'
        else:
            good = (total == int(exp))
            exp_txt = str(exp)
        if not good:
            ok = False
        label = str(rule['find'])[:80].replace('\n', '\\n')
        print('[%s] count=%d expected=%s :: %s :: %s' % ('OK' if good else 'MISMATCH', total, exp_txt, label, ', '.join(per)))

    for token in residual:
        tb = str(token).encode('utf-8')
        tot = sum(conns[f].count(tb) for f in files)
        st = 'OK' if tot == 0 else 'RESIDUAL'
        if tot != 0:
            ok = False
        print('[%s] residual %r = %d' % (st, token, tot))

    changed = [f for f in files if sha256_bytes(conns[f]) != before_hash[f]]
    print('changed files=%d :: %s' % (len(changed), ', '.join(os.path.relpath(f, args.docs) for f in changed)))
    if not ok:
        print('RESULT: FAIL (nothing written)')
        return 1
    if not args.apply:
        print('RESULT: DRY-RUN OK (nothing written)')
        return 0

    backup = args.backup_dir or os.path.join(os.path.dirname(os.path.abspath(args.map)), 'before_docs')
    os.makedirs(backup, exist_ok=True)
    for f in files:
        rel = os.path.relpath(f, args.docs)
        dst = os.path.join(backup, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(f, dst)
    for f in changed:
        open(f, 'wb').write(conns[f])
    print('backup=%s (files=%d)' % (backup, len(files)))
    print('written files=%d' % len(changed))
    for f in changed:
        print('  %s sha256 %s' % (os.path.relpath(f, args.docs), sha256_bytes(conns[f])))
    print('RESULT: APPLIED')
    return 0


if __name__ == '__main__':
    sys.exit(main())
