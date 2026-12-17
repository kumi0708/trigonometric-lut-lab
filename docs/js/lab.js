import { makeSampler, scan, TAU, methods } from './lut.js';
import * as art from './art.js';
import { drawMandala } from './mandala.js';
import { BANK, DATA, HOP, LAGS, LEN, massOf, match, observe, template } from './chirp.js';
import { $, L, num } from './dom.js';
export const NAME = { direct: ['直接計算', 'Direct'], full: ['全周', 'Full'], half: ['半周', 'Half'], quarter: ['1/4周', 'Quarter'], fixed: ['整数', 'Fixed-point'], interp: ['補間', 'Interpolated'], byte: ['Elite式', 'Elite-style'] };
const NS = [8, 16, 32, 64, 128, 256, 512, 1024], exact = makeSampler('direct', 16), out = new Float64Array(2);
let method = 'byte', n = 16, linear = false, pattern = 'flower', wipe = .5, angle = 34, t = 0, from = makeSampler('byte', 16), now = from, mix = 1, heat = new Float32Array(1), W = 320, H = 240, boss, quiet = 0;
let race;
/** 表の円とROMの中身。しくみページでも使う */
export function drawDial(node, s, deg) {
    const c = art.ctxOf(node), w = node.width, h = node.height, cx = w / 2, cy = h / 2, r = Math.min(w, h) * .4, a = deg * TAU / 360;
    c.clearRect(0, 0, w, h);
    const kept = s.method === 'direct' ? 0 : s.method === 'full' ? TAU : s.entries === s.n / 2 ? Math.PI : Math.PI / 2;
    c.fillStyle = '#1a2260';
    c.beginPath();
    c.arc(cx, cy, r, 0, TAU);
    c.fill();
    if (kept) {
        c.fillStyle = '#ffe94a';
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, r, -kept, 0);
        c.closePath();
        c.fill();
    }
    c.strokeStyle = '#5b6fc4';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - r, cy);
    c.lineTo(cx + r, cy);
    c.moveTo(cx, cy - r);
    c.lineTo(cx, cy + r);
    c.stroke();
    if (s.method !== 'direct' && s.n <= 128)
        for (let i = 0; i < s.n; i++) {
            const q = i / s.n * TAU, d = s.n > 64 ? 3 : 6;
            c.fillStyle = i / s.n * TAU <= kept - 1e-6 || kept === Math.PI / 2 && i === s.n / 4 ? '#fff' : '#7486d8';
            c.fillRect(Math.round(cx + Math.cos(q) * r - d / 2), Math.round(cy - Math.sin(q) * r - d / 2), d, d);
        }
    s.pair(a, out);
    const x = cx + out[0] * r, y = cy - out[1] * r;
    c.lineWidth = 4;
    c.strokeStyle = '#ff79d2';
    c.beginPath();
    c.moveTo(x, cy);
    c.lineTo(x, y);
    c.stroke();
    c.strokeStyle = '#57f0ff';
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(x, cy);
    c.stroke();
    c.setLineDash([5, 6]);
    c.lineWidth = 2;
    c.strokeStyle = '#fff';
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * r * 1.16, cy - Math.sin(a) * r * 1.16);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 4;
    c.strokeStyle = '#ff5a3d';
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(x, y);
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(cx + Math.cos(a) * r * 1.16, cy - Math.sin(a) * r * 1.16, 8, 0, TAU);
    c.fill();
    c.fillStyle = '#ff5a3d';
    c.beginPath();
    c.arc(x, y, 6, 0, TAU);
    c.fill();
}
/** 円の上をつまんで角度を決める */
export function grabAngle(node, set) {
    const go = (e) => { const r = node.getBoundingClientRect(); set((Math.atan2(r.top + r.height / 2 - e.clientY, e.clientX - r.left - r.width / 2) * 180 / Math.PI + 360) % 360); };
    node.onpointerdown = e => { node.setPointerCapture(e.pointerId); go(e); };
    node.onpointermove = e => { if (node.hasPointerCapture(e.pointerId))
        go(e); };
}
const cells = (a) => { const j = now.mode === 'linear' ? Math.floor(a * n / TAU) : Math.floor(a * n / TAU + .5); return [now.fold(j), now.fold(j + n / 4)]; };
const text = (v) => now.method === 'byte' ? v.toString(16).toUpperCase().padStart(2, '0') : now.method === 'fixed' ? String(v) : v.toFixed(3).replace(/^0/, '');
function drawRom() {
    const node = $('rom'), c = art.ctxOf(node), w = node.width, h = node.height, e = now.entries;
    c.fillStyle = '#0a0d2c';
    c.fillRect(0, 0, w, h);
    if (!e) {
        c.fillStyle = '#8fa2e8';
        c.font = '24px sans-serif';
        c.textAlign = 'center';
        c.fillText(L('表なし。毎回、三角関数を計算', 'No table. Trig runs every time'), w / 2, h / 2 + 8);
        return;
    }
    const cols = e <= 9 ? Math.min(e, 8) : e <= 36 ? 8 : e <= 160 ? 16 : 32, rows = Math.ceil(e / cols), cw = w / cols, ch = Math.min(h / rows, cw * .8), y0 = (h - ch * rows) / 2, [si, co] = cells(angle * TAU / 360), big = cw > 48 && ch > 22;
    for (let i = 0; i < e; i++) {
        const x = (i % cols) * cw, y = y0 + Math.floor(i / cols) * ch, v = heat[i], on = i === si || i === co;
        c.fillStyle = i === si ? '#ff79d2' : i === co ? '#57f0ff' : `rgb(${30 + v * 225},${42 + v * 190},${110 - v * 40})`;
        const g = cw > 14 ? 2 : .5;
        c.fillRect(x + g, y + g, cw - g * 2, ch - g * 2);
        if (big) {
            c.fillStyle = on || v > .5 ? '#0a0d2c' : '#c5d2ff';
            c.font = `${Math.min(21, ch * .55, cw * (now.method === 'byte' ? .45 : .28))}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(text(now.table[i]), x + cw / 2, y + ch / 2 + 1);
        }
    }
}
function refresh() {
    from = now;
    mix = 0;
    now = makeSampler(method, n, linear && method !== 'byte');
    heat = new Float32Array(Math.max(1, now.entries));
    const e = scan(now);
    document.querySelectorAll('[data-method]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.method === method)));
    document.querySelectorAll('[data-n]').forEach(b => { b.setAttribute('aria-pressed', String(+b.dataset.n === n)); b.disabled = method === 'direct'; });
    $('linear').disabled = ['direct', 'interp', 'byte'].includes(method);
    $('linear').checked = now.mode === 'linear';
    $('m-bytes').textContent = num(now.bytes);
    $('m-error').textContent = e.max < 1e-12 ? '0' : e.max < .001 ? e.max.toExponential(1) : e.max.toFixed(3);
    $('tag-right').textContent = method === 'direct' ? L(...NAME.direct) : `${L(...NAME[method])} ${n}${L('段階', ' steps')}`;
    readAngle();
}
function readAngle() {
    const a = angle * TAU / 360;
    now.pair(a, out);
    let d = Math.atan2(out[1], out[0]) - a;
    d -= TAU * Math.round(d / TAU);
    $('m-off').textContent = `${Math.abs(d * 180 / Math.PI).toFixed(1)}°`;
    const [s, c] = cells(a);
    $('reading').innerHTML = now.entries ? `<b class="sin">sin ${Math.round(angle)}° → [${s}] → ${out[1].toFixed(3)}</b><b class="cos">cos ${Math.round(angle)}° → [${c}] → ${out[0].toFixed(3)}</b>` : `<b class="sin">sin ${Math.round(angle)}° = ${out[1].toFixed(3)}</b><b class="cos">cos ${Math.round(angle)}° = ${out[0].toFixed(3)}</b>`;
}
function setWipe(v) { wipe = Math.max(0, Math.min(1, v)); $('wipe').style.left = `${wipe * 100}%`; $('wipe').setAttribute('aria-valuenow', String(Math.round(wipe * 100))); }
export function labSize() {
    for (const id of ['lab-canvas', 'wave-canvas']) {
        const c = $(id), r = c.getBoundingClientRect();
        if (!r.width)
            continue;
        const d = devicePixelRatio || 1;
        if (id === 'wave-canvas') {
            c.width = r.width * d;
            c.height = r.height * d;
            continue;
        }
        const k = Math.max(1, Math.floor(Math.min(r.width, r.height) * d / 230));
        W = c.width = Math.ceil(r.width * d / k);
        H = c.height = Math.ceil(r.height * d / k);
    }
    paintWave();
}
export function labFrame(dt) {
    if (!$('lab-wave').hidden) {
        waveFrame();
        return;
    }
    t += dt;
    mix = Math.min(1, mix + dt * 2.2);
    const c = art.ctxOf($('lab-canvas')), g = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * .6);
    g.addColorStop(0, '#1b1d62');
    g.addColorStop(1, '#060820');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const cut = Math.round(W * wipe), base = { cx: W >> 1, cy: H >> 1, radius: Math.min(W * .62, H * .62), t, pattern, count: 720, glow: true, inner: .12 }, e = mix * mix * (3 - 2 * mix);
    for (let i = 0; i < heat.length; i++)
        heat[i] *= Math.exp(-dt * 5);
    c.save();
    c.beginPath();
    c.rect(0, 0, cut, H);
    c.clip();
    drawMandala(c, { ...base, from: exact, to: exact, mix: 1 });
    c.restore();
    let k = 0;
    c.save();
    c.beginPath();
    c.rect(cut, 0, W - cut, H);
    c.clip();
    drawMandala(c, { ...base, from, to: now, mix: e, read: a => { if (now.entries && (k++ + Math.floor(t * 60)) % 37 === 0)
            for (const i of cells(a))
                heat[i] = 1; } });
    c.restore();
    c.drawImage(boss, (W >> 1) - 9, (H >> 1) - 9);
    if ((quiet -= dt) < 0) {
        quiet = .05;
        drawRom();
        drawDial($('dial'), now, angle);
    }
}
// ---- 競走
function startRace() {
    if (race)
        return;
    const b = $('race'), box = $('lanes');
    b.disabled = true;
    $('race-box').hidden = false;
    $('race-note').textContent = L('計測中…', 'Measuring…');
    box.replaceChildren(...methods.map(m => { const row = document.createElement('div'); row.className = 'lane'; row.dataset.m = m; row.innerHTML = `<span>${L(...NAME[m])}</span><div><i></i></div><b></b>`; const c = art.canvas(art.ship.height, art.ship.width), x = art.ctxOf(c); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(art.ship, 0, 0); row.querySelector('i').append(c); return row; }));
    const done = (s) => { race?.terminate(); race = undefined; b.disabled = false; $('race-note').textContent = s; };
    try {
        race = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        race.onerror = () => done(L('計測できませんでした', 'Measurement failed'));
        race.onmessage = (ev) => {
            const { result, count } = ev.data, best = Math.min(...result.map(r => r.ms)), rank = [...result].sort((a, b) => a.ms - b.ms);
            for (const r of result) {
                const row = box.querySelector(`[data-m=${r.method}]`), ship = row.querySelector('i');
                ship.style.transitionDuration = `${Math.min(9, 1.4 * r.ms / best)}s`;
                row.querySelector('b').textContent = `${num(Math.round(count / r.ms / 1000))}`;
                requestAnimationFrame(() => requestAnimationFrame(() => { ship.style.left = '100%'; }));
                if (r === rank[0])
                    row.classList.add('first');
            }
            done(L(`右の数字は、1秒に求めたsin/cosの組数(百万)。この端末の1位は「${NAME[rank[0].method][0]}」。${rank[0].method === 'direct' ? 'いまのCPUは三角関数も速い。表が効くのは、計算の遅い機械です' : ''}`, `Numbers: million sin/cos pairs per second. Fastest here: ${NAME[rank[0].method][1]}. ${rank[0].method === 'direct' ? 'Modern CPUs are quick at trig; tables shine where computing is slow.' : ''}`));
        };
        race.postMessage({ n, interpolation: linear });
    }
    catch {
        done(L('このブラウザでは計測できません', 'This browser cannot run the benchmark'));
    }
}
// ---- 重力波さがし
let seed = 7, seen = observe(seed), pick = 30, map = Array(BANK).fill(null), bank = Array(BANK).fill(null), scanAt = -1, dirty = true;
const load = (i) => bank[i] ??= template(massOf(i)), test = (i) => map[i] ??= match(seen.data, load(i)), peak = (a) => a.reduce((m, v, i) => v > a[m] ? i : m, 0);
function choose(i) { pick = i; test(i); $('mass').value = String(i); dirty = true; }
function waveFrame() { if (scanAt >= 0) {
    for (let k = 0; k < 2 && scanAt < BANK; k++)
        choose(scanAt++);
    if (scanAt >= BANK) {
        scanAt = -1;
        let b = 0;
        map.forEach((m, i) => { if (m[peak(m)] > map[b][peak(map[b])])
            b = i; });
        choose(b);
        $('sweep').removeAttribute('disabled');
    }
} if (dirty) {
    dirty = false;
    paintWave();
} }
function paintWave() {
    const node = $('wave-canvas'), c = node.getContext('2d'), w = node.width, h = node.height;
    if (!w || $('lab-wave').hidden)
        return;
    const d = devicePixelRatio || 1, snr = test(pick), k = peak(snr), val = snr[k], won = val > 9, mid = h * .27, amp = h * .05;
    c.fillStyle = '#070a26';
    c.fillRect(0, 0, w, h);
    const X = (i) => i / DATA * w;
    c.lineWidth = d;
    c.strokeStyle = '#4e68c8';
    c.beginPath();
    for (let i = 0; i < DATA; i++)
        c.lineTo(X(i), mid - seen.data[i] * amp);
    c.stroke();
    const tp = load(pick)[0];
    c.lineWidth = 2.5 * d;
    c.strokeStyle = won ? '#ffe94a' : '#ff79d2';
    c.beginPath();
    for (let i = 0; i < LEN; i++)
        c.lineTo(X(k * HOP + i), mid - tp[i] * amp * 14);
    c.stroke();
    const y0 = h * .56, ch = h - y0, cw = w / LAGS; // 横が時刻、縦が波形の番号
    for (let j = 0; j < BANK; j++) {
        const m = map[j], y = y0 + (1 - (j + 1) / BANK) * ch;
        if (!m) {
            if (j % 2) {
                c.fillStyle = '#0d1238';
                c.fillRect(0, y, w, ch / BANK + 1);
            }
            continue;
        }
        for (let i = 0; i < LAGS; i += 2) {
            const v = Math.min(1, m[i] / 13), q = v * v;
            c.fillStyle = `rgb(${Math.round(20 + 235 * Math.min(1, q * 2))},${Math.round(20 + 213 * q)},${Math.round(70 + 90 * Math.sin(v * 3))})`;
            c.fillRect(i * cw, y, cw * 2 + 1, ch / BANK + 1);
        }
    }
    const y = y0 + (1 - (pick + .5) / BANK) * ch;
    c.strokeStyle = '#fff';
    c.lineWidth = d;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
    c.strokeStyle = won ? '#ffe94a' : '#ff79d2';
    c.lineWidth = 2 * d;
    c.beginPath();
    c.arc((k + .5) * cw, y, 9 * d, 0, TAU);
    c.stroke();
    const tried = map.filter(Boolean).length;
    $('mass-out').textContent = massOf(pick).toFixed(1);
    $('snr').textContent = val.toFixed(1);
    $('tried').textContent = `${tried} / ${BANK}`;
    $('snr').classList.toggle('won', won);
    $('found').textContent = won ? L(`見つけた！ 隠した波は${seen.mc.toFixed(1)}でした`, `Found it! The hidden wave was ${seen.mc.toFixed(1)}`) : L('まだ雑音と見分けがつかない', 'Still indistinguishable from noise');
}
export function showLab(which) { $('lab-table').hidden = which !== 'table'; $('lab-wave').hidden = which !== 'wave'; document.querySelectorAll('[data-lab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lab === which))); labSize(); }
export function relabel() { if (!race)
    $('race-box').hidden = true; document.querySelectorAll('[data-method]').forEach(b => { b.textContent = L(...NAME[b.dataset.method]); }); const m = mix; refresh(); from = now; mix = m; dirty = true; }
export function initLab() {
    boss = art.orb(8, ['#2a0a2e', '#7a1640', '#d63a4a', '#ff8d4a', '#ffe9a0']);
    $('methods').replaceChildren(...['direct', 'full', 'half', 'quarter', 'byte', 'fixed', 'interp'].map(m => { const b = document.createElement('button'); b.dataset.method = m; b.onclick = () => { method = m; refresh(); }; return b; }));
    $('steps').replaceChildren(...NS.map(v => { const b = document.createElement('button'); b.dataset.n = String(v); b.textContent = String(v); b.onclick = () => { n = v; refresh(); }; return b; }));
    document.querySelectorAll('[data-pattern]').forEach(b => b.onclick = () => { pattern = b.dataset.pattern; document.querySelectorAll('[data-pattern]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $('linear').onchange = e => { linear = e.target.checked; refresh(); };
    $('race').onclick = startRace;
    $('race-close').onclick = () => { $('race-box').hidden = true; };
    grabAngle($('dial'), d => { angle = d; readAngle(); });
    const view = $('lab-view');
    let drag = false;
    const at = (e) => { const r = view.getBoundingClientRect(); setWipe((e.clientX - r.left) / r.width); };
    const cv = $('lab-canvas'), hd = $('wipe');
    for (const x of [cv, hd]) {
        x.onpointerdown = e => { drag = true; x.setPointerCapture(e.pointerId); at(e); };
        x.onpointermove = e => { if (drag)
            at(e); };
        x.onpointerup = x.onpointercancel = () => { drag = false; };
    }
    hd.onkeydown = e => { const s = e.key === 'ArrowLeft' ? -.04 : e.key === 'ArrowRight' ? .04 : 0; if (s) {
        e.preventDefault();
        setWipe(wipe + s);
    } };
    document.querySelectorAll('[data-lab]').forEach(b => b.onclick = () => { location.hash = b.dataset.lab === 'wave' ? '#/lab/wave' : '#/lab'; });
    const m = $('mass');
    m.max = String(BANK - 1);
    m.oninput = () => { scanAt = -1; $('sweep').removeAttribute('disabled'); choose(+m.value); };
    $('sweep').onclick = () => { $('sweep').setAttribute('disabled', ''); scanAt = 0; };
    $('resignal').onclick = () => { seen = observe(++seed * 7919); map = Array(BANK).fill(null); scanAt = -1; $('sweep').removeAttribute('disabled'); choose(Math.floor(BANK * .08)); };
    choose(8);
    relabel();
    setWipe(.5);
}
