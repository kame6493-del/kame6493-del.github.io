# -*- coding: utf-8 -*-
"""サイトマップを作り直す(1系統・yurustudio.github.io だけ)。

    python tools/build_sitemap.py            書く
    python tools/build_sitemap.py --dry-run  数だけ出す

- リポジトリの HTML を全部歩いて集める。
- 入れない物: noindex・meta refresh・canonical が別のページを指す物・canonical が無くて description も無い物・
  play/ の写し(play_test/)・共有を受け取る画面(futaricho/r/)・404・確認ファイル。
- lastmod は git の最後のコミット日(まだコミットしていないファイルは今日)。
- 置き場: /sitemap_index.xml(索引) → /sitemaps/<区分>.xml(q・exam・kobun・apps)。1本は 5,000件・5MB まで(Google の上限は 5万件・50MB)。
- robots.txt の Sitemap 行もここで書く。
- 古い sitemap.xml・sitemap-yuru.xml・sitemaps/sm-*.xml は消す(2系統が並ぶと、どれが正か分からなくなるため)。
"""
import datetime
import os
import re
import sys
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_kit as S

ROOT = str(S.ROOT)
LIMIT = 5000
SKIP_DIRS = {".git", "__pycache__", "node_modules", "tools", "common", "img", "video", "sitemaps"}
APP_SCREEN = re.compile(r"^/(?:[^/]+/)*play_test/|^/futaricho/r/")  # 写しと、共有を受け取る画面
SKIP_FILES = re.compile(r"^/(404\.html|google[0-9a-f]+\.html|[0-9a-f]{32}\.txt)$")


def section(path):
    top = path.strip("/").split("/")[0] if path != "/" else ""
    if top == "q":
        return "q"
    if top in ("exam", "blog"):
        return "exam"
    if top == "kobun":
        return "kobun"
    return "apps"


def collect():
    dates = S.git_dates()
    today = datetime.date.today().isoformat()
    rows, skipped = [], {}
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = sorted(d for d in dns if d not in SKIP_DIRS and not d.startswith("."))
        for fn in sorted(fns):
            if not fn.endswith(".html"):
                continue
            full = os.path.join(dp, fn)
            rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
            path = S.path_of_file(rel)
            why = None
            if SKIP_FILES.match(path):
                why = "file"
            elif APP_SCREEN.match(path):
                why = "app_screen"
            else:
                s = open(full, encoding="utf-8", errors="replace").read()
                can = S.canonical(s)
                if S.is_noindex(s):
                    why = "noindex"
                elif re.search(r'http-equiv=["\']refresh', s, re.I):
                    why = "refresh"
                elif can and can.rstrip("/") != S.url_of(path).rstrip("/") and can != S.url_of(path) + "index.html":
                    why = "canonical_other"
                elif not can and not S.meta(s, name="description"):
                    why = "no_canonical_no_desc"
            if why:
                skipped.setdefault(why, []).append(path)
                continue
            rows.append((section(path), S.url_of(path), dates.get(rel, (today, today))[1] or today))
    return rows, skipped


def write(rows):
    out_dir = os.path.join(ROOT, "sitemaps")
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        if f.endswith(".xml"):
            os.remove(os.path.join(out_dir, f))
    for old in ("sitemap.xml", "sitemap-yuru.xml"):
        p = os.path.join(ROOT, old)
        if os.path.exists(p):
            os.remove(p)
    groups = {}
    for sec, u, d in rows:
        groups.setdefault(sec, []).append((u, d))
    files = []
    for sec in sorted(groups):
        items = sorted(groups[sec])
        for i in range(0, len(items), LIMIT):
            chunk = items[i:i + LIMIT]
            name = sec + ("" if len(items) <= LIMIT else f"-{i // LIMIT + 1}") + ".xml"
            body = "".join(f"<url><loc>{escape(u)}</loc><lastmod>{d}</lastmod></url>\n" for u, d in chunk)
            xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                   + body + "</urlset>\n")
            assert len(xml.encode()) < 5 * 1024 * 1024
            with open(os.path.join(out_dir, name), "w", encoding="utf-8", newline="\n") as f:
                f.write(xml)
            files.append((name, max(d for _, d in chunk), len(chunk)))
    idx = ('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "".join(f"<sitemap><loc>{S.BASE}/sitemaps/{n}</loc><lastmod>{d}</lastmod></sitemap>\n" for n, d, _ in files)
           + "</sitemapindex>\n")
    with open(os.path.join(ROOT, "sitemap_index.xml"), "w", encoding="utf-8", newline="\n") as f:
        f.write(idx)
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8", newline="\n") as f:
        f.write(f"User-agent: *\nAllow: /\nSitemap: {S.BASE}/sitemap_index.xml\n")
    return files


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    rows, skipped = collect()
    print("入れる", len(rows), " 入れない", {k: len(v) for k, v in skipped.items()})
    if "--dry-run" in argv:
        return rows, skipped
    for n, d, c in write(rows):
        print(f"  sitemaps/{n}  {c}件  lastmod {d}")
    return rows, skipped


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
