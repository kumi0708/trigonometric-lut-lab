export const TAU = 2 * Math.PI;
export const methods = ['direct', 'full', 'half', 'quarter', 'fixed', 'interp', 'byte'];
const SCALE = 32767, FRAC = 65536;
export function makeSampler(method, n, interpolation = false) {
    if (!methods.includes(method) || !Number.isInteger(n) || n < 8 || n > 1024 || (n & (n - 1)) !== 0)
        throw new RangeError('Use a power of two from 8 to 1024');
    const linear = method === 'interp' || interpolation;
    const mask = n - 1, h = n >> 1, q = n >> 2;
    const fixed = method === 'fixed';
    // NES版Eliteと同じ形式。半周を符号なし8ビットで持ち、1.0は255に収める
    const byte = method === 'byte';
    const half = method === 'half' || byte;
    const entries = method === 'direct' ? 0 : method === 'full' ? n : half ? h : q + 1;
    const table = fixed ? new Int16Array(entries) : byte ? new Uint8Array(entries) : new Float32Array(entries);
    for (let i = 0; i < entries; i++) {
        const v = Math.sin(TAU * i / n);
        table[i] = fixed ? Math.round(SCALE * v) : byte ? Math.min(255, Math.round(256 * v)) : v;
    }
    const fold = (i) => {
        i &= mask;
        if (method === 'full')
            return i;
        if (half)
            return i & (h - 1);
        const j = i & (h - 1);
        return j <= q ? j : h - j;
    };
    const read = method === 'full' ? (i) => table[i & mask] : (i) => {
        const sign = (i & h) === 0 ? 1 : -1;
        return table[fold(i)] * sign;
    };
    const lerp = fixed ? (a, b, f) => a + Math.round((b - a) * Math.floor(f * FRAC) / FRAC) :
        (a, b, f) => a + (b - a) * f;
    const norm = fixed ? 1 / SCALE : byte ? 1 / 256 : 1;
    const pair = method === 'direct' ? (a, out) => {
        out[0] = Math.cos(a);
        out[1] = Math.sin(a);
    } : linear ? (a, out) => {
        const p = a * n / TAU, j = Math.floor(p), f = p - j;
        out[0] = lerp(read(j + q), read(j + q + 1), f) * norm;
        out[1] = lerp(read(j), read(j + 1), f) * norm;
    } : (a, out) => {
        const j = Math.floor(a * n / TAU + .5);
        out[0] = read(j + q) * norm;
        out[1] = read(j) * norm;
    };
    return { method, n, mode: linear ? 'linear' : 'nearest', bytes: table.byteLength, entries, table, pair, fold };
}
export function scan(s, samples = 16384) {
    let max = 0, square = 0;
    const out = new Float64Array(2);
    for (let i = 0; i < samples; i++) {
        const a = TAU * (i + .37) / samples;
        s.pair(a, out);
        const d = Math.hypot(out[0] - Math.cos(a), out[1] - Math.sin(a));
        max = Math.max(max, d);
        square += d * d;
    }
    return { max, rms: Math.sqrt(square / samples) };
}
export function degrees(a) { return a * 180 / Math.PI; }
