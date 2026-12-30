#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extract a git-archive tar into a fresh source directory using Python tarfile.

Why: Windows tar/bsdtar may mangle non-ASCII (UTF-8) member names; tarfile with
filter='data' keeps them. Refuses to touch an existing --dst (never deletes a directory).

Usage:
  git -C <AionCore repo> archive <commit> -o <src.tar>
  python extract-src.py --tar <src.tar> --dst D:\\AionUi\\.build\\aioncore-src-p<NNNN> [--show <relpath>]
Prints the extracted file count (and the listing of --show, e.g. a directory with a non-ASCII name).
Exit: 0 ok; 2 input error (missing tar / dst already exists).
"""
import argparse
import os
import tarfile
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8 so
# non-ASCII member names (e.g. `--show` listings) never raise UnicodeEncodeError.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')


def main(argv=None):
    ap = argparse.ArgumentParser(description='Extract git archive tar with Python tarfile (UTF-8 names kept).')
    ap.add_argument('--tar', required=True, help='source tar produced by git archive')
    ap.add_argument('--dst', required=True, help='destination directory (must not exist)')
    ap.add_argument('--show', default='', help='optional relative path inside dst to list after extraction')
    args = ap.parse_args(argv)
    if not os.path.isfile(args.tar):
        sys.stderr.write('ERROR: missing tar: %s\n' % args.tar)
        return 2
    if os.path.exists(args.dst):
        sys.stderr.write('DST_EXISTS_UNEXPECTED: %s (refusing to delete/overwrite)\n' % args.dst)
        return 2
    os.makedirs(args.dst)
    n_members = 0
    with tarfile.open(args.tar) as t:
        try:
            t.extractall(args.dst, filter='data')
        except TypeError:  # Python < 3.12 has no filter argument
            t.extractall(args.dst)
        try:
            n_members = len(t.getmembers())
        except Exception:
            n_members = -1
    n = sum(len(f) for _, _, f in os.walk(args.dst))
    print('extracted files=%d (tar members=%d)' % (n, n_members))
    if args.show:
        p = os.path.join(args.dst, args.show)
        print('%s: %s' % (args.show, sorted(os.listdir(p)) if os.path.isdir(p) else '(missing)'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
