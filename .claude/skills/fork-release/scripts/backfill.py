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

Behaviour: the rules are validated BEFORE any file is read/replaced — an empty or non-string `find`
(an empty find would corrupt every file via bytes.replace(b'', ...)), a non-string `replace`, a rule
missing find/replace or an invalid `count` exits 2 with nothing written. Then every .md under --docs
is loaded; rules are applied in order (literal replace, all files); any rule whose hit count does not
match (or is 0 when no count is given) fails the run; any residual token left after the rules fails the
run. Only when everything is OK: dry-run prints the plan; --apply first copies every scanned .md into
--backup-dir and then writes the changed files. --apply REQUIRES an explicit --backup-dir, and the
backup dir must not be inside --docs (a backup inside docs would be scanned by later runs). Only
local drive-letter paths are accepted: a --docs or --backup-dir value that is a UNC / network /
device / extended-length path is rejected outright (exit 2, nothing written). The prefix test
strips leading/trailing whitespace and normalises every '/' to a backslash first, so mixed-slash
and leading-whitespace forms (two backslashes, two slashes, backslash-slash, slash-backslash, or
blanks/tabs followed by any of these) are rejected too, as are the admin-share alias of this drive
and the question-mark device form or its UNC form; a whitespace-only --backup-dir is rejected as
blank (exit 2). Relative local paths (e.g. "bk" or ".\\bk") stay allowed and resolve against the
current working directory. For local paths the containment test resolves both sides with
os.path.realpath -- junctions / symlinks / existing 8.3 short names -- and compares them after
os.path.normcase, so a different drive-letter / directory case, slash style or a directory alias
pointing inside --docs cannot bypass it. Two fail-closed defences: if either realpath-resolved
path still starts with two backslashes (it resolved to a UNC / network path) the run is refused
(exit 2), and if realpath raises OSError the run is refused as well (exit 2). Nothing is written
on failure.

stdout is forced to UTF-8 (errors=replace). With --apply every write happens BEFORE anything is
printed (a failing stdout must never lose the written state or the report).

Usage:
  python backfill.py --docs D:\\AionUi\\AionUi\\docs\\fork --map map.json --backup-dir D:\\AionUi\\.build\\tmp\\p<NNNN>\\before_docs [--apply]
Exit: 0 ok (dry-run OK / APPLIED); 1 validation failed (nothing written); 2 usage/input error.
"""
import argparse
import hashlib
import io
import json
import os
import shutil
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def _real(p):
    """Resolve a path for the containment test: os.path.realpath (follows junctions / symlinks and
    expands existing 8.3 short names on Windows), strip a leading extended-length prefix (\\\\?\\UNC\\
    -> \\\\server\\share, \\\\?\\ -> plain) and normcase. Raises OSError when realpath cannot resolve
    the path; the caller then refuses the run (fail-closed, exit 2). UNC-like entry paths (any mixed
    slash / leading-whitespace form) are rejected before _real(); the caller also refuses any result
    that still starts with two backslashes (resolved to UNC / network) as a second line of defence;
    the strip below is kept as defense."""
    r = os.path.realpath(p)
    if r.startswith('\\\\?\\UNC\\'):
        r = '\\\\' + r[8:]
    elif r.startswith('\\\\?\\'):
        r = r[4:]
    return os.path.normcase(r)


def _is_unc_or_device(p):
    """True for UNC / network / device / extended-length paths in any mixed form. The value is
    stripped of leading/trailing whitespace and every '/' is normalised to a backslash first, then a
    leading double backslash means UNC / network / device / extended-length (server share, admin
    share alias, question-mark device prefix and its UNC form, dot device prefix, forward-slash UNC,
    and mixed forms such as backslash-slash or slash-backslash). Such paths are rejected by the
    containment check because commonpath() cannot relate them to a local drive-letter --docs path
    (it raised ValueError, which used to be read as "outside"). Relative local paths ('.\\bk', 'bk')
    and single leading '/' root-relative forms are not UNC-like and stay allowed."""
    q = p.strip().replace('/', '\\')
    return q.startswith('\\\\')


def validate_spec(spec):
    """Return None when ok, else an error message (pure; touches no file)."""
    if not isinstance(spec, dict):
        return 'mapping JSON must be an object with rules[]'
    rules = spec.get('rules', [])
    residual = spec.get('residual', ['待回填'])
    if not isinstance(rules, list) or not rules:
        return 'mapping has no rules'
    for i, rule in enumerate(rules):
        n = i + 1
        if not isinstance(rule, dict):
            return 'rule #%d is not an object' % n
        if 'find' not in rule or 'replace' not in rule:
            return 'rule #%d needs find/replace' % n
        if not isinstance(rule['find'], str) or rule['find'] == '':
            return 'rule #%d has an empty or non-string find (an empty find would corrupt every file)' % n
        if not isinstance(rule['replace'], str):
            return 'rule #%d has a non-string replace' % n
        if 'count' in rule and rule['count'] is not None:
            c = rule['count']
            if isinstance(c, bool) or not isinstance(c, int) or c < 0:
                return 'rule #%d has an invalid count (expect a non-negative integer)' % n
    if not isinstance(residual, list) or any((not isinstance(t, str)) or t == '' for t in residual):
        return 'residual must be a list of non-empty strings'
    return None


def main(argv=None):
    ap = argparse.ArgumentParser(description='Generic placeholder backfill (dry-run default; --apply writes).')
    ap.add_argument('--docs', required=True, help='docs root (scans every .md recursively)')
    ap.add_argument('--map', required=True, help='mapping JSON (rules / residual)')
    ap.add_argument('--backup-dir', default='', help='backup directory for the pre-apply copies (REQUIRED with --apply; must not be inside --docs)')
    ap.add_argument('--apply', action='store_true', help='write the changed files (after backing up all scanned .md)')
    args = ap.parse_args(argv)

    if args.backup_dir and not args.backup_dir.strip():
        sys.stderr.write('ERROR: --backup-dir is blank (whitespace only); give a real local directory path (nothing written)\n')
        return 2
    if _is_unc_or_device(args.docs):
        sys.stderr.write('ERROR: --docs must be a local drive-letter path; UNC / network / device / extended-length paths (a leading double-backslash or double-slash in any slash mix, or leading whitespace before one) are rejected (nothing written)\n')
        return 2
    if args.backup_dir and _is_unc_or_device(args.backup_dir):
        sys.stderr.write('ERROR: --backup-dir must be a local drive-letter path; UNC / network / device / extended-length paths (a leading double-backslash or double-slash in any slash mix, or leading whitespace before one, e.g. an admin-share alias of this drive or a question-mark device prefix) are rejected (nothing written)\n')
        return 2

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
    err = validate_spec(spec)
    if err:
        sys.stderr.write('ERROR: %s (nothing written)\n' % err)
        return 2
    rules = spec.get('rules', [])
    residual = spec.get('residual', ['待回填'])

    if args.apply and not args.backup_dir:
        sys.stderr.write('ERROR: --apply requires an explicit --backup-dir (e.g. D:\\AionUi\\.build\\tmp\\p<TaskId>\\before_docs); refusing to guess a backup location (nothing written)\n')
        return 2
    if args.backup_dir:
        babs = os.path.abspath(args.backup_dir)
        dabs = os.path.abspath(args.docs)
        try:
            # Local drive-letter paths only (UNC / device prefixes in any mixed slash / leading
            # whitespace form are rejected above). Resolve both sides first: os.path.realpath
            # follows junctions / symlinks / existing 8.3 short names, then normcase; a different
            # case, slash style or a directory alias pointing inside --docs cannot bypass the
            # containment test. Second line of defence (catch-all): a resolved path that still
            # starts with a double backslash resolved to a UNC / network path -> refuse (fail-closed).
            # Different drives make commonpath raise ValueError -> not inside (decided below).
            br = _real(babs)
            dr = _real(dabs)
            for label, res in (('--backup-dir', br), ('--docs', dr)):
                if res.startswith('\\\\'):
                    sys.stderr.write('ERROR: %s resolves to a UNC / network path (%s); refusing --backup-dir (fail-closed, nothing written)\n' % (label, res))
                    return 2
            inside = (os.path.commonpath([br, dr]) == dr)
        except ValueError:
            inside = False
        except OSError as e:
            # fail-closed: realpath could not resolve the paths (permissions / unusual link), so the
            # containment cannot be decided -- refuse (exit 2) instead of falling back to a weaker
            # lexical comparison that could fail open.
            sys.stderr.write('ERROR: containment check failed: os.path.realpath raised OSError (%s); refusing --backup-dir (fail-closed, nothing written)\n' % e)
            return 2
        if inside:
            sys.stderr.write('ERROR: --backup-dir must not be inside --docs (it would be scanned by later runs): %s (nothing written)\n' % args.backup_dir)
            return 2

    out = []

    def emit(s=''):
        out.append(s)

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
    emit('files=%d' % len(files))

    ok = True
    for i, rule in enumerate(rules):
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
        emit('[%s] count=%d expected=%s :: %s :: %s' % ('OK' if good else 'MISMATCH', total, exp_txt, label, ', '.join(per)))

    for token in residual:
        tb = str(token).encode('utf-8')
        tot = sum(conns[f].count(tb) for f in files)
        st = 'OK' if tot == 0 else 'RESIDUAL'
        if tot != 0:
            ok = False
        emit('[%s] residual %r = %d' % (st, token, tot))

    changed = [f for f in files if sha256_bytes(conns[f]) != before_hash[f]]
    emit('changed files=%d :: %s' % (len(changed), ', '.join(os.path.relpath(f, args.docs) for f in changed)))
    if not ok:
        emit('RESULT: FAIL (nothing written)')
        print('\n'.join(out))
        return 1
    if not args.apply:
        emit('RESULT: DRY-RUN OK (nothing written)')
        print('\n'.join(out))
        return 0

    backup = args.backup_dir
    os.makedirs(backup, exist_ok=True)
    for f in files:
        rel = os.path.relpath(f, args.docs)
        dst = os.path.join(backup, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(f, dst)
    for f in changed:
        open(f, 'wb').write(conns[f])
    emit('backup=%s (files=%d)' % (backup, len(files)))
    emit('written files=%d' % len(changed))
    for f in changed:
        emit('  %s sha256 %s' % (os.path.relpath(f, args.docs), sha256_bytes(conns[f])))
    emit('RESULT: APPLIED')
    # printed only after all writes are done
    print('\n'.join(out))
    return 0


if __name__ == '__main__':
    sys.exit(main())
