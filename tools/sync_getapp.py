# -*- coding: utf-8 -*-
"""/common/getapp.js(正本)を、使っているアプリの写しへ写す。

    python tools/sync_getapp.py [--check]

写し先: サイトの <アプリ>/app/js/getapp.js と、アプリの正本の www/js/getapp.js
(build_site.py は www を site/<アプリ>/app へ写すので、正本の側も同じにしておく)。
--check は写さずに、違う所だけを出す(違えば終了コード 1)。
"""
import filecmp
import os
import shutil
import sys

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = os.path.dirname(os.path.dirname(SITE))  # Downloads
SRC = os.path.join(SITE, "common", "getapp.js")
TARGETS = [
    os.path.join(SITE, "iryouhi", "app", "js", "getapp.js"),
    os.path.join(SITE, "shoumei", "app", "js", "getapp.js"),
    os.path.join(DL, "医療費控除_2026-12-07", "www", "js", "getapp.js"),
    os.path.join(DL, "証明写真_2026-12-06", "www", "js", "getapp.js"),
]


def main():
    check = "--check" in sys.argv
    bad = 0
    for t in TARGETS:
        if not os.path.exists(os.path.dirname(t)):
            print("無い:", t)
            continue
        if os.path.exists(t) and filecmp.cmp(SRC, t, shallow=False):
            continue
        bad += 1
        print(("違う: " if check else "写した: ") + t)
        if not check:
            shutil.copyfile(SRC, t)
    return 1 if (check and bad) else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
