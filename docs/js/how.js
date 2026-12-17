// しくみページ。インフォグラフィックの4コマを、触れる図にする
import { makeSampler, TAU } from './lut.js';
import * as art from './art.js';
import { cpuLoad } from './game.js';
import { drawDial, grabAngle } from './lab.js';
import { template } from './chirp.js';
import { $, L, num } from './dom.js';
const elite = makeSampler('byte', 64), o = new Float64Array(2);
let t = 0, aim = 34, deg = 130, held = 0, shots = [], cool = 0, count = 120, lag = 0, tick = [0, 0], chirp, hole;
const view = (id) => { const n = $(id); return { n, c: art.ctxOf(n), w: n.width, h: n.height }; };
function arrow(c, x, y, u, v, color) { const a = Math.atan2(v - y, u - x); c.strokeStyle = c.fillStyle = color; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); c.beginPath(); c.moveTo(u, v); for (const s of [-.45, .45])
    c.lineTo(u - Math.cos(a + s) * 8, v - Math.sin(a + s) * 8); c.fill(); }
function vector(dt) {
    const { c, w, h } = view('how-aim'), a = aim * TAU / 360, x = 40, y = h - 34, r = h * .62;
    c.fillStyle = '#080b2c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#33408c';
    for (let i = 0; i < 40; i++)
        c.fillRect((i * 73) % w, (i * 47) % h, 1, 1);
    if ((cool -= dt) < 0) {
        cool = .16;
        shots.push({ x, y, a });
    }
    for (const s of shots) {
        s.x += Math.cos(s.a) * 130 * dt;
        s.y -= Math.sin(s.a) * 130 * dt;
        c.drawImage(art.halos.gold, Math.round(s.x) - 10, Math.round(s.y) - 10);
        c.drawImage(art.pellets.gold, Math.round(s.x) - 3, Math.round(s.y) - 3);
    }
    shots = shots.filter(s => s.x < w + 9 && s.y > -9);
    const u = x + Math.cos(a) * r, v = y - Math.sin(a) * r;
    arrow(c, x, y, u, y, '#57f0ff');
    arrow(c, u, y, u, v, '#ff79d2');
    arrow(c, x, y, u, v, '#ffe94a');
    c.drawImage(art.ship, x - 12, y - 11);
    $('aim-read').innerHTML = `θ = ${Math.round(aim)}°　<b class="cos">Δx = v × ${Math.cos(a).toFixed(3)}</b>　<b class="sin">Δy = v × ${Math.sin(a).toFixed(3)}</b>`;
}
function machines(dt) {
    const { c, w, h } = view('how-cpu'), half = w / 2;
    lag += dt;
    c.fillStyle = '#080b2c';
    c.fillRect(0, 0, w, h);
    [true, false].forEach((calc, k) => {
        const load = cpuLoad(count, calc), skip = Math.max(1, Math.ceil(load)), f = Math.floor(lag * 60);
        if (Math.floor(f / skip) !== Math.floor((f - Math.round(dt * 60)) / skip))
            tick[k] += 1 / 60 * (skip > 1 ? 1 : Math.round(dt * 60)); // 1コマぶんの計算に、何フレームかかるか
        const x0 = k * half, cx = x0 + half / 2, cy = h * .46;
        c.save();
        c.beginPath();
        c.rect(x0, 0, half, h);
        c.clip();
        c.fillStyle = calc ? '#22092c' : '#08203c';
        c.fillRect(x0, 0, half, h);
        for (let i = 0; i < count; i++) {
            const ring = i % 10, a = i * 2.399963 + tick[k] * .25, r = ((ring / 10 + tick[k] * .22) % 1) * h * .72;
            if (calc) {
                o[0] = Math.cos(a);
                o[1] = Math.sin(a);
            }
            else
                elite.pair(a, o);
            const ink = calc ? 'red' : 'cyan';
            c.drawImage(art.dots[ink], Math.round(cx + o[0] * r) - 2, Math.round(cy + o[1] * r) - 2);
        }
        c.drawImage(art.spinner, cx - 12, Math.round(cy) - 9);
        c.restore();
        $(calc ? 'fps-calc' : 'fps-lut').textContent = `${num(Math.round(load * 100))}%　${Math.round(60 / skip)}fps`;
    });
    c.fillStyle = '#ffe94a';
    c.fillRect(half - 1, 0, 2, h);
}
function circle(dt) { if ((held -= dt) < 0)
    deg = (deg + dt * 24) % 360; drawDial($('how-dial'), elite, deg); const j = Math.round(deg / 360 * 64) & 63; elite.pair(deg * TAU / 360, o); $('dial-read').innerHTML = L(`<b>${Math.round(deg)}°</b> → ${j}番 → 表の[${j & 31}]${j > 31 ? 'を<b class="flip">符号反転</b>' : 'をそのまま'} → sin = ${o[1].toFixed(3)}`, `<b>${Math.round(deg)}°</b> → step ${j} → entry [${j & 31}]${j > 31 ? ', <b class="flip">sign flipped</b>' : ' as is'} → sin = ${o[1].toFixed(3)}`); }
function wave() {
    const { c, w, h } = view('how-wave'), p = (t * .28) % 1.25, u = Math.min(1, p / .94), d = 42 * Math.pow(Math.max(0, 1 - u), .27), a = -9 * Math.pow(Math.max(0, 1 - u), .625) * 4, cx = w / 2, cy = h * .36;
    c.fillStyle = '#0b0718';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#6b3350';
    for (let i = 0; i < 26; i++)
        for (let j = 0; j < 64; j++) {
            const r = i * 9 + 14, q = j / 64 * TAU, k = Math.sin(r * .09 - a * 2 + 2 * q) * (2 + 4 * u);
            c.fillRect(Math.round(cx + Math.cos(q) * (r + k)), Math.round(cy + Math.sin(q) * (r + k) * .6), 1, 1);
        }
    const f = hole[Math.floor(t * 12) % hole.length];
    (u < 1 ? [0, Math.PI] : [0]).map(s => [cx + Math.cos(a + s) * d, cy + Math.sin(a + s) * d * .5]).sort((m, n) => m[1] - n[1]).forEach(([x, y]) => c.drawImage(f, Math.round(x - f.width / 2), Math.round(y - f.height / 2)));
    c.fillStyle = '#57f0ff';
    let prev = h * .84;
    for (let x = 0; x < w * Math.min(1, p); x++) {
        const y = h * .84 - chirp[Math.min(1023, Math.floor(x / w * 1024))] * h * 1.1;
        c.fillRect(x, Math.min(prev, y), 1, Math.max(1, Math.abs(prev - y)));
        prev = y;
    }
}
export function howFrame(dt) { t += dt; vector(dt); machines(dt); circle(dt); wave(); }
export function initHow() {
    chirp = template(26)[0];
    hole = art.blackHole(9);
    const n = $('how-aim'), go = (e) => { const r = n.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * n.width - 40, y = n.height - 34 - (e.clientY - r.top) / r.height * n.height; aim = Math.max(2, Math.min(88, Math.atan2(y, x) * 360 / TAU)); };
    n.onpointermove = go;
    n.onpointerdown = go;
    grabAngle($('how-dial'), d => { deg = d; held = 4; });
    const s = $('cpu-count');
    s.oninput = () => { count = +s.value; $('cpu-out').textContent = String(count); };
}
