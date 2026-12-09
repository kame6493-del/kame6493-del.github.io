# -*- coding: utf-8 -*-
"""自社アプリの一覧のページ /apps/ と、トップの「暮らしの手続き・行事」の節を作る(2026-12-09)。

    python tools/build_apps_index.py

暮らしの道具は tools/related.json の apps から。資格・ゲーム・ほかは下の表から。
トップ(index.html)は <!--life-apps--> 〜 <!--/life-apps--> の間だけを書き直す(無ければ「ほかのアプリ」の節の前に入れる)。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_kit as S

e = S.e
ROOT = str(S.ROOT)

STUDY = [
    ("ニガテ帳", "/exam/", "/img/shots/i-nigatecho.webp", "介護福祉士・看護師・社会福祉士などの国家試験の過去問と、まちがえた問題の苦手ノート"),
    ("宅建 一問一答 条文つき", "/takken/", "/img/shots/i-takken.webp", "宅建業法と民法の一問一答を、根拠の条文と基準日を見ながら解く"),
    ("パスダン", "/pasudan/", "/img/shots/i-pasudan.webp", "IT パスポートの過去問を、解説を読みながら解く"),
    ("こぶんめくり", "/kobun/", "/img/shots/i-kobunmekuri.webp", "古文単語601語を、カードをめくって覚える"),
]
GAMES = [
    ("ビートぽん!", "/beatpon/play/", "/img/top/bp-icon.webp", "見て、その拍でたたく音ゲー。ブラウザでそのまま遊べる"),
    ("ぼくらのボールパーク", "/#bokura", "/img/shots/i-bokura.webp", "野手の目で守る 3D 野球。オンライン対戦つき"),
    ("ハルの冒険", "/haru/", "/img/shots/i-haru.webp", "走って跳んで壁にしがみつく横スクロールアクション。ブラウザで体験版"),
    ("らくがき運動会", "/undoukai/", "/img/shots/i-undoukai.webp", "描いた絵が走るお絵かきレース"),
    ("DIAMOND NINE", "/#diamond-nine", "/img/shots/i-diamond-nine.webp", "選手を集めて育て、1年ずつシーズンを進める野球チームの育成ゲーム"),
]
OTHERS = [
    ("うちわキラリ", "/uchiwa/", "/img/shots/i-uchiwakirari.webp", "うちわ文字・ファンサうちわをウェブで作る"),
    ("やめ日和", "/yamebiyori/kinen/", "/img/shots/i-yamebiyori-sake.webp", "禁酒・禁煙のカウンター"),
    ("イロヌノ", "/ironuno/", "/img/shots/i-ironuno.webp", "似合う色を布で見比べる"),
    ("Tsukau", "/tsukau/", "/img/shots/i-tsukau.webp", "日本語を学ぶ人向け"),
    ("よふけの預かり所", "/yofuke/", "/img/shots/i-yofuke.webp", "物語でわかる16の品"),
    ("ボキャじま", "/bokajima/", "/img/shots/i-bokajima.webp", "英単語と文法を島づくりで"),
    ("ツギメモ", "/tsugimemo/", "/img/shots/i-tsugimemo.webp", "ロック画面に次のやること"),
    ("てくあみ", "/tekuami/", "/img/shots/i-tekuami.webp", "歩いて編む歩数計"),
    ("ネガイロ", "/negairo-site/", "/img/shots/i-negairo.webp", "フィルムカメラ風・日付入り"),
    ("よみふだ", "/yomifuda/", "/img/shots/i-yomifuda.webp", "百人一首の読み上げ"),
    ("こつびん", "/kotsubin/", "/img/shots/i-kotsubin.webp", "ハムスターと作業・勉強の記録"),
    ("めんきょの下見", "/menkyo-shitami/", "/img/shots/i-menkyoshitami.webp", "75歳からの認知機能検査の練習"),
    ("ひよりごよみ", "/apps/hiyorigoyomi/support.html", "/img/shots/i-hiyorigoyomi.webp", "スタンプで貼るカレンダー"),
    ("あつよみ", "/apps/atsuyomi/support.html", "/img/shots/i-atsuyomi.webp", "暑さ指数と熱中症アラート"),
    ("タベドキ", "/apps/tabedoki/support.html", "/img/shots/i-tabedoki.webp", ""),
]


def life_apps():
    rel = S.load_related()
    return [(a["name"], a["path"], a["icon"], a["line"], a.get("link", "使い方とブラウザ版")) for a in rel["apps"].values() if a.get("group") == "life"]


def items(rows):
    return "".join(
        f'<li><a href="{e(p)}"><img src="{e(i)}" alt="" width="44" height="44" loading="lazy"><span><b>{e(n)}</b>{e(t)}</span></a></li>'
        for n, p, i, t, *_ in rows if os.path.exists(os.path.join(ROOT, i.lstrip("/"))))


def apps_page():
    title = "YURU Studio のアプリ一覧(暮らしの手続き・資格の過去問・ゲーム)"
    desc = "医療費控除・証明写真・のし袋・退職の手続き・お宮参りの日取りなど、暮らしの手続きに使うアプリと、資格の過去問・ゲームの一覧。どれもブラウザの案内ページから使い方を見られます。"
    head = S.head_tags(title, desc, "/apps/", image="/img/top/og-top.jpg", image_size=(1200, 630), og_type="website",
                       crumbs=[(S.SITE_NAME, "/"), ("アプリ一覧", "/apps/")])
    return f"""<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
{head}
<link rel="icon" href="/img/top/bp-icon.webp">
<style>
:root{{--ink:#152033;--sub:#4c5a70;--line:#dde4ef;--accent:#1f5fd6;--soft:#eef3fc;color-scheme:light}}
@media (prefers-color-scheme:dark){{:root{{--ink:#e8edf5;--sub:#b3bdcc;--line:#2b3546;--accent:#8db4ff;--soft:#18202d;color-scheme:dark}}body{{background:#10151e}}}}
*{{box-sizing:border-box}}body{{margin:0;font:16px/1.75 "Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif;color:var(--ink);background:#fff}}
.hd{{background:#1f5fd6;color:#fff}}.hd a{{color:#fff;text-decoration:none;font-weight:800;display:block;max-width:760px;margin:0 auto;padding:14px 16px}}
.wrap{{max-width:760px;margin:0 auto;padding:6px 16px 40px}}
.crumb{{font-size:13px;color:var(--sub);margin:10px 0 0}}.crumb a{{color:var(--sub)}}
h1{{font-size:26px;line-height:1.4;margin:10px 0 6px}}.lead{{color:var(--sub);margin:0 0 8px}}
h2{{font-size:19px;margin:30px 0 6px;padding-left:10px;border-left:5px solid var(--accent)}}
ul{{list-style:none;margin:0;padding:0}}
li a{{display:flex;gap:12px;align-items:center;padding:12px 4px;border-bottom:1px solid var(--line);color:inherit;text-decoration:none}}
li a:hover b{{text-decoration:underline}}
li img{{flex:none;width:44px;height:44px;border-radius:11px}}
li span{{display:flex;flex-direction:column;font-size:14px;color:var(--sub);line-height:1.6}}li b{{font-size:16px;color:var(--ink)}}
.ft{{margin-top:34px;font-size:13px;color:var(--sub)}}.ft a{{color:var(--sub)}}
</style>
<script>(window.goatcounter=window.goatcounter||{{}}).path=function(p){{return location.host+p}}</script>
<script data-goatcounter="https://yuichinashima.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<script src="/common/gc-events.js" async></script>
</head><body>
<header class="hd"><a href="/">YURU Studio</a></header>
<main class="wrap">
<p class="crumb"><a href="/">ホーム</a> › アプリ一覧</p>
<h1>アプリ一覧</h1>
<p class="lead">1人で作っているスマホアプリとゲームです。それぞれのページに、使い方と、ブラウザで試せる物はその入口があります。</p>
<h2>暮らしの手続き・行事</h2>
<ul>{items(life_apps())}</ul>
<h2>資格・勉強</h2>
<ul>{items(STUDY)}</ul>
<h2>ゲーム</h2>
<ul>{items(GAMES)}</ul>
<h2>ほかのアプリ</h2>
<ul>{items(OTHERS)}</ul>
<p class="ft"><a href="/">トップへ</a> ・ <a href="/support/">不具合の報告・要望の窓口</a> ・ <a href="/privacy/">サイトのプライバシーポリシー</a></p>
</main>
</body></html>
"""


def top_section():
    lis = "".join(
        f'<li><img src="{e(i)}" alt="" width="36" height="36" loading="lazy"><div><b><a href="{e(p)}" style="color:inherit">{e(n)}</a></b>'
        f'<span class="k">{e(t)}</span><div class="l"><a href="{e(p)}">{e(lk)}</a></div></div></li>'
        for n, p, i, t, lk in life_apps())
    return ('<!--life-apps-->\n<section class="others" id="life" aria-labelledby="life-h">\n  <div class="wrap">\n'
            '    <h3 id="life-h">暮らしの手続き・行事の道具</h3>\n'
            f'    <ul class="olist">{lis}</ul>\n'
            '    <div class="guides"><a href="/apps/">アプリの一覧をすべて見る</a></div>\n'
            '  </div>\n</section>\n<!--/life-apps-->\n')


def main():
    os.makedirs(os.path.join(ROOT, "apps"), exist_ok=True)
    with open(os.path.join(ROOT, "apps", "index.html"), "w", encoding="utf-8", newline="\n") as f:
        f.write(apps_page())
    p = os.path.join(ROOT, "index.html")
    s = open(p, encoding="utf-8", newline="").read()
    sec = top_section()
    a, b = s.find("<!--life-apps-->"), s.find("<!--/life-apps-->")
    if a >= 0 and b > a:
        s = s[:a] + sec + s[b + len("<!--/life-apps-->\n"):]
    else:
        anchor = "<!-- 7. ほかのアプリ -->"
        assert anchor in s
        s = s.replace(anchor, sec + "\n" + anchor, 1)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(s)
    print("ok /apps/ とトップの節")


if __name__ == "__main__":
    main()
