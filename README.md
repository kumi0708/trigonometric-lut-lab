# Trigonometric LUT Lab

[デモを開く](https://kumi0708.github.io/trigonometric-lut-lab/) · [English](README.en.md)

**三角関数を計算するか、それとも表から読むか。** 同じ弾幕を2画面に並べ、ルックアップテーブル（LUT）の精度・容量・処理時間を比較する技術デモ。

![直接計算と16分割のQuarter LUTを比較するPC画面](screenshots/lut-1360.webp)

## まず試すなら

1. **16分割・Quarter LUT**のまま右側を見る。円形波が放射状の筋に集まるのは、近い角度が同じ表の番号に丸められるため。
2. **線形補間**をオンにする。見た目と最大ベクトル誤差を比較する。角度スライダーを動かすと、1本の基準方向と結果を重ねて確認できる。
3. **実測する**を押す。6方式を同じ角度列で測定する。弾幕の計算は各面100〜100,000発。高負荷時は表示だけを間引き、各面の計算数と描画数を別に表示する。

<img src="screenshots/lut-390.webp" alt="スマホで左右の弾幕と実験設定を比較" width="320">

## 方式と測定

| 方式 | 保存内容 | N=64の容量 |
|---|---|---:|
| 直接計算 | Math.sin / Math.cos | 0 B |
| Full LUT | Float32でN個 | 256 B |
| Half LUT | Float32でN/2個、符号反転 | 128 B |
| Quarter LUT | Float32でN/4+1個、折り返しと符号反転 | 68 B |
| Fixed-point LUT | Int16でN/4+1個、±32767で量子化・復元 | 34 B |
| Interpolated LUT | Quarter LUTと同じ配列。隣接2点を線形補間 | 68 B |

- 16,384角度で、直接計算との差をベクトルの距離として評価。表の容量はTypedArrayのバイト数で、JavaScriptのオブジェクトやプログラムの容量は含まない。
- ベンチマークはウォームアップ後、各方式の順番をずらして7回、毎回524,288組のsin/cosを測り中央値を表示。画面描画・初期テーブル生成は含まない。ブラウザ、CPU、JIT、端末負荷で変わり、LUTが必ず速いとは限らない。「CPU ms」は別に測る2画面の計算＋Canvas描画命令の実行時間で、GPU完了は含まない。
- 参考：[NES版 Elite のSNEテーブル（ゲームの逆アセンブル）](https://elite.bbcelite.com/nes/bank_7/variable/sne.html)。円周64分割の半周を8ビット値で保存する32バイトの例。本デモは仕組みの比較であり、元ゲームの数値形式や挙動の再現ではない。

## ローカル起動

Node.jsとPython 3で `npm ci` → `npm test` → `npm run serve` → <http://localhost:8000>。TypeScriptは `src/`、ブラウザ配信用のビルド済みJSは `docs/js/`。GitHub Pagesは `main` の `/docs` を配信。実行時の外部ライブラリ・APIキーなし。
