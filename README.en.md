[日本語](README.md) | **English**

# 32 BYTES — the bullet-hell shooter that never computes trigonometry

Every bullet's direction comes from a 32-byte sine table. Change how fine the table is and **the paths of the bullets themselves change**.

### ▶ [Play in your browser](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en)

[![Title screen](docs/images/hero.png)](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en)

| [Play](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/play) | [Lab](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/lab) | [Find the wave](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/lab/wave) | [How it works](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/how) |
|---|---|---|---|
| Three stages, ending with a black hole binary | Direct math and a table, side by side | Match templates against noise | Four pictures you can touch |

## Until you grab the ROM, the game is choking

<img src="docs/images/rom.gif" width="720" alt="A stuttering screen jumps to full speed when the ROM is collected, and rings of golden bullets burst out">

At first the game computes every direction with trigonometry. CPU load climbs to around 1,000% and the screen stutters. Collect the ROM holding the lookup table (LUT) and the same bullets run at full speed.

The load comes from the number of sin/cos pairs actually evaluated, on an illustrative 1.79 MHz, 60 fps machine. We assume 1,500 cycles to compute a pair and 40 to look it up.

## The table's resolution becomes the gaps

<img src="docs/images/table.gif" width="720" alt="Direct math on the left, a table on the right. Eight steps collapse bullets into rays; 256 steps look almost identical">

| Steps per circle | Table | Bullet paths | Score |
|---:|---:|---|---:|
| 8 | 4 B | Eight rays with wide gaps | ×1 |
| 16 | 8 B | | ×2 |
| 32 | 16 B | | ×3 |
| **64** | **32 B** | Same as Elite on the NES | ×5 |
| 256 | 128 B | Almost smooth | ×8 |

The music is synthesized from the same table, so fewer steps sound harsher.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move (shots are automatic) | Arrows, WASD | Drag |
| Coarser / finer table | Z / X | − / ＋ |
| Compute directly and dodge in the slowdown | Hold Shift or Space | Hold "Direct calc" |
| Pause / sound | P / M | Ⅱ / Sound |

## It ends with gravitational waves

<img src="docs/images/merge.gif" width="720" alt="Two black holes swallow the bullets and merge while the spacetime grid ripples and the waveform speeds up and fades">

The closer the binary is to defeat, the faster it spins and the tighter the waveform gets. LIGO searches also prepare the answers in advance: the GstLAL search in the fourth observing run used about 1.82 million theoretical waveforms.

The [lab](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/lab/wave) lets you do the same with 96. It is a simplified equal-mass model in white noise, not real data.

[![A waveform found in the noise](docs/images/wave.png)](https://kumi0708.github.io/trigonometric-lut-lab/?lang=en#/lab/wave)

## How a lookup table works

### Turn an angle into an index

![Read sin at index i and cos a quarter turn later](art/lut-02-lookup.en.svg)

### Store a part, recover the rest

![Store 0–90° and recover the rest by reversing and flipping signs](art/lut-03-symmetry.en.svg)

### Blend neighbours to shrink the error

![At 16 steps the maximum error is 0.1959 with nearest lookup and 0.0192 with interpolation](art/lut-01-rays.en.svg)

### Storage depends on the format

![At 64 steps: full 256 B, half 128 B, quarter 68 B, fixed point 34 B](art/lut-04-memory.en.svg)

| Method | What is stored | Size at 64 steps |
|---|---|---:|
| Full | N Float32 | 256 B |
| Half | N/2 Float32 | 128 B |
| Quarter, interpolated | N/4+1 Float32 | 68 B |
| Fixed-point | N/4+1 Int16 | 34 B |
| **Elite-style** | N/2 Uint8, with 1.0 clamped to 255 | **32 B** |

## Is it still faster today?

Race seven methods on your own device in the lab. **Direct math may well win**: modern CPUs are quick at trigonometry, and tables pay off most where computing is slow. The race compares medians of seven runs of 524,288 pairs, without drawing or table setup.

## Implementation

- TypeScript and Canvas 2D only. No runtime libraries or image assets: sprites, planets, black holes and sound are generated in code (text uses DotGothic16 from Google Fonts)
- The table is in [src/lut.ts](src/lut.ts), the game in [src/game.ts](src/game.ts), waveform matching in [src/chirp.ts](src/chirp.ts)
- Aiming and collision do not use the table. Only bullet, enemy and ship movement counts toward CPU load

```bash
npm ci
npm test
npm run serve
```

Open <http://localhost:8000> (needs Node.js and Python 3). GitHub Pages serves `/docs` from `main`.

Reference: [the sine table in NES Elite, annotated source](https://elite.bbcelite.com/nes/bank_7/variable/sne.html). This compares techniques; it does not recreate the original game.
