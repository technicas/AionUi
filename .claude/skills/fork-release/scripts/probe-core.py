#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Line-count probe for an AionCore executable (verify-fork-pack.ps1 string semantics).

READ-ONLY: reads two executables (new vs previous) and a candidates JSON, counts lines that
contain each literal (same semantics as verify-fork-pack.ps1: a line is split on b'\\n' and
counted when it contains the UTF-8 literal) plus byte occurrences, prints a table + verdict.
Writes only files explicitly requested via --out / --json-out.

Candidates JSON (no fork-specific data is hard-coded in this script):
{
  "name": "forkNN-core",
  "regression": ["...", ...],                       # always-in regression strings (R01..Rnn)
  "groups": [ {"name": "old candidates", "items": [{"id": "Y1", "s": "..."}, ...]}, ... ],
  "info": [ {"id": "I1", "s": "..."} ],
  "recommended": ["Y16", "Y17", ...]                # ids (in this order) that make up the table for this release
}

Verdict: a recommended item is OK when newLine > 0 and oldLine == 0 (newly present, absent in prev).
Regression zero hits (new or prev) are printed as info only (`regression zero ...`) and do NOT change
the exit code. Strings in the recommended list must not contain an ASCII comma (verify splits
-AionCoreStrings on ','); such items are reported as BAD-COMMA and make the probe exit 3 so they are
never silently used. stdout is forced to UTF-8 (errors=replace); --out / --json-out are written before
anything is printed.

Exit: 0 ok; 2 usage/input error; 3 recommended item not OK (zero-new / prev>0 / bad comma).
"""
import argparse
import hashlib
import json
import os
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8 so
# non-GBK candidate strings (locale strings etc.) never raise UnicodeEncodeError.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

CHUNK = 16 * 1024 * 1024


def load_json(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while True:
            b = f.read(CHUNK)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def count_lines(path, needles):
    nb = [s.encode('utf-8') for s in needles]
    counts = [0] * len(nb)
    carry = b''
    with open(path, 'rb') as f:
        while True:
            buf = f.read(CHUNK)
            if not buf:
                break
            s = carry + buf
            parts = s.split(b'\n')
            carry = parts[-1]
            for line in parts[:-1]:
                for j, nd in enumerate(nb):
                    if nd in line:
                        counts[j] += 1
    for j, nd in enumerate(nb):
        if nd in carry:
            counts[j] += 1
    return counts


def main(argv=None):
    ap = argparse.ArgumentParser(description='Line-count probe for aioncore.exe (read-only; verify line-contains semantics).')
    ap.add_argument('--new', required=True, help='new aioncore.exe')
    ap.add_argument('--old', required=True, help='previous aioncore.exe (prev baseline)')
    ap.add_argument('--candidates', required=True, help='candidates JSON (regression / groups / info / recommended)')
    ap.add_argument('--out', default='', help='write the text report to this file (optional; stdout is always printed)')
    ap.add_argument('--json-out', default='', help='write machine-readable JSON results to this file (optional)')
    args = ap.parse_args(argv)

    for p in (args.new, args.old, args.candidates):
        if not os.path.isfile(p):
            sys.stderr.write('ERROR: missing input: %s\n' % p)
            return 2
    cand = load_json(args.candidates)
    regression = [str(s) for s in cand.get('regression', [])]
    groups = []
    for g in cand.get('groups', []):
        groups.append((str(g.get('name', 'group')), [(str(it['id']), str(it['s'])) for it in g.get('items', [])]))
    info = [(str(it['id']), str(it['s'])) for it in cand.get('info', [])]
    recommended = [str(x) for x in cand.get('recommended', [])]

    reg_tags = [('R%02d' % (i + 1)) for i in range(len(regression))]
    item_s = {}
    for tag, s in zip(reg_tags, regression):
        item_s[tag] = s
    for _, items in groups:
        for tag, s in items:
            item_s[tag] = s
    for tag, s in info:
        item_s[tag] = s
    if len(set(item_s.values())) != len(item_s):
        sys.stderr.write('ERROR: candidate strings must be unique across regression/groups\n')
        return 2
    for tag in recommended:
        if tag not in item_s:
            sys.stderr.write('ERROR: recommended id not found in regression/groups: %s\n' % tag)
            return 2

    out_lines = []

    def emit(s=''):
        out_lines.append(s)

    new_sha = sha256_file(args.new)
    old_sha = sha256_file(args.old)
    new_size = os.path.getsize(args.new)
    old_size = os.path.getsize(args.old)
    emit('new  exe: %s bytes=%d sha256=%s' % (args.new, new_size, new_sha))
    emit('prev exe: %s bytes=%d sha256=%s' % (args.old, old_size, old_sha))

    needles = [item_s[t] for t in list(reg_tags) + [t for _, items in groups for t, _ in items] + [t for t, _ in info]]
    tags = list(reg_tags) + [t for _, items in groups for t, _ in items] + [t for t, _ in info]
    new_lines = count_lines(args.new, needles)
    old_lines = count_lines(args.old, needles)
    with open(args.new, 'rb') as f:
        nb = f.read()
    with open(args.old, 'rb') as f:
        ob = f.read()
    new_bytes = [nb.count(s.encode('utf-8')) for s in needles]
    old_bytes = [ob.count(s.encode('utf-8')) for s in needles]
    idx = {t: i for i, t in enumerate(tags)}
    del nb, ob

    emit('')
    emit('%-78s %8s %8s %9s %9s' % ('string', 'newLine', 'oldLine', 'newByte', 'oldByte'))
    emit('')
    emit('== regression (%d) ==' % len(reg_tags))
    for tag in reg_tags:
        i = idx[tag]
        emit('[%s] %-74s %8d %8d %9d %9d' % (tag, item_s[tag], new_lines[i], old_lines[i], new_bytes[i], old_bytes[i]))
    for gname, items in groups:
        emit('')
        emit('== %s ==' % gname)
        for tag, s in items:
            i = idx[tag]
            emit('[%s] %-74s %8d %8d %9d %9d' % (tag, s, new_lines[i], old_lines[i], new_bytes[i], old_bytes[i]))
    if info:
        emit('')
        emit('== info (not counted) ==')
        for tag, s in info:
            i = idx[tag]
            emit('[%s] %-74s %8d %8d %9d %9d' % (tag, s, new_lines[i], old_lines[i], new_bytes[i], old_bytes[i]))

    emit('')
    emit('== verdict ==')
    reg_zero_new = [t for t in reg_tags if new_lines[idx[t]] == 0]
    reg_zero_old = [t for t in reg_tags if old_lines[idx[t]] == 0]
    emit('regression zero newLine in new: %d %s' % (len(reg_zero_new), reg_zero_new))
    emit('regression zero oldLine in prev: %d %s' % (len(reg_zero_old), reg_zero_old))

    rec_rows = []
    bad = []
    for tag in recommended:
        s = item_s[tag]
        i = idx[tag]
        bad_comma = (',' in s)
        ok = (new_lines[i] > 0 and old_lines[i] == 0 and not bad_comma)
        state = 'OK' if ok else ('BAD-COMMA' if bad_comma else ('ZERO-NEW' if new_lines[i] == 0 else 'PREV>0'))
        rec_rows.append({'id': tag, 's': s, 'new_line': new_lines[i], 'old_line': old_lines[i], 'new_byte': new_bytes[i], 'old_byte': old_bytes[i], 'state': state, 'ok': ok})
        emit('%s %-9s newLine=%d oldLine=%d newByte=%d oldByte=%d %s' % (tag, state, new_lines[i], old_lines[i], new_bytes[i], old_bytes[i], s))
        if not ok:
            bad.append(tag)
    emit('')
    emit('recommended: %d items; OK(new>0 & old==0 & no comma): %d/%d ; not-ok=%s' % (len(recommended), len(recommended) - len(bad), len(recommended), bad))

    if args.out:
        d = os.path.dirname(os.path.abspath(args.out))
        if d:
            os.makedirs(d, exist_ok=True)
        with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
            f.write('\n'.join(out_lines) + '\n')
    if args.json_out:
        result = {
            'name': cand.get('name', ''),
            'new': {'path': args.new, 'bytes': new_size, 'sha256': new_sha},
            'old': {'path': args.old, 'bytes': old_size, 'sha256': old_sha},
            'regression': [{'id': t, 's': item_s[t], 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]], 'new_byte': new_bytes[idx[t]], 'old_byte': old_bytes[idx[t]]} for t in reg_tags],
            'groups': [{'name': g, 'items': [{'id': t, 's': s, 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]], 'new_byte': new_bytes[idx[t]], 'old_byte': old_bytes[idx[t]]} for t, s in items]} for g, items in groups],
            'info': [{'id': t, 's': s, 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]], 'new_byte': new_bytes[idx[t]], 'old_byte': old_bytes[idx[t]]} for t, s in info],
            'recommended': rec_rows,
            'recommended_ok': len(rec_rows) - len(bad),
            'recommended_not_ok': bad,
        }
        d = os.path.dirname(os.path.abspath(args.json_out))
        if d:
            os.makedirs(d, exist_ok=True)
        with open(args.json_out, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(result, f, ensure_ascii=False, indent=1)
    # print only after every requested file is written (a failing stdout must never lose --out / --json-out)
    print('\n'.join(out_lines))
    if args.out:
        print('[info] written: ' + args.out)
    if args.json_out:
        print('[info] written: ' + args.json_out)
    return 3 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
