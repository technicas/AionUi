#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Read-only placeholder inventory for docs/fork (or any docs tree).

Walks the .md files under --root and reports every occurrence of the placeholder token(s)
(default: 待回填（...） patterns and common leftovers) with file:line, count and a short
context snippet. Also lists optional extra tokens (--extra-token) on lines that mention
--extra-scope (default: fork.) when --extra-token is given. Writes only --out (optional).

Usage:
  python inventory.py --root D:\\AionUi\\AionUi\\docs\\fork [--token "待回填（"] [--extra-token "A=…"] [--out inventory.txt]
Exit: 0 ok; 2 usage/input error. (A non-empty inventory is NOT an error: it is the dry-run view.)
"""
import argparse
import os
import re
import sys

# Windows: stdout redirected/piped with `python -I` defaults to the ANSI code page (gbk); force UTF-8 so
# non-GBK characters in the inventory context (e.g. U+2212 minus in docs text) never raise UnicodeEncodeError.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')


def main(argv=None):
    ap = argparse.ArgumentParser(description='Placeholder inventory for docs/fork (read-only).')
    ap.add_argument('--root', required=True, help='docs root to scan (e.g. D:\\AionUi\\AionUi\\docs\\fork)')
    ap.add_argument('--token', default='待回填（', help='placeholder prefix to match: matches <token> ... ） / token alone (default: 待回填（)')
    ap.add_argument('--extra-token', action='append', default=[], help='extra literal token to look for (repeatable), e.g. "A=…" or "<HEAD>"')
    ap.add_argument('--extra-scope', default='fork.', help='only report --extra-token hits on lines containing this scope word (default: fork.)')
    ap.add_argument('--out', default='', help='write the inventory text to this file (optional; stdout is always printed)')
    args = ap.parse_args(argv)

    if not os.path.isdir(args.root):
        sys.stderr.write('ERROR: --root is not a directory: %s\n' % args.root)
        return 2
    tok = args.token
    # placeholder pattern: "待回填（…）" style (non-greedy to the closing full-width paren) or the bare token
    pats = [re.compile(re.escape(tok) + r'[^）\n]*）'), re.compile(re.escape(tok))]
    out = []
    total_tokens = 0
    for dp, _, fn in os.walk(args.root):
        for f in sorted(fn):
            if not f.endswith('.md'):
                continue
            p = os.path.join(dp, f)
            rel = os.path.relpath(p, args.root).replace('\\', '/')
            try:
                lines = open(p, 'rb').read().decode('utf-8').split('\n')
            except UnicodeDecodeError:
                continue
            for i, l in enumerate(lines, 1):
                # prefer the longest pattern; avoid double counting the inner token
                ms = []
                used = []
                for m in pats[0].finditer(l):
                    ms.append(m)
                    used.append((m.start(), m.end()))
                for m in pats[1].finditer(l):
                    if any(a <= m.start() < b for a, b in used):
                        continue
                    ms.append(m)
                ms.sort(key=lambda m: m.start())
                if ms:
                    total_tokens += len(ms)
                    out.append('%s:%d  tokens=%d' % (rel, i, len(ms)))
                    for m in ms:
                        s = max(0, m.start() - 90)
                        e = min(len(l), m.end() + 90)
                        out.append('    @%d [%s]  ...%s...' % (m.start(), m.group(0), l[s:e]))
                elif args.extra_token:
                    for o in args.extra_token:
                        if o in l and (args.extra_scope in l if args.extra_scope else True):
                            out.append('%s:%d  [other:%s]  %s' % (rel, i, o, l[:600]))
                            break
    txt = '\n'.join(out) + ('\n' if out else '')
    head = 'inventory lines=%d bytes=%d placeholders=%d' % (len(out), len(txt.encode('utf-8')), total_tokens)
    # write --out BEFORE printing: a failing stdout must never lose the result file
    if args.out:
        d = os.path.dirname(os.path.abspath(args.out))
        if d:
            os.makedirs(d, exist_ok=True)
        open(args.out, 'w', encoding='utf-8', newline='\n').write(txt)
    print(head)
    print(txt, end='')
    if args.out:
        print('[info] written: ' + args.out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
