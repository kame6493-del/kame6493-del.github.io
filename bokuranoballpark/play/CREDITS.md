# CREDITS

手元で遊ぶための研究用の版です。公開はしていません。

## 球場のモデル
- 球場: C:\Users\yuichi1\Koshien2026 の研究モデル R5(Blender/Koshien2026_R5_PC.blend)を tools/export_glb.py で GLB にしたもの。看板・広告・名前の文字は入っていない(R4 から作っていない)。
- 球場の外の地面: 研究モデルの中の航空写真(出典: 国土地理院 シームレス空中写真)。
- 初めは R4(Koshien2026_R4_PC.blend)で作り、R5 を経て、内野の土を作り直した R6(Koshien2026_R6_PC.blend)から書き出している(土のテクスチャ r6_soil_koshien_*)。R4 から書き出した物は r4_export\ に残してある(このページでは使っていない)。

## 人の形
- 投手(打席の向こうで投げる人): Universal Base Characters [Standard] 「Superhero_Male_FullBody」 by Quaternius(CC0 1.0)。https://quaternius.com/packs/universalbasecharacters.html 。models/LICENSE_Quaternius_UBC.txt。ユニフォームは無地、胸・背中の文字と番号、帽子の印は消した。
- 投球の動き: CMU Graphics Lab Motion Capture Database(http://mocap.cs.cmu.edu/)被験者 124 の 124_01 / 124_02 Baseball Pitch。"The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." BVH への変換は https://github.com/una-dinosauria/cmu-mocap 。
- 投手の体と動き・バット・ボール・球の物理と当たりの計算(js/pitcher.js, mocap.js, batter.js, ball.js, physics.js, pitches.js, util.js, audio.js)は「打者一人称野球」(2026-10-13、C:\Users\yuichi1\Downloads\打者一人称野球_2026-10-13)のものを使った。バットの架空のロゴの文字は消した。
- 野手・走者・打者・ノッカー・審判(2026-11-17 v3 から): 投手と同じ Quaternius「Universal Base Characters」の骨組み入りの体(CC0 1.0、https://quaternius.com/packs/universalbasecharacters.html 、models/LICENSE_Quaternius_UBC.txt)を 1 つ読み込んで使い回す。目と髪の部品は外し(顔なし)、無地の架空のユニフォーム・帽子・グラブを着せる。動き(構え・走る・ゴロとフライの捕球・送球・塁で受ける・打つ・スライディング・審判のアウト/セーフ)はjs/athletes.js で姿勢を書き、pitcher.js の姿勢ソルバー(手足の 2 骨 IK)で動かしている(動きの素材は使っていない)。
- 自分の目の守備で捕った時に出るグラブ(models/fp_glove.glb): "Baseball Glove" by Laser Design(https://sketchfab.com/3d-models/baseball-glove-5b54ed8243804b6baa399a61439fe5e1 、https://sketchfab.com/Laserdesign)、CC BY 4.0(https://creativecommons.org/licenses/by/4.0/)。変更あり: 195 万面のスキャンを 9 千面に減らして色と凹凸を焼き直し、メーカーのロゴ・札・刻印の文字を消した。
- 遠くの人と観客の簡単な人の形: 自作(プログラムで円柱と球を組んだもの。顔・名前・番号・ロゴは無し)。

## 音(2026-11-17 の v2 で入れ替え。音は自作・合成していない。審判の声は VOICEVOX、実況の声は AivisSpeech で作った)
一覧は audio/manifest.json。数字と確かめた結果は docs/音の一覧.md。

### 実況の声
- AivisSpeech:阿井田 茂(CV:古山キリヲ)。AivisSpeech https://aivis-project.com/ 、モデルは AivisHub https://hub.aivis-project.com/aivm-models/47e53151-a378-46f3-abee-ce13aa07feb1 。規約 ACML 1.0(商用を含めて利用可・クレジットは任意)https://github.com/Aivis-Project/ACML/blob/master/ACML-1.0.md 。audio/voice_v3/aida/。2026-11-17 夜から(v3)。
- 言葉は高校野球の中継の言い回しに寄せた短い言葉。実在の選手名・学校名・大会名は言わず、守備位置で呼ぶ。放送の音に近づけるため、帯域(150Hz〜7kHz、2.2kHz を上げ 300Hz を下げる)・軽い圧縮・球場の短い響きを ffmpeg でかけた。

### 選手の掛け声(オーライ)
- 自分: AivisSpeech:澤原 玄二郎(CV:古山キリヲ)。AivisHub https://hub.aivis-project.com/aivm-models/2e1fdde8-d089-42d7-b64f-cf89952b1bdc 。規約 ACML 1.0(商用を含めて利用可・クレジットは任意)。
- 味方: VOICEVOX:玄野武宏・VOICEVOX:白上虎太郎。https://voicevox.hiroshiba.jp/ 。VOICEVOX は商用・非商用とも無料、使ったことが分かるクレジットが要る。声は各キャラの規約に従う。
- audio/voice_v3/call/。外で叫んだ響き(遅い短い響き)を足し、実況より小さく(-21.5 LUFS)した。

### 審判の声
- VOICEVOX:雀松朱司(ノーマル)。聞き比べた 6 つの声(剣崎雌雄・玄野武宏・青山龍星 熱血ほか)のうち、文字起こしで言葉がいちばん正しく聞き取れた声(文字のずれ 0.13)。audio/call/。
- 12/1 トリプルプレーの宣告(audio/call/triple_play_1・2「トリプルプレー!」): 同じ VOICEVOX:雀松朱司(ノーマル)。外で叫んだ響きを足し、ほかの審判の声と同じ大きさ(-16 LUFS ほど)にした(tools/ump_tp_1201.py)。クレジット「VOICEVOX:雀松朱司」。
- 12/1 トリプルプレーの実況(audio/voice_v3/aida/triple_play_1〜5「トリプルプレー!」「なんと、トリプルプレー!」「一気にスリーアウト!トリプルプレー!」など): AivisSpeech:阿井田 茂(今までと同じ声・同じ作り方。audio/voice_v3/gen_v4.py と lines_tp1201.py)。歓声は今ある素材(stir・cheer_big・applause)を組み合わせた。

### 効果音ラボ(https://soundeffect-lab.info/ 商用・非商用とも無料、クレジット不要、加工可。素材そのものの再配布は禁止。このゲームの中で鳴らすだけに使う)
| ファイル | 元の音 |
|---|---|
| audio/sfx/bat_barrel_1.mp3, audio/sfx/bat_solid_3.mp3 | metal-bat1.mp3 |
| audio/sfx/bat_barrel_2.mp3, audio/sfx/bat_jam_3.mp3, audio/sfx/bat_foul_2.mp3, audio/sfx/bat_grounder_2.mp3 | metal-bat2.mp3 |
| audio/sfx/bat_barrel_3.mp3, audio/amb/cheer_big_3.mp3 | metal-bat-cheers1.mp3 |
| audio/sfx/mitt_1.mp3, audio/sfx/throw_catch_3.mp3 | ball-mitt-catch1.mp3 |
| audio/sfx/mitt_2.mp3 | ball-mitt-catch2.mp3 |
| audio/sfx/base_step_3.mp3 | dash-soil1.mp3 |
| audio/sfx/slide_1.mp3 | sliding1.mp3 |
| audio/sfx/slide_2.mp3 | sliding2.mp3 |
| audio/amb/cheer_big_1.mp3 | people-stadium-cheer1.mp3 |
| audio/amb/cheer_big_2.mp3 | people-performance-cheer1.mp3 |
| audio/amb/cheer_1.mp3 | cheer1.mp3 |
| audio/amb/cheer_2.mp3 | people-performance-cheer2.mp3 |
| audio/amb/sigh_4.mp3 | people-stadium-cheer2.mp3 |
| audio/amb/applause_1.mp3 | stadium-clapping-hands1.mp3 |
| audio/amb/applause_2.mp3 | clapping-hands1.mp3 |
| audio/amb/band_hit_1.mp3 | trumpet2.mp3(突撃ラッパ。2026-11-17 夜から得点圏の応援の中だけ、小さく・まれに) |
| audio/amb/band_hit_2.mp3 | trumpet1.mp3(ファンファーレ。2026-11-17 夜から鳴らさない。ファイルは残す) |
| audio/amb/band_hit_3.mp3 | drum-japanese2.mp3 |
| audio/amb/band_hit_4.mp3 | drum-japanese1.mp3 |
| audio/amb/pa_chime_1.mp3 | broadcasting-start1.mp3 |
| audio/amb/pa_chime_2.mp3 | broadcasting-end1.mp3 |

### 11/17 夕方に足した観客の音
- 効果音ラボ: people-shout-oo1/oo2(audio/amb/oo_1, oo_2)・people-performance-uwaa1(stir_1)・stadium-buzz1(buzz_loop)・people-stadium-applause1(applause_3)
- Freesound CC0 1.0: 「crowd clap rhythmic.wav」https://freesound.org/s/424793/ (clap_rhythm_1)、「G28-36-Rhythmic Crowd Cheers Claps.wav」https://freesound.org/s/438396/ (cheer_rhythm_loop、10〜40 秒を切り出し)
- 太鼓の拍子は、効果音ラボの太鼓の 1 打(band_hit_3/4)を、ゲームの中で間をあけて鳴らしているだけ(音は作っていない)。
- 得点の時のメガホンを叩く音も、Freesound の 1 打(megaphone_1)をゲームの中で拍子に並べて鳴らしているだけ(音は作っていない)。Freesound の 4 つは CC0 1.0(作者の表示は要らないが書いておく)。ログインの要らない試聴用の mp3 から取った。

### 打球音(2026-11-18 0 時から)
金属バットの打球音は、効果音ラボ「金属バットで打つ1・2」(metal-bat1.mp3・metal-bat2.mp3)と「金属バットと歓声1」(metal-bat-cheers1.mp3 の頭の 0.45 秒)を 0.2〜0.7 秒に短くし、120 Hz より下を削った物(audio/sfx/bat_barrel_*・bat_solid_1・3・bat_grounder_*・bat_end_*)。bat_solid_2 は Freesound hashtagsmcgee「Bat_hit2」(CC0)。詰まり(bat_jam)とファウルチップ(bat_foul)は前のまま。
11/17 夜に一度使った Freesound Eelke「baseball-hit-01〜04」(CC BY 4.0、https://freesound.org/people/Eelke/sounds/266642/ ほか)は「ポン」と聞こえたので使うのをやめた(audio/sfx_old/bat_eelke_2026-11-17/ に残した。ゲームでは鳴らさない)。

### Freesound(どれも CC0 1.0)
| ファイル | 元の音 | 作者 | URL |
|---|---|---|---|
| audio/amb/score_taiko_1.mp3(得点の時の太鼓の連打) | Taiko Drumloop 002 [With Ending] (120) | Xinematix | https://freesound.org/people/Xinematix/sounds/491278/ |
| audio/amb/score_taiko_2.mp3(得点の時の太鼓の連打) | Taiko Drumloop 001 (120) | Xinematix | https://freesound.org/people/Xinematix/sounds/491277/ |
| audio/amb/stand_drums_1.mp3(得点の時のスタンドの太鼓と観客) | crowd_drums_1.wav | RichieMcMullen | https://freesound.org/people/RichieMcMullen/sounds/386785/ |
| audio/amb/megaphone_1.mp3(得点の時のメガホンを叩く音、1 打を拍子に並べて鳴らす) | Plastic clap | Kolombooo | https://freesound.org/people/Kolombooo/sounds/629019/ |
| audio/sfx/bat_solid_1.mp3, audio/sfx/bat_grounder_1.mp3 | Hit by metal baseball bat | trader_one | https://freesound.org/people/trader_one/sounds/684607/ |
| audio/sfx/bat_solid_2.mp3, audio/sfx/bat_foul_1.mp3 | Bat_hit2 | hashtagsmcgee | https://freesound.org/people/hashtagsmcgee/sounds/851452/ |
| audio/sfx/bat_jam_1.mp3, audio/sfx/bat_jam_2.mp3, audio/sfx/bat_grounder_3.mp3 | Softball/Baseball Hit | bowlingballout | https://freesound.org/people/bowlingballout/sounds/860786/ |
| audio/sfx/glove_1.mp3 | Glove Catch 1 FF014.aif | martinimeniscus | https://freesound.org/people/martinimeniscus/sounds/164499/ |
| audio/sfx/glove_2.mp3 | catching a baseball glove | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/816984/ |
| audio/sfx/throw_catch_1.mp3 | Catching a baseball glove | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/813394/ |
| audio/sfx/throw_catch_2.mp3 | BallCatch.wav | ToastHatter | https://freesound.org/people/ToastHatter/sounds/514989/ |
| audio/sfx/base_step_1.mp3, audio/sfx/base_step_2.mp3 | Running On Dirt.wav | FocusBay | https://freesound.org/people/FocusBay/sounds/210866/ |
| audio/sfx/slide_3.mp3 | Dirt Sliding.wav | Laughingfish78 | https://freesound.org/people/Laughingfish78/sounds/537275/ |
| audio/amb/sigh_1.mp3 | CRWDReac_Crowd Sigh In Disappointment_ShaneVincent_GSC24_XY-AKG214-96k.wav | ShangusBurger | https://freesound.org/people/ShangusBurger/sounds/763880/ |
| audio/amb/sigh_2.mp3 | aww.wav | phmiller42 | https://freesound.org/people/phmiller42/sounds/124996/ |
| audio/amb/sigh_3.mp3 | crowd `oh - - disappointed.mp3 | mrrap4food | https://freesound.org/people/mrrap4food/sounds/619007/ |
| audio/amb/band_hit_5.mp3 | bb-clapRhm.mp3 | jasinski | https://freesound.org/people/jasinski/sounds/18364/ |
| audio/amb/crowd_loop.mp3 | Large_crowd_medium_distance_stereo.wav | eguobyte | https://freesound.org/people/eguobyte/sounds/360703/ |
| audio/amb/band_loop.mp3 | drumline.wav | cognito perceptu | https://freesound.org/people/cognito perceptu/sounds/35224/ |

### 前の版から残している CC0 の音(freesound.org、「打者一人称野球」で切り出した物)
| ファイル | 元の音 | 作者 | URL |
|---|---|---|---|
| audio/crack_barrel.mp3 ほか木のバットの打球音(打席で使う) | Bat Hit 9 FF095.aif / Hitting a Finnish baseball | martinimeniscus / Urkki69 | https://freesound.org/s/162886/ , https://freesound.org/s/628352/ |
| audio/foultip.mp3, audio/tick.mp3 | Hit a ball (+ BallCatch.wav) | Breviceps / ToastHatter | https://freesound.org/s/457039/ , https://freesound.org/s/514989/ |
| audio/mitt.mp3, mitt2.mp3 | Glove Catch 1 FF014.aif / catching a baseball glove | martinimeniscus / Luisa_Sanchez | https://freesound.org/s/164499/ , https://freesound.org/s/816984/ |
| audio/ambience.mp3 | Camden Yards audio.mp3 | dudermensch | https://freesound.org/s/170079/ |
| audio/ooh.mp3(11/21 から大飛球の「おおーっ」にも使う) | Crowd Ooohs and Ahhhs in Excitement | noah0189 | https://freesound.org/s/264499/ |
| audio/cheer.mp3(11/21 から大飛球の「おおーっ」の地にも使う) | MLB Crowd Cheer - 09032022.wav | tylermyers1992 | https://freesound.org/s/649156/ |
| audio/roar.mp3 | Crowd and field noise before and during homerun hit | bmadore | https://freesound.org/s/691975/ |
| audio/applause.mp3 | Large crowd applause.wav | Bansemer | https://freesound.org/s/160493/ |

応援は太鼓・ラッパの短い音と、ドラムラインの繰り返しだけ。実在の応援曲・有名な曲は使っていない。

## メニューの背景の絵
- site/img/bg_wide.jpg(横長)・bg_tall.jpg(縦長): ChatGPT の画像生成で作った「夏の高校野球の球場」の絵(2026-11-17)。文字・ロゴ・看板・実在の球場の建物は入れないよう頼んで作った。元の PNG は Downloads/球場UI_chatgpt_2026-11-17/。

## ライブラリ(CDN、版を固定)
- three.js r169(MIT) https://cdn.jsdelivr.net/npm/three@0.169.0/
- three-mesh-bvh 0.8.3(MIT) https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.8.3/
- Draco の展開(three.js 同梱)

### 11/17 夜に足した応援の音(Freesound、どれも CC0 1.0。ログインの要らない試聴用 mp3 から取り、大きさを -20 LUFS にそろえた。曲ではなく、1 音・短い打ち・太鼓だけを拍子に並べて鳴らす)
| ファイル | 元の音 | 作者 | URL |
|---|---|---|---|
| audio/amb/hs_brass_1.mp3(高校野球の吹奏楽の短い音) | Brasshit-12.wav | Meutecee | https://freesound.org/s/69852/ |
| audio/amb/hs_brass_2.mp3 | Brass Sting 2 | nomiqbomi | https://freesound.org/s/578591/ |
| audio/amb/hs_brass_3.mp3 | Old School Brass Stab | SirCartaux | https://freesound.org/s/730339/ |
| audio/amb/chant_hey_1.mp3(集団の掛け声) | Hey - Men Shouting together | khenshom | https://freesound.org/s/527740/ |
| audio/amb/yell_roll_1.mp3(エール交換の太鼓の連打、6 秒に切った) | Bass_Drum_roll.wav | jcdecha | https://freesound.org/s/235452/ |
| audio/amb/yell_roll_2.mp3(同じ、6 秒に切った) | Bass drum (bdrum_roll_short_2.wav) | sgossner | https://freesound.org/s/375286/ |
| audio/amb/pro_trumpet_1.mp3(プロ風のトランペットの 1 音) | Trumpet - staccato - F#4 | sgossner | https://freesound.org/s/374126/ |
| audio/amb/pro_trumpet_2.mp3 | Horn Stabs Entrance | bevibeldesign | https://freesound.org/s/350433/ |
| audio/amb/pro_drums_1.mp3(プロ風の太鼓の拍子、2.7 秒から 8 秒を切り出した) | 13 drum cadences.wav | kiddpark | https://freesound.org/s/457210/ |
| audio/amb/balloon_1.mp3(7 回の風船が飛ぶ音、1 秒から 6 秒を切り出した) | Flying Balloons.wav | The_Runner_01 | https://freesound.org/s/564340/ |
| audio/amb/balloon_2.mp3 | balloon deflate | hareball101 | https://freesound.org/s/326756/ |

### 11/18 画質で足した地面と布の細かさの絵(どれも CC0 1.0。色と法線を 1 枚に詰め直した: R,G = 法線、B = 細かい明暗の比。tools/gfx_packdetail.py)
| ファイル | 元のテクスチャ | 作者・配布 | URL |
|---|---|---|---|
| models/tex/detail_soil_1k.jpg・detail_soil_2k.jpg(内野の土・マウンド) | Baseball Playground(diff・nor_gl の 1k/2k) | Guillaume Monsergent / Poly Haven(CC0) | https://polyhaven.com/a/baseball_playground |
| models/tex/detail_grass_1k.jpg・detail_grass_2k.jpg(芝) | Grass 005(Color・NormalGL の 2K) | ambientCG(CC0) | https://ambientcg.com/view?id=Grass005 |
| models/tex/detail_fabric_512.jpg(ユニフォームの布の織り目) | Fabric 030(Color・NormalGL の 1K) | ambientCG(CC0) | https://ambientcg.com/view?id=Fabric030 |
空(three.js の Sky = Preetham の物理の空に、雲と星をシェーダーで足した)・SSAO・色の補正は絵を使わず計算で描く。

### 11/18 ユニフォームの絵(ChatGPT で作った。学校の名前・記章は全部架空)
- models/players_v3/uniform/digits.png(背番号の数字 0〜9)、chest_*.png(胸の文字 4 校)、emblem_*.png(帽子の記章 4 校)。元の絵は models/players_v3/uniform/_src/。白い形を黒の地に描かせ、js/uniform.js で学校の色に塗る。

### 11/19 打球音の入れ替えと球場の音の層(音の作業者)
- 打球音: 声・跳ね返り・ソフトボールの「ポン」が入っていた bat_barrel_1・bat_barrel_3・bat_solid_2・bat_solid_3・bat_grounder_2・bat_jam_1〜3・bat_foul_1 を manifest から外した(ファイルは残す。ゲームでは鳴らない)。金属バットは効果音ラボ metal-bat2 系の bat_barrel_2・bat_solid_1・bat_grounder_1・3・bat_end_1・2・bat_foul_2 だけ。
- 11/28 金属バットの打球音を作り直した: audio/sfx/bat_m_barrel・bat_m_solid・bat_m_grounder・bat_m_end・bat_m_foul.mp3。素材は今までと同じ 効果音ラボ「金属バットで打つ2」(metal-bat2.mp3、https://soundeffect-lab.info/ 商用・非商用とも無料、クレジット不要、加工可)。当たった瞬間の「カッ」を残し、その後の「キーン」の揺れ(もう一度ふくらむ所)と 2.35 kHz の鳴りを下げて、なめらかに減る形・長さ違いにした(tools/batbuild_1128.py)。新しい素材・合成の音は使っていない。manifest の金属バットはこの 5 つだけ(bat_barrel_2・bat_solid_1・bat_grounder_1・3・bat_end_1・2・bat_foul_2 は外した。ファイルは残す)。
- audio/sfx/bat_wood_1.mp3(プロ風の応援の時の木のバットの打球音。頭の 0.3 秒を切り出し、180 Hz より下を削った): Freesound「Bat Hit 9 FF095.aif」martinimeniscus(CC0 1.0)https://freesound.org/s/162886/
- audio/amb/wind_loop.mp3(屋外の球場の風。40 秒を切り出し 1.8 kHz より上を削った): Freesound「Generative Wind Noise Loop」kkenny101(CC0 1.0)https://freesound.org/s/871964/
- audio/amb/dome_air_loop.mp3(屋根の球場の空調の低い音。10〜70 秒を切り出した): Freesound「room tone large convention hall ventilation +bass.flac」kyles(CC0 1.0)https://freesound.org/s/451615/
- audio/amb/concourse_loop.mp3(コンコースの人の話し声のこもった響き): Freesound「Hall Full of People - Ambience .wav」ross_sinc(CC0 1.0)https://freesound.org/s/444792/
- どれもログインの要らない試聴用 mp3(cdn.freesound.org/previews/…-hq.mp3)から取った(取り込みの控え: Downloads\球場の音_取り込み_1119\)。
- 場内放送(audio/pa/batter_1〜9「バッターは、N番。」・foul_caution・foul_caution_2「ファウルボールの行方には、十分ご注意ください。」): VOICEVOX:No.7(アナウンス)。https://voicevox.hiroshiba.jp/ 。VOICEVOX と No.7 の規約どおり、使ったことの分かるクレジット「VOICEVOX:No.7」を出す。実在の選手名・球団名は言わない。球場の放送らしく帯域を絞り、遅れの響きを足した(ffmpeg)。
- 売り子の声(audio/vendor/vendor_1〜6「ジュース、いかがですかー。」「お茶、ジュース、いかがですかー。」「お弁当いかがですかー。」「アイス、いかがですかー。」ほか): VOICEVOX:春日部つむぎ・VOICEVOX:冥鳴ひまり。11/28 に vendor_1・2・5 を同じ声でジュース・アイスの呼び声に作り直した(tools/vendor_noalc_1128.py)。クレジット「VOICEVOX:春日部つむぎ」「VOICEVOX:冥鳴ひまり」。
- 実況の言い回しを 4 つ足した(audio/voice_v3/aida/liner_center_5・6・liner_left_5・liner_right_5「センターへ、弾き返した!」など): AivisSpeech:阿井田 茂(今までと同じ声・同じ作り方)。

### 11/19 自由に遊ぶ球場の模型(js/freeplay.js、site/models/freeplay/)
- tractor.glb・Textures/colormap.png(整備の車): Kenney「Car Kit」tractor(CC0 1.0)https://kenney.nl/assets/car-kit 。許諾の文は models/freeplay/License_Kenney_CarKit.txt。
- golfcart.glb(カート): Eric Wilson「Golf cart」(CC-BY 3.0)https://poly.pizza/m/cHsYy--qKC0 。クレジット「Golf cart by Eric Wilson [CC-BY] via Poly Pizza」を出す。
- marketcart.glb(移動販売のワゴン): Quaternius「Cart」(CC0 1.0)https://poly.pizza/m/l7bDe7ak6j
- plastic_crate_02/(ボールかご)・power_box_01/(操作盤): Poly Haven(CC0 1.0)https://polyhaven.com/a/plastic_crate_02 ・ https://polyhaven.com/a/power_box_01 。絵は 512 に縮めた。
- どれもログインの要らない配布から取った(取り込みの控え: Downloads\_dl_kenney_carkit\)。整地の網・バット立て・売店の立て看板・操作盤の札・花火・水しぶきは絵を使わずコードで描いた。
- mascot_panda.glb(架空のマスコット「パン太」。動き付き): Quaternius「Panda」(CC0 1.0)https://poly.pizza/m/q1uJ28Hs8T
- audio/amb/fireworks.mp3(花火の音。78 秒目から 13 秒を切り出し、頭と終わりを短く絞って大きさをそろえた): Freesound「Fireworks display 2」waxsocks(CC0 1.0)https://freesound.org/s/254836/ 。ログインの要らない試聴用 mp3 から(控え: Downloads\_dl_fireworks\)。
- audio/amb/train_pass.mp3(汽笛ヶ原の列車が通る音。1 秒目から 22 秒を切り出し、頭と終わりを絞って大きさをそろえた): Freesound「Train upon us.wav」markedit(CC0 1.0)https://freesound.org/s/157873/ 。ログインの要らない試聴用 mp3 から(控え: Downloads\_dl_train\)。
- img/fp_items.jpg(店の窓の品の絵 25 種。5×5): ChatGPT で作った(11/19)。元の絵は img/_src/fp_items_chatgpt_1119.png。品名・値段の字は絵に入れず、画面の字で出す。

### 11/21 応援の曲(site/audio/cheer_songs/、6 曲・歌なし)
- 6 曲とも 2026-11-21 に有料の作曲サービスの有料プラン(商用利用可)で作った、歌の無いオリジナルの曲(使った道具とプランの控えは docs/音の一覧.md と audio/manifest.json の cheer_songs)。実在の球団の応援歌・実在の曲の旋律はまねていない(頼み文は「オリジナルの節」「歌なし」とだけ書いた)。
- プロ野球風(外野の応援団の太鼓とトランペット): pro_normal_koushin.mp3「外野スタンドの行進」(ふだん)・pro_chance_oseose.mp3「押せ押せファンファーレ」(チャンス)・pro_score_gaika.mp3「外野の凱歌」(得点の後)
- 高校野球風(アルプス席の吹奏楽と太鼓): hs_normal_alps.mp3「アルプスの青空」(ふだん)・hs_chance_oikaze.mp3「夏の追い風」(チャンス)・hs_score_yossha.mp3「よっしゃ一点マーチ」(得点の後)
- 落とした原本(約 74 秒の mp3)は site の外の cheer_songs_src\ に置いた。ゲームの音は tools/make_cheer_loops.py で、小節の頭で約 51〜57 秒のループに切り(継ぎ目は 0.12 秒だけ重ねる)、高い所を少し落として -24 LUFS(今の band_loop と同じ)にそろえた。

### 11/22 店の看板(js/kanban.js)
- img/kanban/kb_boards.webp(看板の地 12 種)・kb_marks.webp(店の印の丸いメダル 20 種)・kb_deco.webp(品書きの板 4・ちょうちん・電飾・値札・雪/波/葉/紅白の飾りの帯): ChatGPT で作った絵のシート 3 枚(2026-11-22)を切り分けた(tools/kanban_parts.py)。元の絵は site の外の _chatgpt_kanban_1122\。文字・ロゴは絵に入れず、店名・品名・値段はゲームの側で字体で重ねる。実在の店・会社・球団の名前やロゴはまねていない。
- fonts/kb_dela.woff2: Dela Gothic One(SIL Open Font License 1.1)https://fonts.google.com/specimen/Dela+Gothic+One
- fonts/kb_yuji.woff2: Yuji Syuku(SIL Open Font License 1.1)https://fonts.google.com/specimen/Yuji+Syuku
- fonts/kb_maru.woff2: Zen Maru Gothic Black(SIL Open Font License 1.1)https://fonts.google.com/specimen/Zen+Maru+Gothic
- 3 つの字体は、ゲームで使う字だけに絞った(pyftsubset)。許諾の文は fonts/OFL.txt。

### 11/30 金属バットの打球音を新しい素材に替えた(持ち主「やっぱ変なオンみたいな音になってる」)
- audio/sfx/bat_k_barrel・bat_k_solid・bat_k_grounder・bat_k_end・bat_k_foul.mp3(高校野球の応援 hs の時の金属バットの打球音。本塁打・ライナー/ふつう/ゴロ/詰まり・先っぽ/ファウル): ポケットサウンド「【効果音】金属バットでボールを打つ音「カキーン」」(hitbat.mp3)https://pocket-se.info/archives/1029/ 。効果音：ポケットサウンド – https://pocket-se.info/
- ポケットサウンドの利用規約(https://pocket-se.info/rules/ 、2023/05/31 版を 11/30 に確かめた): 商用利用 OK・Unity ゲームでの利用 OK・音素材の加工 OK。作品でのクレジット表記かポケットサウンドへのリンクを頼まれている(有償の申請をせずにクレジットを省くのは禁止)ので、この CREDITS(ゲームの「クレジット」の画面に出る)に上の表記を入れた。音素材そのものの二次配布・転売、音素材への直リンクは禁止。このゲームの中で鳴らすだけに使う。
- 作り方(tools/batbuild_1130.py): 当たった瞬間の 2 ms 前から切り出し、250 Hz より下を削り(ファウルは 1.2 kHz)、役ごとに長さを変えてなめらかに絞った(-40 dB まで 本塁打 0.38 秒・ふつう 0.32・ゴロ 0.23・詰まり 0.12・ファウル 0.09)。頭の「カッ」の山だけ 5 dB まで押さえて、前の音と大きさをそろえた。音の高さは変えていない。合成の音は足していない。ダウンロードした元の物は site の外の _dl_bat1130\pocket_hitbat.mp3。
- manifest の金属バットはこの 5 つだけ(bat_barrel_2・bat_solid_1・bat_grounder_1・3・bat_end_1・2・bat_foul_2 と bat_m_* は外した。ファイルは残す。前の manifest の控えは site/_bak_bat1130/)。プロ風の応援(pro)の木のバット bat_wood_1 は変えていない。

### 11/30 夜(2) 金属バットの打球音を元に戻した(持ち主「金属音やっぱり戻して この前の奴…入れなおして」)
- manifest を 11/30 の差し替えの前(効果音ラボ「金属バットで打つ2」metal-bat2 系)に戻した。ポケットサウンドの bat_k_* は鳴らさない(ファイルは残す。その manifest は site/_bak_bat1130/manifest_pocket_1130.json)。

### 12/1 タイトル画面の BGM(js/titlebgm.js)
- audio/bgm/title_ballpark.mp3「Ballpark Lights (Title)」: 有料の作曲サービスの有料プラン(商用利用可)で 2026-12-01 に作った、歌の無いオリジナルの曲。実在の曲・球団の応援歌の旋律はまねていない(頼み文は曲の雰囲気・楽器・テンポだけ)。
- 頼み文(Styles): instrumental sports video game title theme, bright and uplifting night ballpark under stadium lights with fireworks, punchy brass section and sparkling synths, driving drums and bass, 120 BPM, major key, catchy hook, seamless loopable arrangement with no fade-out, no vocals(除く: vocals, singing, choir, rap, spoken word, fade out。歌詞は空、長さ 1:40、モデル v6)。
- 落とした原本(99.6 秒の mp3)は site の外の bgm_src_1201\ に置いた。ゲームの音は、曲の頭(0.03 秒)から、頭と同じ打ちが来る 96.217 秒までを切り出し、終わりの余韻 0.3 秒を頭に重ねて、切れ目なく回るループ(96.2 秒)にした。大きさは -18 LUFS(48kHz・ステレオ・128kbps)。
- タイトルとモード・球場を選ぶ画面の間だけ鳴らし、遊び始めたら 1.1 秒で消す。全体の音量と「音」の切り替えに従う。

### 12/1 画面の作り直し(UI 一新)の字体と絵
- fonts/ui_head.woff2: Dela Gothic One(SIL Open Font License 1.1)https://fonts.google.com/specimen/Dela+Gothic+One 。見出し・大きなボタン・大きな数字に使う。
- fonts/ui_body.woff2: M PLUS Rounded 1c ExtraBold(SIL Open Font License 1.1)https://fonts.google.com/specimen/M+PLUS+Rounded+1c 。本文・小さなボタン・一覧に使う。
- 2 つの字体は、ゲームで使う字(site の html/js/json/css/md にある字)と ASCII・かな全部・全角英数だけに絞って woff2 にした(fontTools。tools は site の外の ui_renew_1201	ools\subset_fonts.py)。許諾の文は fonts/OFL_ui.txt。
- img/ui/ の絵(背景・ボタン・帯・札・枠・ガチャのバナー・カードの枠など): ChatGPT で作った絵(2026-12-01)を切り分けた(ui_renew_1201	ools\cut_parts.py)。元の絵は site の外の ui_renew_1201\gpt\。文字・ロゴは絵に入れず、字はゲームの側で重ねる。実在のゲーム・球団・選手・会社の名前やロゴはまねていない。

### 12/1 ガチャの演出の音(js/gachasfx.js・audio/gacha/、manifest の "gacha")
効果音ラボ(https://soundeffect-lab.info/ 利用規約 https://soundeffect-lab.info/agreement/ を 12/1 に確かめた: 商用・非商用とも無料、クレジット・報告不要、加工可、アプリへの操作音としての組み込み可。素材そのもの・音を聞かせるだけの物の再配布は禁止)。どれも頭の無音を切り、大きさを -16 LUFS ほどにそろえた。長い物は短くして終わりを消え入らせた。自作・合成の音は使っていない。
- gx_lights: 「スポットライトが当たる」spotlight1(照明が落ちる「カチャン」)
- gx_charge: 「ステータス上昇魔法2」magic-statusup2(ためる・高まる)
- gx_roll: 「ドラムロール」drum-roll1(頭の 3.6 秒。10 回の時のため)
- gx_promo: 「決定ボタンを押す20」decision20(昇格の「キュイン」。上がるたびに少し高く鳴らす)
- gx_burst_n: 「シャキーン2」shakin2 / gx_burst_sr: 「シャキーン3」shakin3 / gx_sparkle: 「キラッ2」kira2(はじける・SR 以上をめくる)
- gx_fanfare: 「ラッパのファンファーレ」trumpet1 / gx_shine: 「きらきら輝く4」shine4(頭の 3.6 秒) / gx_jajan: 「ジャジャーン」jajean1 / gx_cymbal: 「ロールの閉め」roll-finish1(頭の 3 秒)(SSR・球場)
- gx_flip: 「カードをめくる」card-turn-over1 / gx_flip_hi: 「決定ボタンを押す37」decision37(SR をめくる)
- gx_new: 「キラッ1」kira1(NEW)
- gx_jingle: 「クイズ正解2」correct2 / gx_jingle_hi: 「レベルアップ」levelup1(結果のジングル。SR 以上が出た時は jingle_hi)
- 打球・捕球・歓声は前から入っている音(audio/sfx/bat_barrel_2.mp3・audio/sfx/mitt_1.mp3・audio/amb/cheer_big_1.mp3。上の効果音ラボの節)。
- ダウンロードした元の mp3 は ../_dl_gachasfx1201/(mp3 だけ)。確かめ用に全部を並べた shots/gacha3d_1201/sounds_check.mp3 は手元だけの物で、公開・配布しない。

### 12/1 ガチャの 3D の演出(js/gacha3d.js)
- グラブは今までの一人称のグラブ(models/fp_glove.glb、上の「人の形」の節のスキャンの模型)を写して使う。夜の球場・照明塔・観客・花火・紙吹雪・光の柱は three.js の形と粒をその場で作った物(新しい絵・模型の素材は使っていない)。球場の札の絵は今の img/stadium_thumbs/。
