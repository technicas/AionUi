#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Line-count probe for an app.asar (Electron package) against the previous asar.

READ-ONLY: reads two asar files (new vs previous) and a candidates JSON, counts lines that
contain each literal (verify-fork-pack.ps1 semantics: split on b'\\n', count lines containing
the UTF-8 literal) and prints a table + verdict. Writes only files explicitly requested via
--out / --json-out. No fork-specific string is hard-coded here.

Candidates JSON:
{
  "name": "forkNN-asar",
  "builtin": [ {"s": "contextWindow", "req": "gt0"},
               {"s": "toolSteps", "req": "eq", "n": 33},
               {"s": "turn-activity-tail", "req": "range", "min": 1, "max": 2}, ... ],   # optional: verify built-in checks
  "regression": ["...", ...],
  "groups": [ {"name": "candidates", "items": [{"id": "X1", "s": "..."}, ...]} ],
  "info": [ {"id": "I1", "s": "..."} ],
  "recommended": ["X1", "X33", ...]     # ids, in order; must be newLine>0 & oldLine==0 & no ASCII comma
}
Verdict: recommended item OK = newLine > 0 and oldLine == 0 and no ASCII comma; regression zero hits
are printed as info only (`regression: new>0 … zero=…`) and do NOT change the exit code. builtin
checks are evaluated with their req (gt0 / eq N / range min..max) and the toolSteps display line uses
the builtin entry's own expected value (no hard-coded number). stdout is forced to UTF-8
(errors=replace); --out / --json-out are written before anything is printed.
Exit: 0 ok; 2 usage/input error; 3 recommended item not OK (or --strict-builtin and a builtin mismatch).
"""
import argparse
import hashlib
import json
import os
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8 so
# non-GBK candidate strings (Japanese/Korean locale strings etc.) never raise UnicodeEncodeError.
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


def builtin_ok(req, n, val):
    if req == 'gt0':
        return val > 0
    if req == 'eq':
        return val == n
    if req == 'range':
        return n[0] <= val <= n[1]
    return False


def main(argv=None):
    ap = argparse.ArgumentParser(description='Line-count probe for app.asar (read-only; verify line-contains semantics).')
    ap.add_argument('--new', required=True, help='new app.asar (e.g. pack-out-p<NNNN>-fork<NN>/win-unpacked/resources/app.asar)')
    ap.add_argument('--old', required=True, help='previous app.asar (prev baseline)')
    ap.add_argument('--candidates', required=True, help='candidates JSON (builtin / regression / groups / info / recommended)')
    ap.add_argument('--out', default='', help='write the text report to this file (optional; stdout is always printed)')
    ap.add_argument('--json-out', default='', help='write machine-readable JSON results to this file (optional)')
    ap.add_argument('--strict-builtin', action='store_true', help='exit 3 when any builtin check mismatches (toolSteps etc.)')
    args = ap.parse_args(argv)

    for p in (args.new, args.old, args.candidates):
        if not os.path.isfile(p):
            sys.stderr.write('ERROR: missing input: %s\n' % p)
            return 2
    cand = load_json(args.candidates)
    builtin = []
    for b in cand.get('builtin', []):
        req = str(b.get('req', 'gt0'))
        builtin.append((str(b['s']), req, b.get('n'), b.get('min'), b.get('max')))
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
    b_tags = [('B%02d' % (i + 1)) for i in range(len(builtin))]
    for tag, b in zip(b_tags, builtin):
        item_s[tag] = b[0]
    for tag, s in info:
        item_s['I:' + tag] = s
    if len(set(item_s.values())) != len(item_s):
        sys.stderr.write('ERROR: candidate strings must be unique across builtin/regression/groups/info\n')
        return 2
    for tag in recommended:
        if tag not in item_s or tag in b_tags:
            sys.stderr.write('ERROR: recommended id not found in regression/groups: %s\n' % tag)
            return 2

    out_lines = []

    def emit(s=''):
        out_lines.append(s)

    new_sha = sha256_file(args.new)
    old_sha = sha256_file(args.old)
    new_size = os.path.getsize(args.new)
    old_size = os.path.getsize(args.old)
    emit('new  asar: %s bytes=%d sha256=%s' % (args.new, new_size, new_sha))
    emit('prev asar: %s bytes=%d sha256=%s' % (args.old, old_size, old_sha))

    all_tags = b_tags + reg_tags + [t for _, items in groups for t, _ in items] + ['I:' + t for t, _ in info]
    needles = [item_s[t] for t in all_tags]
    new_lines = count_lines(args.new, needles)
    old_lines = count_lines(args.old, needles)
    idx = {t: i for i, t in enumerate(all_tags)}

    emit('')
    emit('%-46s %8s %8s' % ('string', 'newLine', 'oldLine'))
    builtin_bad = []
    if builtin:
        emit('')
        emit('== builtin (%d) ==' % len(builtin))
        for tag, (s, req, n, mn, mx) in zip(b_tags, builtin):
            nl_, ol_ = new_lines[idx[tag]], old_lines[idx[tag]]
            if req == 'gt0':
                ok = nl_ > 0; exp = 'gt0'
            elif req == 'eq':
                ok = nl_ == n; exp = 'eq %s' % n
            else:
                ok = (mn is not None and mx is not None and mn <= nl_ <= mx); exp = 'range %s..%s' % (mn, mx)
            if not ok:
                builtin_bad.append(s)
            emit('%-46s %8d %8d   [%s] %s  (old %d)' % (s, nl_, ol_, exp, 'OK' if ok else 'MISMATCH', ol_))
    emit('')
    emit('== regression (%d) ==' % len(reg_tags))
    for tag in reg_tags:
        emit('%-46s %8d %8d' % (item_s[tag], new_lines[idx[tag]], old_lines[idx[tag]]))
    for gname, items in groups:
        emit('')
        emit('== %s ==' % gname)
        for tag, s in items:
            emit('[%s] %-42s %8d %8d' % (tag, s, new_lines[idx[tag]], old_lines[idx[tag]]))
    if info:
        emit('')
        emit('== info (not counted) ==')
        for tag, s in info:
            emit('[%s] %-42s %8d %8d' % (tag, s, new_lines[idx['I:' + tag]], old_lines[idx['I:' + tag]]))

    emit('')
    emit('== verdict ==')
    emit('builtin checks: %d/%d OK ; mismatch=%s' % (len(builtin) - len(builtin_bad), len(builtin), builtin_bad))
    for tag, (s, req, n, mn, mx) in zip(b_tags, builtin):
        if 'toolSteps' in s:
            # dynamic display line: no hard-coded expected value (uses the builtin entry's own req/n)
            if req == 'eq' and n is not None:
                emit('toolSteps new=%d old=%d ; new==%d: %s' % (new_lines[idx[tag]], old_lines[idx[tag]], n, new_lines[idx[tag]] == n))
            else:
                emit('toolSteps new=%d old=%d ; check=%s' % (new_lines[idx[tag]], old_lines[idx[tag]], 'OK' if s not in builtin_bad else 'MISMATCH'))
    reg_zero = [t for t in reg_tags if new_lines[idx[t]] <= 0]
    emit('regression: new>0 %d/%d ; zero=%s' % (len(reg_tags) - len(reg_zero), len(reg_tags), reg_zero))
    rec_rows = []
    bad = []
    for tag in recommended:
        s = item_s[tag]
        i = idx[tag]
        bad_comma = (',' in s)
        ok = (new_lines[i] > 0 and old_lines[i] == 0 and not bad_comma)
        state = 'OK' if ok else ('BAD-COMMA' if bad_comma else ('ZERO' if new_lines[i] == 0 else 'OLD>0'))
        rec_rows.append({'id': tag, 's': s, 'new_line': new_lines[i], 'old_line': old_lines[i], 'state': state, 'ok': ok})
        emit('%s %-9s newLine=%d oldLine=%d %s' % (tag, state, new_lines[i], old_lines[i], s))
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
            'builtin': [{'s': s, 'req': req, 'n': n, 'min': mn, 'max': mx, 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]], 'ok': (s not in builtin_bad)} for t, (s, req, n, mn, mx) in zip(b_tags, builtin)],
            'builtin_not_ok': builtin_bad,
            'regression': [{'id': t, 's': item_s[t], 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]]} for t in reg_tags],
            'groups': [{'name': g, 'items': [{'id': t, 's': s, 'new_line': new_lines[idx[t]], 'old_line': old_lines[idx[t]]} for t, s in items]} for g, items in groups],
            'info': [{'id': t, 's': s, 'new_line': new_lines[idx['I:' + t]], 'old_line': old_lines[idx['I:' + t]]} for t, s in info],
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
    if bad:
        return 3
    if args.strict_builtin and builtin_bad:
        return 3
    return 0


if __name__ == '__main__':
    sys.exit(main())
