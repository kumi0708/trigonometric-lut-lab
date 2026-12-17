// タイトルとラボで使う弾幕の図形。全弾の向きを、渡された表から読む
import { TAU, type Sampler } from './lut.js';
import { dots, halos, pellets, type Ink } from './art.js';
export type Pattern = 'flower' | 'rose' | 'spiral' | 'ring';
export type Mandala = { cx: number, cy: number, radius: number, t: number, pattern: Pattern, count: number, from: Sampler, to: Sampler, mix: number, inner?: number, glow?: boolean, inks?: Ink[], read?: (angle: number) => void };
const p = new Float64Array(2), q = new Float64Array(2), INKS: Ink[] = ['cyan', 'pink', 'gold', 'violet'];
export function drawMandala(c: CanvasRenderingContext2D, m: Mandala) {
  const rings = 13, per = Math.max(8, Math.round(m.count / rings)), flow = m.t * 1.15, inks = m.inks ?? INKS, inner = m.inner ?? .1;
  for (let k = rings - 1; k >= 0; k--) {
    const id = Math.floor(flow) - k, v = (k + flow - Math.floor(flow)) / rings, ink = inks[((id % inks.length) + inks.length) % inks.length];
    const sprite = v < .2 ? dots[ink] : pellets[ink], half = sprite.width >> 1;
    for (let i = 0; i < per; i++) {
      let a = i / per * TAU, r = inner + v * (1 - inner);
      if (m.pattern === 'flower') a += (id & 1 ? 1 : -1) * v * 1.15 + m.t * .1;
      else if (m.pattern === 'ring') a += id * .07 + m.t * .06;
      else if (m.pattern === 'spiral') a = (i % 6) / 6 * TAU + (i / per) * .95 + v * 3.1 + m.t * .32;
      else { m.to.pair(a * 5, p); r *= .7 + .3 * p[0]; a += m.t * .13 + id * .03; }
      m.to.pair(a, p); if (m.mix < 1) { m.from.pair(a, q); p[0] = q[0] + (p[0] - q[0]) * m.mix; p[1] = q[1] + (p[1] - q[1]) * m.mix; }
      m.read?.(a);
      const x = Math.round(m.cx + p[0] * r * m.radius), y = Math.round(m.cy - p[1] * r * m.radius);
      if (m.glow && (i & 1) === 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55; c.drawImage(halos[ink], x - 10, y - 10); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.drawImage(sprite, x - half, y - half);
    }
  }
}
