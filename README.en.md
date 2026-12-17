# Trigonometric LUT Lab

[Open demo](https://kumi0708.github.io/trigonometric-lut-lab/) · [日本語](README.md)

Compare direct trigonometry with lookup tables using two synchronized retro bullet patterns. At 16 samples, nearest lookup groups many directions into visibly discrete rays. Turn on linear interpolation and watch the paths and error change. The angle slider overlays a single reference ray on the approximation.

![Desktop comparison: Math.sin/cos and a 16-step quarter LUT](screenshots/lut-1360.webp)

- Direct math, full/half/quarter tables, 16-bit fixed point, and an interpolated quarter table.
- 8–1,024 angular samples, three patterns, and 100–100,000 computed positions **per view**. Rendering is subsampled above 2,500 points per view.
- Real typed-array storage and sampled maximum/RMS vector error. Full stores N Float32 values, half stores N/2, quarter stores N/4+1. Fixed uses the quarter layout with Int16 values; interpolated uses the Float32 quarter layout.
- The on-device worker benchmark rotates the method order and compares the median of seven runs of 524,288 sin/cos pairs on equal inputs after warmup. It excludes rendering and table creation. Results depend on the JS engine and hardware; LUTs are not necessarily faster. Separately, the canvas readout includes CPU-side computation and drawing commands, not GPU completion.

<img src="screenshots/lut-390.webp" alt="Side-by-side bullet paths and controls on mobile" width="320">

Historical reference: [NES Elite's SNE table, annotated disassembly](https://elite.bbcelite.com/nes/bank_7/variable/sne.html). This is a comparative lab, not an emulator or a reimplementation of the game.

## Run locally

`npm ci`, `npm test`, then `npm run serve` (Node.js + Python 3). Open <http://localhost:8000>. Sources are in `src/`; compiled JavaScript is checked in under `docs/js/`. GitHub Pages serves `/docs` from `main`. No runtime dependencies or API keys.
