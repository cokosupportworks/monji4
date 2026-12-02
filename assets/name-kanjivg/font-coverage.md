# 表示フォントの確認（2026年12月2日）

フォントのcmap（収録文字表）を実ファイルから検査しました。OSのフォントはこのMacにある版の結果です。アプリへのフォントファイルの転載や同梱はしていません。

| フォント | 𫝆 | 𫟯 | ⻆ |
|---|---|---|---|
| Zen Maru Gothic Regular | なし | なし | なし |
| Hiragino Kaku Gothic ProN W3 | あり | なし | あり |
| Hiragino Maru Gothic ProN W4 | あり | なし | あり |
| Zen Maru Gothic Medium | なし | なし | なし |
| Zen Maru Gothic Bold | なし | なし | なし |
| Zen Maru Gothic Black | なし | なし | なし |

Zen Maru GothicはGoogle Fonts公式配布を検査しました。
https://github.com/google/fonts/tree/main/ofl/zenmarugothic

ヒラギノはTTCの各フェイスを分け、ProとProNを混同せず確認しました。入力欄は角ゴProN、作品帳は丸ゴProNをフォールバック候補として使います。ProNで𫝆・⻆を表示できるため、これらを生成字形で隠さないようフォントの優先順位を変更しています。

生成字形は1000単位の全角送り幅を維持し、実際の線の最大辺（線幅込み）を約900単位、中心をx=500、y=380に収めます。縦横比は保ち、元のお手本や保存した筆跡の座標は変えません。横線や縦線を正方形へ引き伸ばす処理は行いません。

## 検査したファイルのSHA-256

- Zen Maru Gothic Regular: a0c0b53543e0993ae2225e629c833f3d51495ad31720694ff112ce4ce11111ef
- Hiragino Kaku Gothic ProN W3: ff92033a300f55aff2f45f57479a560af2c5467973b425d3f724f870af07f83e
- Hiragino Maru Gothic ProN W4: 9949bc165c11b85686e9d6c1cb754f24b64ced4835bf1fa28d291a5ba6a89de4
- Zen Maru Gothic Medium: 3cfdb98a13571ede17fcc769f5093a97c38b80a7b9b2ab754a26b4d822092b3b
- Zen Maru Gothic Bold: fe24426b9c8b5523a0146a8235c8674eccf0493af354a53ec895c3596d9eb745
- Zen Maru Gothic Black: 6bd74fe76cd39ee0ec18775c3661d845343fb3f6f8fa09a3076638417baf741f
