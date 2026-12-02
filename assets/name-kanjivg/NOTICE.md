# 名字用のお手本の出典

KanjiVG copyright © Ulrich Apel, Creative Commons Attribution-Share Alike 3.0.
https://creativecommons.org/licenses/by-sa/3.0/

公式リポジトリの固定スナップショットを利用しています。
https://github.com/KanjiVG/kanjivg/tree/9b39713b8901dbd8ac7fc69d27935168e3e44553

元SVGはこのフォルダーに保存し、取得元とSHA-256はmanifest.jsonに記録しています。
name-strokes-extra.jsに1画ずつの中心線を抽出しました。
「彅」「﨏」「﨔」「蓜」は、剪＋弓、土＋谷、木＋挙、艹＋配の部品を配置し直した派生データです。曲線を折れ線に変換した部品を含みます。これらの派生物もCC BY-SA 3.0で提供します。

「髙」「﨑」「濵」「栁」「桒」「圡」の線はこのアプリ用に作成した中心線のお手本で、KanjiVGやフォントから取り出したデータではありません。筆順・字形の異なる指導用お手本は教師登録で追加できます。

「𠮷」は別のデータセットAnimCJKの日本語用median pathsに由来します。1024座標から109座標に変換しました。
https://github.com/parsimonhi/animCJK/blob/5bcfadee2ecdea8f87bea22fef6985017b116191/svgsJa/134071.svg
AnimCJK copyright 2016–2026 FM&SH. Arphic Public License。
元SVG、COPYING、ライセンス全文は隣のname-animcjkフォルダーに保存しています。この𠮷のデータにはCC BY-SAを適用しません。

候補調査の参考：東京文化財研究所「異体字リスト」
https://www.tobunken.go.jp/archives/異体字リスト/
この一覧をデータへ自動変換したり、本人の文字を別の文字へ置換したりする機能はありません。名字のすべての異体字や私用外字を網羅するものではありません。

## 一点しんにょうの「辻」（2026年12月2日追加）

「辻」U+8FBB と U+E0100（Adobe-Japan1 CID+3056、JIS90字形）を一文字として追加しました。通常のU+8FBBのお手本は置き換えません。
字形の区別の参考：Unicode公開・Adobe Ken Lunde「Ideographic Variation Sequences — Implementation Details」8ページ。
https://www.unicode.org/irg/docs/n1374-IVSImplementationDetails.pdf

お手本は同じ固定スナップショットの08fbb-Hyougai.svgから5画を変更せず抽出しました。比較用の二点しんにょう08fbb.svg（6画）も保存しています。両方の出典とSHA-256はmanifest.jsonを参照してください。これらもKanjiVGのCC BY-SA 3.0です。

## 2026年12月2日追加：𫝆・𫟯・⻆・草冠が離れた「落」

- 𫝆 U+2B746：CNS11643の字形・構成・5画の筆順情報（丿丶一一丿）を参考に、このアプリ用の中心線を作成しました。フォントの輪郭の抽出ではありません。
  https://www.cns11643.gov.tw/wordView.jsp?ID=750417
- 𫟯 U+2B7EF：文字情報基盤MJ058895の亠＋里の字形を参照し、KanjiVGの091cd.svg（重）の1画目を点に変え、中央の縦画を田の上からにしました。9画。CC BY-SA 3.0の派生物です。
  https://moji.or.jp/mojikibansearch/info?MJ文字図形名=MJ058895
- ⻆ U+2EC6：UnicodeのCJK RADICAL SIMPLIFIED HORNに対応します。KanjiVG 089d2.svg（角）の中央の縦画を下まで延ばした7画のお手本です。CC BY-SA 3.0の派生物です。NFKCで角に変換せず、U+2EC6のまま保持します。
  https://www.unicode.org/charts/PDF/U2E80.pdf
- 落（草冠が離れた形）：KanjiVG 0843d.svgの洛部分の9画を保ち、草冠を横・縦・横・縦の4画へ描き直した13画です。CC BY-SA 3.0の派生物です。字形の選択肢として、既存の自作文字機構の専用IDと線データで保持します。未確認のMoji_Joho IVSとの対応付けや、通常の落の一律置換は行いません。

Unicodeの符号確認：
https://www.unicode.org/ivd/data/2022-09-13/IVD_Sequences.txt
https://www.unicode.org/charts/PDF/U2B740.pdf
草冠の離れた字形が氏名に使われていることの参考（字形を照合する必要性の背景資料）：
https://www.city.annaka.lg.jp/page/31773.html
画像や外部フォントをアプリに転載したものではありません。通常の落の登録字形はMJ022282・MJ022283も確認しました。入力欄の字形表示用フォントは、このアプリのお手本の中心線から端末内で生成します。
