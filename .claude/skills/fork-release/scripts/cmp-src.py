#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Compare the file lists (relative paths) of two source directories (read-only).

Usage: python cmp-src.py --a D:\\AionUi\\.build\\aioncore-src-p<prev> --b D:\\AionUi\\.build\\aioncore-src-p<new>
Prints file counts, only_in_b (new files), only_in_a (removed files) and common count.
Exit: 0 ok; 2 input error.
"""
import argparse
import os
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')


def walk(root):
    out = set()
    for dp, _, fn in os.walk(root):
        for f in fn:
            out.add(os.path.relpath(os.path.join(dp, f), root).replace('\\', '/'))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='Compare relative file lists of two directories (read-only).')
    ap.add_argument('--a', required=True, help='first directory (e.g. previous source)')
    ap.add_argument('--b', required=True, help='second directory (e.g. new source)')
    args = ap.parse_args(argv)
    for p in (args.a, args.b):
        if not os.path.isdir(p):
            sys.stderr.write('ERROR: not a directory: %s\n' % p)
            return 2
    sa, sb = walk(args.a), walk(args.b)
    print('A=%s files=%d' % (args.a, len(sa)))
    print('B=%s files=%d' % (args.b, len(sb)))
    print('only_in_B=%d: %s' % (len(sb - sa), sorted(sb - sa)))
    print('only_in_A=%d: %s' % (len(sa - sb), sorted(sa - sb)))
    print('common=%d' % len(sa & sb))
    return 0


if __name__ == '__main__':
    sys.exit(main())
