# -*- coding: utf-8 -*-
"""生活アプリのページに、足りない head の部品と関連アプリの帯を足す(2026-12-09)。何度流しても同じ結果。

各アプリの build_site.py でページを作り直してサイトに写したあと・資格の願書のページを作り直したあとにも、これを流す:
    python tools/seo_apply.py [--dry-run] [--only iryouhi,shoumei]

足す物(すでにある物は触らない)
- 記事のページ: og:image・og:url・og:type などの OGP の不足分・twitter:card・パンくずの構造化データ(BreadcrumbList)
- 記事のページ: 関連アプリの帯(tools/related.json に組み合わせがあるページだけ)。</main> の前
- ブラウザ版の画面(app/・noshi/tsukau/): canonical と description(無い時だけ)。帯は入れない
- get/ と noshi/apuri/: robots を noindex,follow にそろえる
足した head の部品は <!--seo-kit--> 〜 <!--/seo-kit--> の間に置く。流し直すと、その間を作り直す。
"""
import html as _html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_kit as S

ROOT = str(S.ROOT)
MARK_HEAD = re.compile(r"\n?<!--seo-kit-->.*?<!--/seo-kit-->", re.S)
MARK_BAND = re.compile(r"<!--yr-rel-->.*?<!--/yr-rel-->", re.S)
NOINDEX_PAGES = re.compile(r"^/[^/]+/get/$|^/noshi/apuri/$")
APP_SCREENS = {"/iryouhi/app/", "/shoumei/app/", "/taishoku/app/", "/oiwai/app/", "/nunoate/app/", "/kaikei/app/", "/mayu/app/", "/takken/app/", "/noshi/tsukau/"}


def text_of(h):
    return _html.unescape(re.sub(r"<[^>]+>", "", h)).strip()


def page_name(s):
    m = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
    if m and text_of(m.group(1)):
        return re.sub(r"\s+", " ", text_of(m.group(1)))
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    return re.split(r"[|｜]| - ", text_of(t.group(1)))[0] if t else ""


def image_size(rel_path):
    try:
        from PIL import Image
        return Image.open(os.path.join(ROOT, rel_path.lstrip("/"))).size
    except Exception:
        return None


def process(path, s, key, app, rel):
    """足した後の HTML を返す。"""
    s = MARK_HEAD.sub("", s)
    s = MARK_BAND.sub("", s)
    s = s.replace('<style id="yr-rel-css">' + S.RELATED_CSS + "</style>", "")
    add = []
    title = text_of(re.search(r"<title>(.*?)</title>", s, re.S).group(1)) if "<title>" in s else app["name"]
    desc = S.meta(s, name="description")
    url = S.url_of(path)
    is_get = bool(NOINDEX_PAGES.match(path))
    is_screen = path in APP_SCREENS

    if is_get:
        s = re.sub(r'<meta\s+name=["\']robots["\'][^>]*>\s*', "", s)
        add.append('<meta name="robots" content="noindex,follow">')
    if is_screen:
        if not S.canonical(s):
            add.append(f'<link rel="canonical" href="{S.e(url)}">')
        if not desc:
            desc = f'{app["line"]}。ブラウザでそのまま使えます(登録なし)。'
            add.append(f'<meta name="description" content="{S.e(desc)}">')
    else:
        if not re.search(r'property=["\']og:title', s):
            add += [f'<meta property="og:type" content="{"website" if path == app["path"] else "article"}">',
                    f'<meta property="og:title" content="{S.e(title)}">']
            if desc:
                add.append(f'<meta property="og:description" content="{S.e(desc)}">')
        if not re.search(r'property=["\']og:url', s) and not is_get:
            add.append(f'<meta property="og:url" content="{S.e(url)}">')
        if not re.search(r'property=["\']og:site_name', s):
            add.append(f'<meta property="og:site_name" content="{S.SITE_NAME}">')
        large = None
        if not re.search(r'property=["\']og:image["\']', s):
            img = app.get("og") or app.get("icon")
            size = image_size(img)
            add.append(f'<meta property="og:image" content="{S.e(S.url_of(img))}">')
            if size:
                add += [f'<meta property="og:image:width" content="{size[0]}">', f'<meta property="og:image:height" content="{size[1]}">']
            large = bool(size and size[0] >= 600)
        else:
            m = re.search(r'property=["\']og:image["\']\s+content=["\']([^"\']+)', s)
            if m and m.group(1).startswith(S.BASE):
                size = image_size(m.group(1)[len(S.BASE):])
                large = bool(size and size[0] >= 600)
            else:
                large = True
        if not re.search(r'name=["\']twitter:card', s):
            add.append(f'<meta name="twitter:card" content="{"summary_large_image" if large else "summary"}">')
        if '"BreadcrumbList"' not in s and not is_get:
            crumbs = [(S.SITE_NAME, "/")]
            if path == app["path"]:
                crumbs.append((app["name"], app["path"]))
            else:
                crumbs += [(app["name"], app["path"]), (page_name(s) or title, path)]
            add.append(S.ld_script(S.breadcrumb_ld(crumbs)))
        band = S.related_band(path, rel)
        if band and "</main>" in s:
            i = s.rfind("</main>")
            s = s[:i] + "<!--yr-rel-->" + band + "<!--/yr-rel-->" + s[i:]
            add.append('<style id="yr-rel-css">' + S.RELATED_CSS + "</style>")
    if add:
        block = "\n<!--seo-kit-->\n" + "\n".join(add) + "\n<!--/seo-kit-->"
        i = s.find("</head>")
        s = s[:i].rstrip("\n") + block + "\n" + s[i:]
    return s


def targets(only=None):
    rel = S.load_related()
    for key, app in rel["apps"].items():
        if only and key not in only:
            continue
        base = os.path.join(ROOT, key)
        for dp, dns, fns in os.walk(base):
            relp = os.path.relpath(dp, ROOT).replace(os.sep, "/")
            if re.search(r"/(app|tsukau)/.", relp + "/") and not relp.endswith(("/app", "/tsukau")):
                dns[:] = []
                continue
            for fn in fns:
                if fn != "index.html":
                    continue
                path = S.path_of_file(relp + "/" + fn)
                yield path, os.path.join(dp, fn), key, app, rel


def band_only_pages(rel):
    """生活アプリの外で、related.json に書いたページ(資格の願書のページなど)。帯だけを足す。"""
    life = tuple(a["path"] for a in rel["apps"].values())
    for r in rel["rules"]:
        for f in r["from"]:
            if re.fullmatch(r"[/a-z0-9_-]+", f) and not f.startswith(life):
                full = os.path.join(ROOT, f.strip("/"), "index.html")
                if os.path.exists(full):
                    yield f, full


def add_band(path, s, rel):
    s = MARK_BAND.sub("", s)
    s = re.sub(r'\n?<style id="yr-rel-css">.*?</style>', "", s, flags=re.S)
    band = S.related_band(path, rel)
    if not band or "</main>" not in s:
        return s
    i = s.rfind("</main>")
    s = s[:i] + "<!--yr-rel-->" + band + "<!--/yr-rel-->" + s[i:]
    i = s.find("</head>")
    return s[:i].rstrip("\n") + '\n<style id="yr-rel-css">' + S.RELATED_CSS + "</style>\n" + s[i:]


def main():
    dry = "--dry-run" in sys.argv
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    n = 0
    for path, full, key, app, rel in targets(only):
        with open(full, encoding="utf-8", newline="") as f:
            s = f.read()
        t = process(path, s, key, app, rel)
        if t != s:
            n += 1
            print(("dry " if dry else "") + path)
            if not dry:
                with open(full, "w", encoding="utf-8", newline="") as f:
                    f.write(t)
    if not only:
        rel = S.load_related()
        for path, full in band_only_pages(rel):
            with open(full, encoding="utf-8", newline="") as f:
                s = f.read()
            t = add_band(path, s, rel)
            if t != s:
                n += 1
                print(("dry " if dry else "") + path + "(帯だけ)")
                if not dry:
                    with open(full, "w", encoding="utf-8", newline="") as f:
                        f.write(t)
    print("変えたページ", n)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
