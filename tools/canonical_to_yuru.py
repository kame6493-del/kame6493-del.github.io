# -*- coding: utf-8 -*-
"""canonical・og:url・構造化データ(JSON-LD)の中の URL だけを kame6493-del.github.io → yurustudio.github.io に替える。
本文・リンク・画像・広告は触らない。何度流しても同じ結果。

    python tools/canonical_to_yuru.py [--dry-run]
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_kit as S

CANON_RE = re.compile(r'(<link\s+rel=["\']canonical["\']\s+href=["\'])' + re.escape(S.OLD_BASE), re.I)
OGURL_RE = re.compile(r'(<meta\s+property=["\']og:url["\']\s+content=["\'])' + re.escape(S.OLD_BASE), re.I)
LD_RE = re.compile(r'(<script[^>]+application/ld\+json[^>]*>)(.*?)(</script>)', re.I | re.S)


def fix(s):
    n = [0, 0, 0]

    def c(m, i):
        n[i] += 1
        return m.group(1) + S.BASE
    s = CANON_RE.sub(lambda m: c(m, 0), s)
    s = OGURL_RE.sub(lambda m: c(m, 1), s)

    def ld(m):
        body = m.group(2)
        if S.OLD_BASE in body:
            n[2] += 1
            body = body.replace(S.OLD_BASE, S.BASE)
        return m.group(1) + body + m.group(3)
    s = LD_RE.sub(ld, s)
    return s, n


def main():
    dry = "--dry-run" in sys.argv
    tot = [0, 0, 0]
    files = 0
    for dp, dns, fns in os.walk(S.ROOT):
        dns[:] = [d for d in dns if not d.startswith(".") and d not in ("__pycache__", "node_modules")]
        for fn in fns:
            if not fn.endswith(".html"):
                continue
            p = os.path.join(dp, fn)
            with open(p, encoding="utf-8", newline="") as f:
                s = f.read()
            t, n = fix(s)
            if t != s:
                files += 1
                tot = [a + b for a, b in zip(tot, n)]
                if not dry:
                    with open(p, "w", encoding="utf-8", newline="") as f:
                        f.write(t)
    print(f"{'dry-run ' if dry else ''}files {files} canonical {tot[0]} og:url {tot[1]} json-ld {tot[2]}")


if __name__ == "__main__":
    main()
