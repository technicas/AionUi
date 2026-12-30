#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Compare two directories file-by-file: relative path + byte size + sha256 (read-only).

Usage: python cmp-dir.py <dirA> <dirB>   (e.g. managed-resources of prev bundle vs new bundle)
Prints only_A / only_B / content_diff counts and IDENTICAL=True|False.
Exit: 0 ok (IDENTICAL True or False is reported in the output, not the exit code); 2 input error.
"""
import hashlib
import os
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')


def walk(root):
    d = {}
    for dp, _, fn in os.walk(root):
        for f in fn:
            p = os.path.join(dp, f)
            rel = os.path.relpath(p, root).replace('\\', '/')
            h = hashlib.sha256(open(p, 'rb').read()).hexdigest()
            d[rel] = (os.path.getsize(p), h)
    return d


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 2:
        sys.stderr.write('usage: cmp-dir.py <dirA> <dirB>\n')
        return 2
    a, b = argv
    for p in (a, b):
        if not os.path.isdir(p):
            sys.stderr.write('ERROR: not a directory: %s\n' % p)
            return 2
    da, db = walk(a), walk(b)
    only_a = sorted(set(da) - set(db))
    only_b = sorted(set(db) - set(da))
    diff = sorted(k for k in set(da) & set(db) if da[k] != db[k])
    print('A=%s files=%d' % (a, len(da)))
    print('B=%s files=%d' % (b, len(db)))
    print('only_A=%d %s' % (len(only_a), only_a[:10]))
    print('only_B=%d %s' % (len(only_b), only_b[:10]))
    print('content_diff=%d %s' % (len(diff), diff[:10]))
    print('IDENTICAL=%s' % (not only_a and not only_b and not diff))
    return 0


if __name__ == '__main__':
    sys.exit(main())
