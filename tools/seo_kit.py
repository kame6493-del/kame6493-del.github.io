# -*- coding: utf-8 -*-
"""サイトの技術 SEO の共通部品(2026-12-09)。

生成の台本(build_*.py・article_kit.py・各アプリの build_site.py)から import して使う。
    import sys; sys.path.insert(0, r"<サイト>/tools"); import seo_kit as S

決まり
- 正の場所(canonical)は https://yurustudio.github.io にそろえる(12/9 持ち主)。
  kame6493-del.github.io は同じリポジトリの写しとして中身を出し続ける(ストアに登録したプライバシーと app-ads.txt のため)。
- get/(アプリ版の案内・テスト参加の手順)と noshi/apuri/ は noindex,follow。中身が薄く、検索から入る所ではないため。
  サイトマップにも入れない。リンクはたどってもらう(follow)。
- 関連アプリの帯は tools/related.json の組み合わせだけ。使う人の場面が重なる物だけを1〜2本。ゲームと生活の道具はつながない。
- ストアのリンクの印は ios_release/tools/tag_store_links.py と同じ形(App Store は pt・ct=web_<フォルダ>_<ページ>、
  Play は referrer=utm_source=<フォルダ>&utm_medium=web&utm_campaign=<ページ>)。

部品
    head_tags(...)        title・description・canonical・OGP(og:image)・twitter:card・JSON-LD(パンくず・Article の日付)
    breadcrumb_ld(...)    BreadcrumbList
    article_ld(...)       Article(datePublished・dateModified)
    related_band(path)    関連アプリの帯(HTML)と、その CSS(RELATED_CSS)
    get_page(app)         get ページ(アプリ版の案内)の型。/common/getapp.js を使う
    store_url(...)        ストアの URL に印を付ける
    git_dates()           ファイルごとの最初と最後のコミット日(サイトマップの lastmod・Article の日付)
"""
import html as _html
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://yurustudio.github.io"
OLD_BASE = "https://kame6493-del.github.io"
SITE_NAME = "YURU Studio"
PT = "129523583"
TWITTER_SITE = "@apkderete"

e = lambda s: _html.escape(str(s), quote=True)


def url_of(path):
    """'/iryouhi/kazoku/' や 'iryouhi/kazoku/index.html' を正の URL にする。"""
    p = str(path).replace("\\", "/")
    if p.startswith("http"):
        return p
    if not p.startswith("/"):
        p = "/" + p
    if p.endswith("/index.html"):
        p = p[: -len("index.html")]
    return BASE + p


def path_of_file(rel):
    """リポジトリの中のファイルの相対パス → サイトのパス('/x/y/')。"""
    rel = str(rel).replace("\\", "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel


# ---------------------------------------------------------------- JSON-LD

def breadcrumb_ld(crumbs):
    """crumbs = [(名前, '/パス/' か None)]。最後は今のページ(パスは None でよいが、Google 向けに URL を入れたい時は入れる)。"""
    items = []
    for i, (name, path) in enumerate(crumbs, 1):
        it = {"@type": "ListItem", "position": i, "name": name}
        if path:
            it["item"] = url_of(path)
        items.append(it)
    return {"@type": "BreadcrumbList", "itemListElement": items}


def article_ld(title, desc, path, published=None, modified=None, image=None):
    d = {"@type": "Article", "headline": title[:110], "description": desc, "mainEntityOfPage": url_of(path),
         "author": {"@type": "Organization", "name": SITE_NAME, "url": BASE + "/"},
         "publisher": {"@type": "Organization", "name": SITE_NAME, "url": BASE + "/"}}
    if published:
        d["datePublished"] = published
    if modified or published:
        d["dateModified"] = modified or published
    if image:
        d["image"] = url_of(image)
    return d


def ld_script(*objs):
    objs = [o for o in objs if o]
    if not objs:
        return ""
    data = objs[0] if len(objs) == 1 else {"@graph": objs}
    data = dict(data)
    data = {"@context": "https://schema.org", **data}
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "</script>"


# ---------------------------------------------------------------- head

def head_tags(title, desc, path, image=None, image_size=None, og_type="article", crumbs=None,
              published=None, modified=None, noindex=False, site_name=SITE_NAME, large=None, image_alt=""):
    """head の中に入れる行をまとめて返す(<title> から JSON-LD まで)。
    image はサイトの中のパス('/iryouhi/img/icon.png')か URL。large=None なら画像の横幅が 600 以上で summary_large_image。"""
    url = url_of(path)
    out = [f"<title>{e(title)}</title>", f'<meta name="description" content="{e(desc)}">']
    if noindex:
        out.append('<meta name="robots" content="noindex,follow">')
    out.append(f'<link rel="canonical" href="{e(url)}">')
    out += [f'<meta property="og:site_name" content="{e(site_name)}">', '<meta property="og:locale" content="ja_JP">',
            f'<meta property="og:type" content="{e(og_type)}">', f'<meta property="og:title" content="{e(title)}">',
            f'<meta property="og:description" content="{e(desc)}">', f'<meta property="og:url" content="{e(url)}">']
    if image:
        iu = url_of(image)
        out.append(f'<meta property="og:image" content="{e(iu)}">')
        if image_size:
            out += [f'<meta property="og:image:width" content="{image_size[0]}">', f'<meta property="og:image:height" content="{image_size[1]}">']
        if image_alt:
            out.append(f'<meta property="og:image:alt" content="{e(image_alt)}">')
        if large is None:
            large = bool(image_size and image_size[0] >= 600)
    out.append(f'<meta name="twitter:card" content="{"summary_large_image" if image and large else "summary"}">')
    out.append(f'<meta name="twitter:site" content="{TWITTER_SITE}">')
    ld = []
    if crumbs:
        ld.append(breadcrumb_ld(crumbs))
    if og_type == "article" and (published or modified):
        ld.append(article_ld(title, desc, path, published, modified, image))
    if ld:
        out.append(ld_script(*ld))
    return "\n".join(out)


# ---------------------------------------------------------------- 関連アプリの帯

RELATED_JSON = ROOT / "tools" / "related.json"

RELATED_CSS = (
    ".yr-rel{margin:28px 0 8px;padding:14px 16px 10px;border:1.5px solid rgba(127,127,127,.28);border-radius:14px}"
    ".yr-rel p{margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.06em;opacity:.75}"
    ".yr-rel a{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid rgba(127,127,127,.2);text-decoration:none;color:inherit}"
    ".yr-rel a:first-of-type{border-top:0}"
    ".yr-rel img{flex:none;width:40px;height:40px;border-radius:10px}"
    ".yr-rel span{display:flex;flex-direction:column;gap:2px;font-size:14px;line-height:1.55}"
    ".yr-rel b{font-size:15.5px;text-decoration:underline;text-underline-offset:.18em;text-decoration-thickness:1px}"
)


def load_related():
    return json.loads(RELATED_JSON.read_text(encoding="utf-8"))


def related_for(path, rel=None):
    """そのページ('/taishoku/todoke/')に出す関連の一覧。一番細かく合う from の行を使い、最大2本。自分自身へのリンクは出さない。"""
    rel = rel or load_related()
    best, best_len = None, -1
    for r in rel["rules"]:
        for f in r["from"]:
            if re.fullmatch(f, path) and len(f) > best_len:
                best, best_len = r, len(f)
    if not best:
        return []
    apps = rel["apps"]
    out = []
    for t in best["to"]:
        a = apps[t["app"]]
        if path.startswith(t["path"]) and t["path"] != "/":
            continue
        out.append({"href": t["path"], "name": a["name"], "icon": a.get("icon"), "text": t["text"]})
    return out[:2]


def related_band(path, rel=None):
    items = related_for(path, rel)
    if not items:
        return ""
    links = "".join(
        f'<a href="{e(i["href"])}" data-cross="{e(i["href"].strip("/").split("/")[0])}">'
        + (f'<img src="{e(i["icon"])}" alt="" width="40" height="40" loading="lazy">' if i.get("icon") else "")
        + f'<span><b>{e(i["name"])}</b>{e(i["text"])}</span></a>'
        for i in items)
    return f'<aside class="yr-rel" aria-label="あわせて使えるアプリ"><p>あわせて使える</p>{links}</aside>'


# ---------------------------------------------------------------- ストアの印

def clean(s, keep_hyphen):
    s = s.lower()
    s = re.sub(r"[^a-z0-9_\-]" if keep_hyphen else r"[^a-z0-9_]", "_", s if keep_hyphen else s.replace("-", "_"))
    return re.sub(r"_+", "_", s).strip("_")


def store_url(url, site, page):
    """App Store / Play の URL に印を付ける(付いていれば、そのまま)。"""
    low = url.lower()
    if "play.google.com/store/apps/details" in low and "referrer=" not in low:
        ref = f"utm_source%3D{clean(site, True)}%26utm_medium%3Dweb%26utm_campaign%3D{clean(page, True)}"
        return url + ("&" if "?" in url else "?") + "referrer=" + ref
    if "apps.apple.com" in low and "ct=" not in low:
        ps = ([] if "pt=" in low else ["pt=" + PT]) + ["ct=" + ("web_" + clean(site, False) + "_" + clean(page, False))[:100].rstrip("_"), "mt=8"]
        return url + ("&" if "?" in url else "?") + "&".join(ps)
    return url


# ---------------------------------------------------------------- get ページの型

def get_page(app):
    """アプリ版の案内のページ(get/)の型。noindex,follow。ボタンは /common/getapp.js が端末で出し分ける。
    app = {key, name, color, icon, back:'/iryouhi/', heading, sub, features:[[題,説明]],
           get:{ios:{appId,mode}, android:{mode,group,testing,store}}, qr(任意)}"""
    path = f"/{app['key']}/get/"
    cfg = dict(app["get"])
    cfg["page"] = url_of(path)
    head = head_tags(f"アプリ版のご案内|{app['name']}", app.get("desc", f"{app['name']}のアプリ版の入れ方。"), path,
                     image=app.get("icon"), og_type="website", noindex=True,
                     crumbs=[(SITE_NAME, "/"), (app["name"], app["back"]), ("アプリ版のご案内", None)])
    opts = {"heading": app.get("heading", ""), "sub": app.get("sub", ""), "features": app.get("features", []), "qr": app.get("qr")}
    return f"""<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
{head}
<link rel="icon" href="{e(app.get('icon', '/img/nigatecho-icon-64.webp'))}">
<style>body{{margin:0;font:16px/1.75 "Noto Sans JP","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif;color:#1e2b30;--ga:{app.get('color', '#1F5FD6')}}}
.wrap{{max-width:560px;margin:0 auto;padding:16px}}.back{{font-size:14px}}h1{{font-size:24px;line-height:1.4}}</style>
</head><body><main class="wrap"><p class="back"><a href="{e(app['back'])}">← {e(app['name'])}</a></p>
<h1>{e(app['name'])} アプリ版のご案内</h1><div id="ga"></div></main>
<script type="module">
import {{ getAppHTML, wireGetApp, injectGetAppCss }} from '/common/getapp.js';
const cfg = {json.dumps(cfg, ensure_ascii=False)};
injectGetAppCss(); const root = document.getElementById('ga');
root.innerHTML = getAppHTML(cfg, {json.dumps(opts, ensure_ascii=False)}); wireGetApp(root, cfg);
</script></body></html>
"""


# ---------------------------------------------------------------- git の日付

def git_dates(root=ROOT):
    """{相対パス: (最初の日, 最後の日)}。git log を1回だけ読む。"""
    out = subprocess.run(["git", "-c", "core.quotepath=off", "log", "--format=@%cs", "--name-only", "--no-renames"],
                         cwd=str(root), capture_output=True, text=True, encoding="utf-8").stdout
    first, last = {}, {}
    day = None
    for line in out.splitlines():
        if line.startswith("@"):
            day = line[1:]
            continue
        line = line.strip()
        if not line:
            continue
        last.setdefault(line, day)  # 新しい順に出るので、最初に見た日が最後のコミット
        first[line] = day
    return {k: (first[k], last[k]) for k in last}


# ---------------------------------------------------------------- HTML を読む小道具

def meta(s, name=None, prop=None):
    if name:
        m = re.search(r'<meta\s+name=["\']' + re.escape(name) + r'["\']\s+content=["\'](.*?)["\']', s, re.I | re.S)
    else:
        m = re.search(r'<meta\s+property=["\']' + re.escape(prop) + r'["\']\s+content=["\'](.*?)["\']', s, re.I | re.S)
    return _html.unescape(m.group(1)).strip() if m else ""


def canonical(s):
    m = re.search(r'<link\s+rel=["\']canonical["\']\s+href=["\'](.*?)["\']', s, re.I)
    return m.group(1).strip() if m else ""


def is_noindex(s):
    return bool(re.search(r'<meta[^>]+name=["\']robots["\'][^>]+noindex', s, re.I))
