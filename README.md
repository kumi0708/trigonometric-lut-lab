**日本語** | [English](README.en.md)

# 32 BYTES — 三角関数を計算しない弾幕シューティング

すべての弾の向きを、たった32バイトのsin表から読む弾幕シューティングです。表の細かさを変えると、**弾の通り道そのものが変わります**。

### ▶ [ブラウザで遊ぶ](https://kumi0708.github.io/trigonometric-lut-lab/)

[![タイトル画面](docs/images/hero.png)](https://kumi0708.github.io/trigonometric-lut-lab/)

| [遊ぶ](https://kumi0708.github.io/trigonometric-lut-lab/#/play) | [ラボ](https://kumi0708.github.io/trigonometric-lut-lab/#/lab) | [重力波さがし](https://kumi0708.github.io/trigonometric-lut-lab/#/lab/wave) | [しくみ](https://kumi0708.github.io/trigonometric-lut-lab/#/how) |
|---|---|---|---|
| 全3面。最後の敵はブラックホール連星 | 直接計算とLUTを左右で比べる | 雑音に隠れた波形を照合で見つける | 触って動かせる4つの図 |

## ROMを拾うまで、ゲームは処理落ちしている

<img src="docs/images/rom.gif" width="720" alt="処理落ちで遅かった画面が、ROMを拾った瞬間に全速になり、金色の弾の輪が広がる">

開始直後は、弾の向きを毎フレーム三角関数で計算します。CPU負荷は1,000%近くまで上がり、画面はカクカクです。ルックアップテーブル（LUT）の入ったROMを拾うと、同じ量の弾が全速で動き出します。

負荷は、実際に求めたsin/cosの組数から出しています。1.79MHz・60fpsの仮想機で、計算は1組1,500サイクル、参照は40サイクルという説明用の仮定です。

## 表の細かさが、弾の隙間になる

<img src="docs/images/table.gif" width="720" alt="左は直接計算、右はLUT。8段階では弾が放射状の筋に集まり、256段階では左とほぼ同じになる">

| 1周の段階 | 表の容量 | 弾の通り道 | 得点 |
|---:|---:|---|---:|
| 8 | 4 B | 8方向に集まり、隙間が広い | ×1 |
| 16 | 8 B | | ×2 |
| 32 | 16 B | | ×3 |
| **64** | **32 B** | NES版『Elite』と同じ | ×5 |
| 256 | 128 B | ほぼなめらか | ×8 |

BGMの音色も同じ表から作っています。段階が少ないほど、角ばった音になります。

## 操作

| 操作 | キーボード | タッチ |
|---|---|---|
| 移動（弾は自動） | 矢印・WASD | ドラッグ |
| 表を粗く / 細かく | Z / X | − / ＋ |
| 直接計算に切り替え、処理落ちで避ける | Shift・スペース長押し | 「直接計算」長押し |
| 一時停止 / 音 | P / M | Ⅱ / 音 |

## 最後は、重力波

<img src="docs/images/merge.gif" width="720" alt="2つのブラックホールが弾を吸い込みながら合体し、時空の格子が揺れ、下の波形が細かくなって消える">

連星は追い詰めるほど速く回り、下の波形が細かくなります。LIGOの重力波探索も、答えを先に用意しておく発想です。第4期観測のGstLAL探索では、約182万種の理論波形が用意されました。

[ラボ](https://kumi0708.github.io/trigonometric-lut-lab/#/lab/wave)では、96種の波形で同じことを試せます。

[![雑音の中から波形を見つけた画面](docs/images/wave.png)](https://kumi0708.github.io/trigonometric-lut-lab/#/lab/wave)

等質量・白色雑音の簡易モデルで、実際の観測データではありません。

## 図解：LUTのしくみ

### 角度を表の番号に変える

![角度を添字にし、sinを添字i、cosを1/4周先の添字から取得する](art/lut-02-lookup.ja.svg)

### 一部だけ保存して、残りを復元する

![0〜90度を保存。残りは逆順と符号反転で復元する](art/lut-03-symmetry.ja.svg)

### 隣の値と混ぜると、ずれが減る

![16分割の最大誤差は、最近傍で0.1959、線形補間で0.0192](art/lut-01-rays.ja.svg)

### 持ち方で容量が変わる

![64分割で全周256 B、半周128 B、1/4周68 B、固定小数点34 B](art/lut-04-memory.ja.svg)

| 方式 | 保存するもの | 64段階の容量 |
|---|---|---:|
| 全周 | Float32をN個 | 256 B |
| 半周 | Float32をN/2個 | 128 B |
| 1/4周・補間 | Float32をN/4+1個 | 68 B |
| 整数 | Int16をN/4+1個 | 34 B |
| **Elite式** | Uint8をN/2個。1.0は255に収める | **32 B** |

## いまのCPUでも速い？

ラボの「競走」で、7方式の速さを自分の端末で測れます。**直接計算が勝つこともあります**。いまのCPUは三角関数も速く、表が大きく効くのは計算の遅い機械です。描画と表の生成は含めず、524,288組を7回測った中央値を比べます。

## 実装

- TypeScriptとCanvas 2Dだけ。実行時ライブラリも画像素材もなく、ドット絵・惑星・ブラックホール・音はコードで生成しています（文字はGoogle FontsのDotGothic16）
- 表の本体は [src/lut.ts](src/lut.ts)、ゲームは [src/game.ts](src/game.ts)、波形の照合は [src/chirp.ts](src/chirp.ts)
- 自機の照準や当たり判定などは表を使わず計算しています。CPU負荷に数えるのは、弾・敵・自機の移動だけです

```bash
npm ci
npm test
npm run serve
```

<http://localhost:8000> で開きます（Node.jsとPython 3が必要）。GitHub Pagesは `main` の `/docs` を配信します。

参考：[NES版Eliteのsin表（解析されたソース）](https://elite.bbcelite.com/nes/bank_7/variable/sne.html)。仕組みの比較であり、元のゲームの再現ではありません。
