# -*- coding: utf-8 -*-
"""出す前の点検(2026-12-09)。push の前に必ず流す。問題があれば終了コード 1。

    python tools/site_check.py            点検して一覧を出す
    python tools/site_check.py --verbose  警告の中身も全部出す

止める物(エラー)
- canonical が yurustudio.github.io 以外のドメインを指している
- サイトマップの形が壊れている・大きすぎる・robots.txt から指していない
- サイトマップとページの食い違い(載っているのにファイルが無い・noindex・canonical が別を指す/載るべきページが載っていない)
- サイトの中のリンク切れ(href・src。<script> の中は見ない)。tools/site_check_ignore.txt に書いた物は除く
警告(止めない)
- 検索に出すページの description が無い・短い(30字未満)
- 孤立ページ(検索に出すページなのに、ほかのページから1本もリンクが無い)
- 検索に出すページに canonical が無い
"""
import os
import re
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from urllib.parse import unquote, urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_kit as S
import build_sitemap as SM

ROOT = str(S.ROOT)
HOSTS = ("yurustudio.github.io", "kame6493-del.github.io")
LINK_RE = re.compile(r'<(?:a|link|img|script|source|iframe|video)\b[^>]*?\s(?:href|src)\s*=\s*["\']([^"\']+)["\']', re.I)
SCRIPT_RE = re.compile(r"<script\b[^>]*>.*?</script\s*>", re.I | re.S)
COMMENT_RE = re.compile(r"<!--.*?-->", re.S)
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


def load_ignore():
    p = os.path.join(ROOT, "tools", "site_check_ignore.txt")
    if not os.path.exists(p):
        return set()
    return {l.strip() for l in open(p, encoding="utf-8") if l.strip() and not l.startswith("#")}


def resolve(page_path, href):
    """サイトの中のリンクなら、(サイトのパス, ファイルの候補) を返す。外なら None。"""
    href = href.strip()
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "blob:", "sms:", "intent:", "{", "$")):
        return None
    if "${" in href or "{{" in href:
        return None
    u = urlsplit(href)
    if u.scheme in ("http", "https"):
        if u.netloc not in HOSTS:
            return None
        path = u.path or "/"
    elif u.scheme or href.startswith("//"):
        return None
    else:
        if href.startswith("/"):
            path = u.path
        else:
            base = page_path if page_path.endswith("/") else page_path.rsplit("/", 1)[0] + "/"
            path = os.path.normpath(base + u.path).replace("\\", "/")
            if u.path.endswith("/") and not path.endswith("/"):
                path += "/"
            if u.path == "":
                return None
    path = unquote(path)
    if path.startswith("/kachimake-site/"):
        return None  # 別のリポジトリ(kame6493-del.github.io/kachimake-site)
    return path


def exists(path):
    rel = path.lstrip("/")
    full = os.path.join(ROOT, rel)
    if path.endswith("/"):
        return os.path.exists(os.path.join(full, "index.html"))
    if os.path.isfile(full):
        return True
    return os.path.exists(os.path.join(full, "index.html"))


def main():
    verbose = "--verbose" in sys.argv
    ignore = load_ignore()
    errors = defaultdict(list)
    warns = defaultdict(list)

    # --- ページを全部読む
    pages = {}
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = [d for d in dns if not d.startswith(".") and d not in ("__pycache__", "node_modules", "tools")]
        for fn in fns:
            if fn.endswith(".html"):
                full = os.path.join(dp, fn)
                rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
                pages[S.path_of_file(rel)] = open(full, encoding="utf-8", errors="replace").read()

    rows, skipped = SM.collect()
    indexable = {u[len(S.BASE):] for _, u, _ in rows}

    # --- canonical・description
    for path, s in pages.items():
        can = S.canonical(s)
        if can and not can.startswith(S.BASE + "/"):
            errors["canonical が yurustudio 以外"].append(f"{path} -> {can}")
        if path in indexable:
            if not can:
                warns["canonical なし(検索に出すページ)"].append(path)
            d = S.meta(s, name="description")
            if not d:
                warns["description なし"].append(path)
            elif len(d) < 30:
                warns["description が短い(30字未満)"].append(f"{path} ({len(d)}字)")

    # --- サイトマップ
    robots = open(os.path.join(ROOT, "robots.txt"), encoding="utf-8").read()
    sm_lines = re.findall(r"^Sitemap:\s*(\S+)", robots, re.M)
    if f"{S.BASE}/sitemap_index.xml" not in sm_lines:
        errors["robots.txt"].append("Sitemap: " + S.BASE + "/sitemap_index.xml が無い")
    for extra in sm_lines:
        if extra != f"{S.BASE}/sitemap_index.xml":
            errors["robots.txt"].append("ほかのサイトマップを指している: " + extra)
    in_sitemap = set()
    try:
        idx = ET.parse(os.path.join(ROOT, "sitemap_index.xml")).getroot()
        for loc in idx.iter(NS + "loc"):
            u = loc.text.strip()
            f = os.path.join(ROOT, u[len(S.BASE) + 1:])
            if not u.startswith(S.BASE + "/") or not os.path.exists(f):
                errors["サイトマップの索引"].append("無いファイル: " + u)
                continue
            if os.path.getsize(f) > 50 * 1024 * 1024:
                errors["サイトマップの索引"].append("50MB を超える: " + u)
            root = ET.parse(f).getroot()
            locs = [l.text.strip() for l in root.iter(NS + "loc")]
            if len(locs) > 50000:
                errors["サイトマップの索引"].append("5万件を超える: " + u)
            for l in locs:
                if not l.startswith(S.BASE + "/"):
                    errors["サイトマップの URL"].append("別のドメイン: " + l)
                in_sitemap.add(l[len(S.BASE):])
    except (ET.ParseError, OSError) as ex:
        errors["サイトマップの形"].append(str(ex))
    for old in ("sitemap.xml", "sitemap-yuru.xml"):
        if os.path.exists(os.path.join(ROOT, old)):
            errors["サイトマップが2系統"].append(old + " が残っている")
    for p in sorted(in_sitemap - set(pages)):
        errors["サイトマップにあるがページが無い"].append(p)
    for p in sorted((in_sitemap & set(pages)) - indexable):
        errors["サイトマップに入れてはいけない(noindex・canonical が別など)"].append(p)
    for p in sorted(indexable - in_sitemap):
        errors["サイトマップに無い(tools/build_sitemap.py を流す)"].append(p)

    # --- 内部リンク・孤立ページ
    incoming = defaultdict(set)
    broken = defaultdict(set)
    for path, s in pages.items():
        body = COMMENT_RE.sub("", SCRIPT_RE.sub(lambda m: m.group(0) if re.match(r"<script\b[^>]*\ssrc=", m.group(0), re.I) else "", s))
        for href in LINK_RE.findall(body):
            t = resolve(path, href)
            if t is None:
                continue
            if not exists(t):
                if f"{path} {t}" in ignore or t in ignore:
                    continue
                broken[t].add(path)
                continue
            key = t if t.endswith("/") or t.endswith(".html") else t
            if key != path:
                incoming[key].add(path)
                if not key.endswith("/") and not key.endswith(".html"):
                    incoming[key + "/"].add(path)
    for t, frm in sorted(broken.items()):
        errors["リンク切れ"].append(f"{t}  ← {len(frm)}枚(例 {sorted(frm)[0]})")
    for p in sorted(indexable):
        if p != "/" and not incoming.get(p):
            warns["孤立ページ(ほかのページからリンクが無い)"].append(p)

    # --- 出力
    print(f"ページ {len(pages)} / 検索に出す {len(indexable)} / サイトマップ {len(in_sitemap)}")
    for title, items in errors.items():
        print(f"[エラー] {title}: {len(items)}")
        for i in items[:30]:
            print("   ", i)
        if len(items) > 30:
            print(f"    ほか {len(items) - 30}")
    for title, items in warns.items():
        print(f"[警告] {title}: {len(items)}")
        for i in (items if verbose else items[:8]):
            print("   ", i)
        if not verbose and len(items) > 8:
            print(f"    ほか {len(items) - 8}(--verbose で全部)")
    ok = not errors
    print("結果:", "通った" if ok else "止める(エラーあり)")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
