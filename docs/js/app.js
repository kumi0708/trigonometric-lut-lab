import { makeSampler, scan, degrees, TAU } from './lut.js';
const el = (id) => document.getElementById(id);
const select = (id) => el(id);
const check = (id) => el(id);
const write = (id, s) => { el(id).textContent = s; };
const activeLabel = { direct: '直接計算', full: 'Full LUT', half: 'Half LUT', quarter: 'Quarter LUT', fixed: 'Fixed-point LUT', interp: 'Interpolated LUT' };
const palette = { cyan: '#60e5e4', amber: '#ffb857', rose: '#ff7392', muted: '#bac6b0' };
const base = makeSampler('direct', 16);
let selected = makeSampler('quarter', 16);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !reduced, elapsed = 0, prev = 0, nextFrame = 0, timing = 0, smooth = 0;
let worker;
const buffers = [new Float64Array(2), new Float64Array(2)];
const canvases = ['exact', 'approx'].map(id => {
    const node = el(id);
    const ctx = node.getContext('2d', { alpha: false });
    if (!ctx)
        throw Error('Canvas 2D is not available');
    return { node, ctx };
});
const number = (n) => n.toLocaleString('ja-JP');
const errorText = (n) => n === 0 ? '0' : n < .001 ? n.toExponential(2) : n.toFixed(4);
function settings() {
    const method = select('method').value;
    const n = +select('segments').value;
    return { method, n, interpolation: check('interpolation').checked && method !== 'interp' && method !== 'direct' };
}
function readout() {
    const { method, n, interpolation } = settings();
    selected = makeSampler(method, n, interpolation);
    check('interpolation').disabled = method === 'interp' || method === 'direct';
    select('segments').disabled = method === 'direct';
    const error = scan(selected);
    write('activeMethod', activeLabel[method]);
    write('angleStep', method === 'direct' ? '連続角' : `${+(360 / n).toFixed(4)}° / STEP`);
    write('max', errorText(error.max));
    write('memory', `${number(selected.bytes)} B`);
    write('detail', `RMS ${errorText(error.rms)} ｜ 保存値 ${selected.entries} 個 ｜ ${method === 'direct' ? 'テーブルなし' : selected.mode === 'linear' ? '線形補間' : '最近傍'}`);
    renderBars('storage', ['full', 'half', 'quarter', 'fixed'].map(m => {
        const bytes = makeSampler(m, n).bytes;
        return { name: activeLabel[m], v: bytes, text: `${number(bytes)} B`, selected: m === method };
    }));
}
function renderBars(id, rows) {
    const max = Math.max(1e-9, ...rows.map(r => r.v));
    el(id).replaceChildren(...rows.map(r => {
        const row = document.createElement('div');
        row.className = 'barrow' + (r.selected ? ' active' : '');
        const title = document.createElement('span');
        title.textContent = r.name;
        const track = document.createElement('div');
        track.className = 'track';
        const bar = document.createElement('i');
        bar.style.width = `${r.v / max * 100}%`;
        track.append(bar);
        const value = document.createElement('strong');
        value.textContent = r.text;
        row.append(title, track, value);
        return row;
    }));
}
function probeAngle() {
    return Number(check('probe').value) * TAU / 360;
}
function probeReadout() {
    const a = probeAngle();
    selected.pair(a, buffers[1]);
    const [x, y] = buffers[1];
    const shift = Math.atan2(Math.sin(Math.atan2(y, x) - a), Math.cos(Math.atan2(y, x) - a));
    write('probeValue', `${check('probe').value}°`);
    write('deviation', `${Math.abs(degrees(shift)).toFixed(3)}°`);
}
function line(ctx, x, y, u, v) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
}
function field(view, kind, count, pattern, phase) {
    const { ctx, node } = view;
    const w = node.width, h = node.height;
    const cx = w * .5, cy = h * .5, r = Math.min(w, h) * .415;
    const s = kind === 0 ? base : selected, out = buffers[kind];
    ctx.fillStyle = '#101611';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#293928';
    ctx.lineWidth = 1;
    const step = w / 18;
    ctx.beginPath();
    for (let x = cx % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
    }
    for (let y = cy % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
    }
    ctx.stroke();
    for (const coeff of [.33, .67, 1]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * coeff, 0, TAU);
        ctx.stroke();
    }
    ctx.strokeStyle = '#465842';
    line(ctx, 0, cy, w, cy);
    line(ctx, cx, 0, cx, h);
    ctx.fillStyle = '#9dae95';
    ctx.font = `${Math.max(10, w * .025)}px monospace`;
    ctx.fillText('0°', cx + r + 5, cy - 7);
    ctx.fillText('90°', cx + 6, cy - r + 3);
    const sampleEvery = Math.max(1, Math.ceil(count / 2500)), size = Math.max(1.4, w / 280);
    ctx.fillStyle = kind === 0 ? palette.cyan : palette.amber;
    let keep = 0;
    for (let i = 0; i < count; i++) {
        const u = (i * .618033988749895) % 1, v = (i * .414213562373095) % 1;
        const wave = (v + phase * .38) % 1;
        const a = pattern === 'fan' ? (u - .5) * 1.7 + phase * .45 : pattern === 'spiral' ?
            (i % 4) * TAU / 4 + wave * 1.7 + phase * .5 + u * .05 : u * TAU + phase * .31;
        s.pair(a, out);
        const spread = r * (.12 + wave * .88);
        const x = cx + out[0] * spread, y = cy - out[1] * spread;
        if (i % sampleEvery === 0)
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
        keep += x; // All selected vectors are evaluated, including the ones not drawn.
    }
    node.dataset.checksum = keep.toFixed(2);
    const a = probeAngle(), px = cx + Math.cos(a) * r, py = cy - Math.sin(a) * r;
    s.pair(a, out);
    const sx = cx + out[0] * r, sy = cy - out[1] * r;
    ctx.lineWidth = Math.max(1.5, w / 340);
    if (kind && check('ghost').checked) {
        ctx.strokeStyle = palette.cyan;
        ctx.setLineDash([6, 5]);
        line(ctx, cx, cy, px, py);
        ctx.setLineDash([]);
    }
    ctx.strokeStyle = kind ? palette.amber : palette.cyan;
    line(ctx, cx, cy, sx, sy);
    if (kind && check('ghost').checked) {
        ctx.strokeStyle = palette.rose;
        line(ctx, px, py, sx, sy);
        ctx.fillStyle = palette.rose;
        ctx.fillRect(px - 2, py - 2, 4, 4);
    }
    ctx.fillStyle = kind ? palette.amber : palette.cyan;
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
    ctx.fillStyle = '#d1e0c6';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx - 8, cy + 6);
    ctx.closePath();
    ctx.fill();
}
function draw() {
    const count = +select('dots').value, pattern = select('pattern').value;
    const a = performance.now();
    for (let i = 0; i < canvases.length; i++)
        field(canvases[i], i, count, pattern, elapsed);
    const cpu = performance.now() - a;
    smooth = smooth ? smooth * .88 + cpu * .12 : cpu;
    if (a - timing > 220 || !playing) {
        const visible = Math.ceil(count / Math.max(1, Math.ceil(count / 2500)));
        write('frame', `${number(count)} 発/面・描画 ${number(visible)} 発/面 ｜ ${playing ? 'CPU' : '静止描画'} ${smooth.toFixed(1)} ms`);
        timing = a;
    }
}
function frame(t) {
    if (!playing)
        return;
    if (prev)
        elapsed += Math.min(.055, (t - prev) / 1000);
    prev = t;
    draw();
    nextFrame = requestAnimationFrame(frame);
}
function play(value) {
    playing = value;
    prev = 0;
    cancelAnimationFrame(nextFrame);
    write('play', value ? 'Ⅱ 一時停止' : '▶ 再生');
    if (value)
        nextFrame = requestAnimationFrame(frame);
    else
        draw();
}
function resize() {
    for (const { node } of canvases) {
        const rect = node.getBoundingClientRect();
        const dpr = Math.min(devicePixelRatio, 1.6);
        node.width = Math.max(1, Math.round(rect.width * dpr));
        node.height = Math.max(1, Math.round(rect.height * dpr));
    }
    draw();
}
function resetBenchmark() {
    worker?.terminate();
    worker = undefined;
    el('bench').disabled = false;
    write('benchStatus', '未計測');
    el('benchResults').replaceChildren();
}
el('bench').addEventListener('click', () => {
    if (worker)
        return;
    const button = el('bench');
    button.disabled = true;
    el('benchResults').replaceChildren();
    write('benchStatus', '測定中…');
    if (playing)
        play(false);
    try {
        const job = new Worker('./js/worker.js?v=1', { type: 'module' });
        worker = job;
        const stop = (message) => { job.terminate(); worker = undefined; button.disabled = false; write('benchStatus', message); };
        job.onerror = () => stop('計測に失敗しました。再試行してください。');
        job.onmessage = (event) => {
            const { result, count } = event.data;
            if (!Number.isFinite(event.data.audit)) {
                stop('計測結果が無効です');
                return;
            }
            renderBars('benchResults', result.map(row => ({
                name: activeLabel[row.method], v: row.ms, text: `${row.ms.toFixed(2)} ms · ${row.ms > 0 ? (count / row.ms / 1000).toFixed(1) : '—'} M組/s`, selected: row.method === selected.method
            })));
            stop(`${number(count)} 組 × 7回の中央値 ｜ 時間の棒は短いほど速い`);
        };
        job.postMessage(settings());
    }
    catch {
        button.disabled = false;
        write('benchStatus', 'このブラウザでは計測を開始できません。');
    }
});
for (const id of ['method', 'segments', 'interpolation'])
    el(id).addEventListener('change', () => {
        if (id === 'segments' || id === 'interpolation')
            resetBenchmark();
        else if (!worker && el('benchResults').children.length)
            resetBenchmark();
        readout();
        probeReadout();
        draw();
    });
for (const id of ['dots', 'pattern', 'ghost'])
    el(id).addEventListener('change', draw);
el('probe').addEventListener('input', () => { probeReadout(); draw(); });
el('play').addEventListener('click', () => play(!playing));
el('reset').addEventListener('click', () => { elapsed = 0; draw(); });
document.addEventListener('visibilitychange', () => { prev = 0; });
readout();
probeReadout();
resize();
play(playing);
new ResizeObserver(resize).observe(el('exact'));
