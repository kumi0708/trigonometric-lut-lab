# Trigonometric LUT Lab

[Open demo](https://kumi0708.github.io/trigonometric-lut-lab/) · [日本語](README.md)

Compare direct trigonometry with lookup tables using two synchronized retro bullet patterns. At 16 samples, nearest lookup groups many directions into visibly discrete rays. Turn on linear interpolation and watch the paths and error change. The angle slider overlays a single reference ray on the approximation.

![Desktop comparison: Math.sin/cos and a 16-step quarter LUT](screenshots/lut-1360.webp)

- Direct math, full/half/quarter tables, 16-bit fixed point, and an interpolated quarter table.
- 8–1,024 angular samples, three patterns, and 100–100,000 computed positions **per view**. Rendering is subsampled above 2,500 points per view.
- Real typed-array storage and sampled maximum/RMS vector error. Full stores N Float32 values, half stores N/2, quarter stores N/4+1. Fixed uses the quarter layout with Int16 values; interpolated uses the Float32 quarter layout.
- The on-device worker benchmark rotates the method order and compares the median of seven runs of 524,288 sin/cos pairs on equal inputs after warmup. It excludes rendering and table creation. Results depend on the JS engine and hardware; LUTs are not necessarily faster. Separately, the canvas readout includes CPU-side computation and drawing commands, not GPU completion.

<img src="screenshots/lut-390.webp" alt="Side-by-side bullet paths and controls on mobile" width="320">

## How it works, in pictures

### 1. Nearest lookup versus linear interpolation

![At 16 samples, nearest lookup clusters trajectories into discrete rays. Linear interpolation reduces maximum vector error from 0.1959 to 0.0192.](art/lut-01-rays.en.svg)

The diagrams feed identical angles into [the app’s sampler](src/lut.ts). Nearest lookup rounds to one sample; linear interpolation blends its two neighbors. For 30° between 22.5° and 45°, their weights are 2/3 and 1/3. The error labels come from a separate 16,384-angle scan.

### 2. Turn an angle into a table index

![Convert the angle to an index, read sin at i and cos a quarter turn later, then multiply by bullet speed.](art/lut-02-lookup.en.svg)

Both components read from one sine table. Interpolating each component separately does not guarantee that the result stays exactly on the unit circle.

### 3. Use symmetry to store just one quarter

![Store 0–90°. Recover the other quarters by reversing the order, flipping the sign, or both.](art/lut-03-symmetry.en.svg)

### 4. Compare actual table sizes

![At 64 samples, full is 256 B; half 128 B; quarter 68 B; fixed point 34 B; interpolated 68 B.](art/lut-04-memory.en.svg)

### 5. Benchmark on your own device

![Run 524,288 pairs on each method, rotate method order over seven rounds, and compare medians without rendering or table setup.](art/lut-05-benchmark.en.svg)

Historical reference: [NES Elite's SNE table, annotated disassembly](https://elite.bbcelite.com/nes/bank_7/variable/sne.html). This is a comparative lab, not an emulator or a reimplementation of the game.

## Run locally

`npm ci`, `npm test`, then `npm run serve` (Node.js + Python 3). Open <http://localhost:8000>. Sources are in `src/`; compiled JavaScript is checked in under `docs/js/`. GitHub Pages serves `/docs` from `main`. No runtime dependencies or API keys.
