# kame6493-del.github.io

個人開発アプリの一覧ページ(index.html)と、AdMob の app-ads.txt を置いています。
新しいアプリを出したら index.html に section を1つ足す。画像は img/ に縮小して置く。

## 技術 SEO の決まりと台本(2026-12-09)

- 正の場所(canonical・og:url・構造化データの URL)は https://yurustudio.github.io にそろえる。kame6493-del.github.io は同じ中身の写しとして出し続ける(ストアに登録したプライバシーポリシーと app-ads.txt のため)。
- サイトマップは1系統: /sitemap_index.xml → /sitemaps/<区分>.xml。robots.txt はこの索引だけを指す。lastmod は git の最後のコミット日。
- get/(アプリ版の案内・Android のテスト参加の手順)と noshi/apuri/ は noindex,follow。中身が薄く、検索から入る所ではないため。サイトマップにも入れない。
- 関連アプリの帯は tools/related.json に書いた組み合わせだけ(使う人の場面が重なる物を1〜2本)。ゲームと暮らしの道具はつながない。
- 端末で出し分けるアプリ版の案内は /common/getapp.js が正本。ストアのリンクに ct・referrer を自動で付ける。写しは tools/sync_getapp.py で配る。

ページを足した・作り直した後の順番:

1. 各アプリの build_site.py でページを作り、サイトへ写す
2. `python tools/seo_apply.py`(OGP・パンくず・帯・get の noindex)
3. `python tools/build_apps_index.py`(/apps/ とトップの「暮らしの手続き・行事」。アプリを足したら tools/related.json の apps に1行)
4. `python ../../ios_release/tools/tag_store_links.py . --dry-run` で数を見てから印を付ける
5. `python tools/build_sitemap.py`
6. `python tools/site_check.py` が「通った」になってから push
