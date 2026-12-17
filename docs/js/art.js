export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const ctxOf = (c) => { const x = c.getContext('2d'); if (!x)
    throw Error('Canvas 2D is not available'); x.imageSmoothingEnabled = false; return x; };
const INK = {
    k: '#0a0d2c', w: '#ffffff', l: '#cad7f2', g: '#7f8fbd', r: '#f43b52', d: '#9c1940', b: '#2c86ff', c: '#9af0ff', n: '#1b3a9e',
    y: '#ffe94a', o: '#ff982b', p: '#b45fff', q: '#5d2bb0', m: '#ff7adf', t: '#35ecc0', u: '#127f80',
};
/** 左半分だけ描いて右へ折り返す。1/4周の表と同じ節約 */
function mirrored(rows) {
    const w = Math.max(...rows.map(r => r.length)), c = canvas(w * 2, rows.length), x = ctxOf(c);
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) {
        const ink = INK[row[i]];
        if (!ink)
            continue;
        x.fillStyle = ink;
        x.fillRect(i, j, 1, 1);
        x.fillRect(w * 2 - 1 - i, j, 1, 1);
    } });
    return c;
}
/** 被弾時に白く光らせるための影絵 */
export function silhouette(s, color = '#fff') {
    const c = canvas(s.width, s.height), x = ctxOf(c);
    x.drawImage(s, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
}
export const ship = mirrored([
    '...........k', '..........kw', '..........kw', '.........kwr', '.........kwr', '.........kwl', '........kwlk', '........kwcc',
    '........kwcb', '...k....kwcb', '..krk...kwbn', '..krk..kwwln', '..kwk.kwwwlk', '..kwkkwwwlrr', '.kkwkwwwllrr', '.kwwwwwllgrd',
    'kwwwrrwllgrd', 'kwwrrrlllggr', 'kwlrrlllkggl', 'krlk.kllkkgl', 'krk..kggkogk', '.k....kkkokk', '........kkk.',
]);
export const drone = mirrored([
    '......kk', '.....kmp', 'kk..kmpp', 'kmkkmppw', 'kpmkpppc', 'kppmppkc', '.kpppqkb', '..kkqpqk', '.kkkkqpp', 'kmpk.kqp', 'kqk...kq', '.k.....k',
]);
export const saucer = mirrored([
    '..........kkkk', '........kkcccc', '.......kcwwccb', '......kcwcccbb', '......kcccccbb', '....kkkkkkkkkk', '..kklwwwwlllll', '.klwwllllllggg',
    'kllyyllloolllg', 'kggooggggggggy', '.kkggggddggggo', '...kkkkrrkkkkk', '......kkkdddrr', '.........kkkkk',
]);
export const spinner = mirrored([
    '...kkk......', '..ktuk...kkk', '..kttk.kkttt', '...kttkttwtt', '....ktttwttt', '....kttttkkk', '...kttttkyyy', '..kttttkyooo',
    '..kttttkyorr', '..kuttukyorw', '..kuttukyorr', '..kuuttkyooo', '...kuuttkyyy', '....kuuttkkk', '....kuuuuttt', '...kuukuuuuu', '..kuuk.kkuuu', '..kuuk...kkk', '...kkk......',
]);
export const chip = mirrored(['..k.k.k.', '..y.y.y.', '.kkkkkkk', 'kyyyyyyy', 'kyooooow', 'kyokkkkk', 'kyokwwkw', 'kyokwkkw', 'kyokwwkw', 'kyokkkkk', 'kyoooooo', 'kooooooo', '.kkkkkkk', '..y.y.y.', '..k.k.k.']);
export const gem = mirrored(['..kk', '.kyw', 'kyyw', 'kyoy', 'kooy', '.koo', '..kk']);
const hex = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 明るさ0〜1を、4×4ディザで色の段へ置き換える */
function paint(w, h, ramp, at) {
    const c = canvas(w, h), x = ctxOf(c), img = x.createImageData(w, h), cols = ramp.map(hex);
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
            const v = at(i, j);
            if (v === null)
                continue;
            const p = Math.max(0, Math.min(cols.length - 1, Math.floor(v * (cols.length - 1) + (BAYER[(j & 3) * 4 + (i & 3)] + .5) / 16)));
            img.data.set([...cols[p], 255], (j * w + i) * 4);
        }
    x.putImageData(img, 0, 0);
    return c;
}
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** 周期pでつながる値ノイズ */
function noise(x, y, p, s) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = (n) => (n % p + p) % p;
    const a = hash(w(i), w(j), s), b = hash(w(i + 1), w(j), s), c = hash(w(i), w(j + 1), s), d = hash(w(i + 1), w(j + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, p, s) => { let t = 0, a = .5; for (let o = 0; o < 5; o++) {
    t += a * noise(x, y, p, s + o);
    x *= 2;
    y *= 2;
    p *= 2;
    a *= .5;
} return t; };
export const SKIES = [
    ['#050822', '#0a0f36', '#141650', '#2b1c6e', '#50278e', '#8a3aa6'],
    ['#030b1e', '#06172f', '#0a2a48', '#0c4560', '#12697a', '#2a9b96'],
    ['#05040f', '#0d0820', '#210c31', '#43113d', '#771f3f', '#b84a3a'],
];
export function nebula(stage) {
    const S = 320;
    return paint(S, S, SKIES[stage], (x, y) => {
        const u = x / S * 4, v = y / S * 4, warp = fbm(u, v, 4, 31 + stage * 9);
        const d = fbm(u + warp * 1.6, v + warp * 1.2, 4, 5 + stage * 17);
        return Math.max(0, (d - .36) * 2.1);
    });
}
/** 惑星。球の法線で陰影を付ける */
export function planet(r, ramp, seed, bands, ring = false) {
    const w = ring ? Math.ceil(r * 4.2) : r * 2 + 2, h = r * 2 + 2, cx = w / 2, cy = h / 2;
    const body = paint(w, h, ramp, (i, j) => {
        const x = (i + .5 - cx) / r, y = (j + .5 - cy) / r, q = x * x + y * y;
        if (q > 1)
            return null;
        const z = Math.sqrt(1 - q), light = Math.max(0, -.55 * x - .5 * y + .62 * z);
        const tex = bands ? Math.sin((y * bands + fbm(x * 2 + 8, y * 5 + 8, 64, seed) * 2.4) * 3) * .13 : (fbm(x * 3 + 9, y * 3 + 9, 64, seed) - .5) * .75;
        return light * (.92 + tex) + (q > .93 && x + y < 0 ? .12 : 0);
    });
    if (!ring)
        return body;
    const x = ctxOf(body), rings = paint(w, h, ramp, (i, j) => {
        const u = (i + .5 - cx) / r, v = (j + .5 - cy) / r + u * .22, e = Math.hypot(u, v / .2);
        if (e < 1.3 || e > 2.02 || (e > 1.68 && e < 1.74))
            return null;
        if (v < 0 && Math.hypot(u, (j + .5 - cy) / r) < 1)
            return null;
        return .5 + .4 * hash(Math.floor(e * 26), 1, seed);
    });
    x.drawImage(rings, 0, 0);
    return body;
}
export const orb = (r, ramp) => planet(r, ramp, 3, 0);
/** 弾。白い芯と色の縁 */
export const SHOT = { cyan: ['#57f0ff', '#0d6fe0'], pink: ['#ff79d2', '#c01f9a'], gold: ['#ffe14a', '#f0781c'], green: ['#7dffb0', '#12a06c'], violet: ['#cf9bff', '#6a35e0'], red: ['#ff8c7a', '#e01f48'] };
function pellet([light, deep], r) {
    const d = r * 2 + 1, c = canvas(d, d), x = ctxOf(c);
    for (let j = 0; j < d; j++)
        for (let i = 0; i < d; i++) {
            const q = Math.hypot(i - r, j - r);
            if (q > r + .3)
                continue;
            x.fillStyle = q > r - .8 ? deep : q > r - 1.7 ? light : '#fff';
            x.fillRect(i, j, 1, 1);
        }
    return c;
}
function halo(color, r) {
    const c = canvas(r * 2, r * 2), x = ctxOf(c), g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, color + '88');
    g.addColorStop(.45, color + '2e');
    g.addColorStop(1, color + '00');
    x.fillStyle = g;
    x.fillRect(0, 0, r * 2, r * 2);
    return c;
}
const table = (f) => Object.fromEntries(Object.entries(SHOT).map(([k, v]) => [k, f(v)]));
export const pellets = table(c => pellet(c, 3)), dots = table(c => pellet(c, 2)), halos = table(c => halo(c[0], 10)), blooms = table(c => halo(c[0], 48));
/** 4方向対称の機体。計算しているのは右下の1/4だけ */
export function mirrorBoss() {
    const q = 30, c = canvas(q * 2, q * 2), x = ctxOf(c), ramp = ['#0a0d2c', '#0f4f66', '#17938f', '#48e6c2', '#d9fff0'], gold = ['#7a3410', '#d9771c', '#ffd23d', '#fff6b0'];
    const inside = (i, j) => {
        const d = i + j;
        if (i < 0 || j < 0)
            return true;
        const wing = i > 8 && i < 28 && j > i * .28 && j < i * .28 + 7.5 - (i - 8) * .16, horn = j > 8 && j < 28 && i > j * .3 && i < j * .3 + 5.5 - (j - 8) * .13;
        return d < 20 || wing || horn;
    };
    for (let j = 0; j < q; j++)
        for (let i = 0; i < q; i++) {
            if (!inside(i, j))
                continue;
            const edge = !inside(i + 1, j) || !inside(i, j + 1) || (i + j >= 20 && (!inside(i - 1, j) || !inside(i, j - 1)));
            const d = i + j, vein = d > 13 && d < 16 || (i > 12 && (i * 2 + j) % 9 === 0);
            const base = edge ? ramp[0] : vein ? gold[d > 14 ? 1 : 2] : ramp[1 + (d * 3 + (i & 1)) % 3];
            const glow = !edge && !vein && hash(i >> 1, j >> 1, 4) > .86 ? ramp[4] : base;
            x.fillStyle = d < 7 ? gold[Math.max(0, 3 - (d >> 1))] : glow;
            for (const [px, py] of [[q + i, q + j], [q - 1 - i, q + j], [q + i, q - 1 - j], [q - 1 - i, q - 1 - j]])
                x.fillRect(px, py, 1, 1);
        }
    return c;
}
/** ブラックホール。手前の円盤・影・重力で持ち上がった奥の円盤 */
export function blackHole(r, frames = 12) {
    const w = r * 8, h = r * 6, hot = ['#000000', '#6e1426', '#c93a22', '#ff8a24', '#ffd75e', '#fffbe0'];
    return Array.from({ length: frames }, (_, f) => paint(w, h, hot, (i, j) => {
        const x = (i + .5 - w / 2) / r, y = (j + .5 - h / 2) / r, d = Math.hypot(x, y), e = Math.hypot(x, y / .24), a = Math.atan2(y / .24, x);
        const swirl = noise((a / (Math.PI * 2) + 1 - f / frames) * 12, e * 2.2, 12, 7);
        const beam = 1 - x * .13;
        if (e > 1.45 && e < 3.6 && (y > 0 || d > 1)) {
            const v = Math.pow(1 - (e - 1.45) / 2.2, .8) * (.62 + swirl * .6) * beam;
            return v < .1 ? null : v;
        }
        if (d < 1)
            return 0;
        if (d < 1.14)
            return 1;
        const arc = (y < 0 ? 1.75 : 1.36) - Math.abs(x) * .12;
        if (d < arc)
            return (1 - (d - 1.14) / (arc - 1.1)) * (.7 + swirl * .35) * beam;
        return null;
    }));
}
const MINI = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'], '+': ['000', '010', '111', '010', '000'], '×': ['000', '101', '010', '101', '000'] };
export function tiny(ctx, s, x, y, color) {
    x = Math.round(x - s.length * 2);
    y = Math.round(y);
    for (const [dx, dy, ink] of [[1, 1, '#0a0d2c'], [0, 0, color]]) {
        ctx.fillStyle = ink;
        [...s].forEach((ch, k) => MINI[ch]?.forEach((row, j) => { for (let i = 0; i < 3; i++)
            if (row[i] === '1')
                ctx.fillRect(x + k * 4 + i + dx, y + j + dy, 1, 1); }));
    }
}
const LOGO = {
    '3': ['11110', '00011', '00011', '01110', '00011', '00011', '11110'], '2': ['11110', '00011', '00011', '01110', '11000', '11000', '11111'],
    B: ['11110', '11011', '11011', '11110', '11011', '11011', '11110'], Y: ['11011', '11011', '11011', '01110', '00110', '00110', '00110'],
    T: ['11111', '11111', '00110', '00110', '00110', '00110', '00110'], E: ['11111', '11000', '11000', '11110', '11000', '11000', '11111'], S: ['01111', '11000', '11000', '01110', '00011', '00011', '11110'],
};
/** 題字。1文字を5×7の表から拡大し、厚みと光沢を足す */
export function logo(text, u) {
    const adv = u * 5 + Math.ceil(u * .8), w = [...text].reduce((a, c) => a + (c === ' ' ? u * 3 : adv), 0) + 8, c = canvas(w, u * 7 + 10), x = ctxOf(c);
    const stamp = (ox, oy, ink) => { let px = 3; for (const ch of text) {
        if (ch === ' ') {
            px += u * 3;
            continue;
        }
        LOGO[ch].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1')
            for (let k = 0; k < u; k++) {
                x.fillStyle = ink(j * u + k);
                x.fillRect(px + i * u + ox, 3 + j * u + k + oy, u, 1);
            } }));
        px += adv;
    } };
    for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2], [2, 5], [-2, 5], [0, 5]])
        stamp(a, b, () => '#0a0d2c');
    for (let d = 3; d > 0; d--)
        stamp(0, d, () => '#b3400f');
    const H = u * 7, ramp = ['#ffffff', '#fff7a8', '#ffe94a', '#ffc72e', '#ff982b'];
    stamp(0, 0, y => y === Math.floor(H * .5) ? '#ffffff' : ramp[Math.min(4, Math.floor((y % Math.ceil(H / 2 + 1)) / (H / 2 + 1) * 5))]);
    return c;
}
