// 重力波さがしの計算部分。先頭次数の近似だけを使う、説明用の簡易モデル
import { TAU } from './lut.js';
export const FS = 1024, LEN = 1024, DATA = 2048, HOP = 4, LAGS = (DATA - LEN) / HOP, BANK = 96;
const SUN = 4.925491e-6; // 太陽質量を秒で表した値
export const massOf = (i) => 8 * Math.pow(60 / 8, i / (BANK - 1));
/** 合体までの波形。直交する2位相を、エネルギー1にそろえて返す */
export function template(mc) {
    const T = mc * SUN, total = mc * 2 ** 1.2 * SUN, cut = 1 / (6 ** 1.5 * Math.PI * total), end = LEN - 60, c = new Float32Array(LEN), s = new Float32Array(LEN);
    let a = 0, f = 0, phase = 0, e0 = 0, e1 = 0;
    for (let i = 0; i < LEN; i++) {
        const tau = (end - i) / FS;
        if (tau > 0) {
            const g = Math.pow(5 / (256 * tau), 3 / 8) * Math.pow(T, -5 / 8) / Math.PI;
            if (g < cut) {
                f = g;
                a = Math.pow(f / 100, 2 / 3);
            }
            else
                a *= .9;
            phase = -2 * Math.pow(tau / (5 * T), 5 / 8);
        }
        else {
            phase += TAU * f / FS;
            a *= .93;
        }
        const w = Math.min(1, i / 80) * a;
        c[i] = w * Math.cos(phase);
        s[i] = w * Math.sin(phase);
        e0 += c[i] ** 2;
        e1 += s[i] ** 2;
    }
    for (let i = 0; i < LEN; i++) {
        c[i] /= Math.sqrt(e0);
        s[i] /= Math.sqrt(e1);
    }
    return [c, s];
}
export function rng(seed) { let s = seed >>> 0; const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return u; }
/** 標準偏差1の雑音に、SN比snrの波形を1つ隠す */
export function observe(seed, snr = 13) {
    const u = rng(seed), mc = 12 + u() * 36, lag = Math.floor((.12 + u() * .76) * (DATA - LEN)), [h] = template(mc), data = new Float32Array(DATA);
    for (let i = 0; i < DATA; i++)
        data[i] = Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(TAU * u());
    for (let i = 0; i < LEN; i++)
        data[lag + i] += h[i] * snr;
    return { data, mc, lag };
}
/** 位置をずらしながら内積を取る。雑音だけなら1前後、合えばSN比に近づく */
export function match(data, [c, s]) {
    const out = new Float32Array(LAGS);
    for (let k = 0; k < LAGS; k++) {
        let a = 0, b = 0;
        const o = k * HOP;
        for (let i = 0; i < LEN; i++) {
            a += data[o + i] * c[i];
            b += data[o + i] * s[i];
        }
        out[k] = Math.hypot(a, b);
    }
    return out;
}
