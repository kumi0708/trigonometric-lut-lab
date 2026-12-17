import { Game, MULT, STEPS } from './game.js';
import { logo } from './art.js';
import { mute, music, voice, wake } from './audio.js';
import { initLab, labFrame, labSize, relabel, showLab } from './lab.js';
import { howFrame, initHow } from './how.js';
import { $, isEnglish, L, num, setEnglish } from './dom.js';
const store = { get: (k) => { try {
        return localStorage.getItem('lut32.' + k);
    }
    catch {
        return null;
    } }, set: (k, v) => { try {
        localStorage.setItem('lut32.' + k, v);
    }
    catch { /* 保存できなくても遊べる */ } } };
const game = new Game($('game'));
game.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let best = +(store.get('best') ?? 0);
let tab = 'play', muted = store.get('mute') === '1', last = performance.now();
mute(muted);
$('logo').replaceWith(Object.assign(logo('32 BYTES', 8), { id: 'logo' }));
// ---- 画面の部品
function wheel() {
    const n = $('wheel'), c = n.getContext('2d'), r = 32, N = STEPS[game.step];
    c.clearRect(0, 0, 80, 80);
    c.fillStyle = '#0a0d2ccc';
    c.beginPath();
    c.arc(40, 40, 39, 0, 7);
    c.fill();
    c.strokeStyle = '#ffe94a66';
    c.beginPath();
    if (N <= 64)
        for (let i = 0; i < N; i++) {
            const a = i / N * Math.PI * 2;
            c.moveTo(40, 40);
            c.lineTo(40 + Math.cos(a) * r, 40 + Math.sin(a) * r);
        }
    c.stroke();
    c.fillStyle = game.calc ? '#57f0ff' : '#ffe94a';
    for (let i = 0; i < N; i++) {
        const a = i / N * Math.PI * 2, s = N > 64 ? 1.5 : 3;
        c.fillRect(40 + Math.cos(a) * r - s / 2, 40 + Math.sin(a) * r - s / 2, s, s);
    }
}
let drawn = '';
function hud() {
    const g = game, on = g.mode !== 'title';
    $('hud').hidden = !on;
    if (!on) {
        $('title-n').textContent = L(`いまの表は ${g.titleN} 段階 = ${g.titleN / 2} バイト`, `Table right now: ${g.titleN} steps = ${g.titleN / 2} bytes`);
        return;
    }
    $('score').textContent = String(g.score).padStart(7, '0');
    $('mult').textContent = '×' + MULT[g.step];
    $('lives').textContent = '▲'.repeat(Math.max(0, g.lives));
    $('chain').textContent = g.chain > 1 ? `${g.chain} CHAIN` : '';
    const load = Math.round(g.load * 100), slow = g.speed < .9;
    $('cpu').textContent = `${num(load)}%`;
    $('cpu-bar').style.width = `${Math.min(100, load)}%`;
    $('cpu-box').classList.toggle('hot', load > 100);
    $('cpu-note').textContent = slow ? L(`処理落ち　速さ${Math.round(g.speed * 100)}%`, `Slowdown: ${Math.round(g.speed * 100)}% speed`) : `sin/cos ${num(g.calls)}${L('組', ' pairs')}`;
    $('gauge').style.width = `${g.gauge}%`;
    const key = `${g.step}${g.calc}${g.locked}${isEnglish()}`;
    if (key !== drawn) {
        drawn = key;
        wheel();
        $('table-name').textContent = g.calc ? L('直接計算', 'Direct') : `${STEPS[g.step]}${L('段階', ' steps')}`;
        $('table-size').textContent = g.locked ? L('表なし', 'No table') : `${STEPS[g.step] / 2} B`;
        $('finer').disabled = g.locked || g.step === STEPS.length - 1;
        $('coarser').disabled = g.locked || g.step === 0;
    }
    const b = g.bossName;
    $('boss').hidden = !b;
    if (b) {
        $('boss-name').textContent = L(b[0], b[1]);
        $('boss-life').style.width = `${g.bossLife * 100}%`;
    }
    const m = g.message;
    $('say').textContent = m ? L(m.s[0], m.s[1]) : '';
    $('say').classList.toggle('alert', !!m && /WARNING|！/.test(m.s[0]));
}
function start(stage = 0, auto = false, intro = stage === 0) { game.auto = auto; $('title').hidden = $('over').hidden = true; $('calc-button').hidden = auto; $('auto-tag').hidden = !auto; game.resize(); game.start(stage, intro); wake(game.sampler); if (!intro)
    music(stage); pause(false); }
function pause(v) { game.paused = v; $('paused').hidden = !v; if (v)
    music(-1);
else if (game.mode === 'play' && !game.locked)
    music(game.stage); }
function home() { game.mode = 'title'; game.auto = false; $('title').hidden = false; $('over').hidden = true; $('paused').hidden = true; game.paused = false; $('calc-button').hidden = true; $('auto-tag').hidden = true; music(-1); }
game.onEnd = () => { const won = game.mode === 'clear'; if (!game.auto && game.score > best) {
    best = game.score;
    store.set('best', String(best));
} $('over-title').textContent = won ? L('重力波、検出', 'Wave detected') : L('撃墜', 'Shot down'); $('final').textContent = num(game.score); $('best').textContent = num(best); $('over-note').textContent = won ? L('32バイトの表で、時空の果てまで来た。', 'A 32-byte table carried you to the edge of spacetime.') : L('表を粗くすると、弾の隙間が広がる。', 'A coarser table opens wider gaps between bullets.'); $('again').textContent = won ? L('最初から', 'Play again') : L('この面から続ける', 'Continue this stage'); $('calc-button').hidden = true; setTimeout(() => { if (game.mode !== 'play' && game.mode !== 'title')
    $('over').hidden = false; }, won ? 300 : 900); };
$('start').onclick = () => start();
$('watch').onclick = () => start(0, true);
$('again').onclick = () => start(game.mode === 'clear' ? 0 : game.stage, game.auto, game.mode === 'clear');
$('home').onclick = $('quit').onclick = home;
$('resume').onclick = () => pause(false);
$('pause').onclick = () => { if (game.mode === 'play')
    pause(!game.paused); };
$('finer').onclick = () => game.setStep(game.step + 1);
$('coarser').onclick = () => game.setStep(game.step - 1);
const setMute = (v) => { muted = v; mute(v); store.set('mute', v ? '1' : '0'); $('mute').setAttribute('aria-pressed', String(v)); $('mute').textContent = v ? L('音 オフ', 'Sound off') : L('音 オン', 'Sound on'); };
$('mute').onclick = () => setMute(!muted);
// ---- 操作
addEventListener('keydown', e => {
    if (tab !== 'play' || e.metaKey || e.ctrlKey || e.altKey)
        return;
    const btn = document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLAnchorElement;
    if (game.mode === 'title') {
        if (!e.repeat && (e.code === 'Enter' || e.code === 'Space') && !btn) {
            e.preventDefault();
            start();
        }
        return;
    }
    if (game.mode !== 'play')
        return;
    if (!e.repeat) {
        if (e.code === 'KeyZ' || e.code === 'KeyQ')
            game.setStep(game.step - 1);
        if (e.code === 'KeyX' || e.code === 'KeyE')
            game.setStep(game.step + 1);
        if (e.code === 'KeyM')
            setMute(!muted);
        if (e.code === 'KeyP' || e.code === 'Escape')
            pause(!game.paused);
    }
    if (game.paused)
        return;
    if (e.code.startsWith('Arrow') || e.code === 'Space')
        e.preventDefault();
    if (!game.auto)
        game.keys.add(e.code);
});
addEventListener('keyup', e => { if (!game.auto)
    game.keys.delete(e.code); });
addEventListener('blur', () => { game.keys.clear(); game.hold = false; if (game.mode === 'play' && tab === 'play')
    pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'play')
    pause(true); });
const field = $('game');
let grab = null;
const world = (e) => { const r = field.getBoundingClientRect(); return [e.clientX / r.width * game.W, e.clientY / r.height * game.H]; };
field.onpointerdown = e => { if (game.mode !== 'play' || game.auto)
    return; field.setPointerCapture(e.pointerId); const [x, y] = world(e); grab = { id: e.pointerId, x: game.p.x - x, y: game.p.y - y }; };
field.onpointermove = e => { if (!grab || grab.id !== e.pointerId)
    return; const [x, y] = world(e); game.drag = { x: grab.x + x * 1, y: grab.y + y }; };
field.onpointerup = field.onpointercancel = () => { grab = null; game.drag = null; };
const cb = $('calc-button');
cb.onpointerdown = e => { e.preventDefault(); cb.setPointerCapture(e.pointerId); game.hold = true; };
cb.onpointerup = cb.onpointercancel = () => { game.hold = false; };
cb.oncontextmenu = e => e.preventDefault();
// ---- ページの切り替え
function route() {
    const [a, b] = location.hash.replace(/^#\/?/, '').split('/');
    const next = ['play', 'lab', 'how'].includes(a) ? a : 'play';
    if (tab === 'play' && next !== 'play' && game.mode === 'play')
        pause(true);
    tab = next;
    for (const k of ['play', 'lab', 'how']) {
        $(k).hidden = k !== tab;
        k === tab ? $('tab-' + k).setAttribute('aria-current', 'page') : $('tab-' + k).removeAttribute('aria-current');
    }
    scrollTo(0, 0);
    game.keys.clear();
    if (tab === 'play')
        game.resize();
    if (tab === 'lab')
        showLab(b === 'wave' ? 'wave' : 'table');
}
function language(v) { setEnglish(v); $('lang').textContent = v ? '日本語' : 'English'; store.set('lang', v ? 'en' : 'ja'); drawn = ''; setMute(muted); relabel(); }
$('lang').onclick = () => language(!isEnglish());
addEventListener('hashchange', route);
addEventListener('resize', () => { if (tab === 'play')
    game.resize(); if (tab === 'lab')
    labSize(); });
initLab();
initHow();
const asked = new URLSearchParams(location.search).get('lang') ?? store.get('lang');
language(asked === 'en');
route();
home();
voice(game.table);
let running = true;
function step(dt) { if (tab === 'play') {
    if (!game.paused)
        game.update(dt);
    game.draw();
    hud();
}
else if (tab === 'lab')
    labFrame(dt);
else
    howFrame(dt); }
function frame(now) { const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; if (running)
    step(dt); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
// 図の書き出しと動作確認で、時間を1コマずつ進めるための入口
Object.assign(window, { lut32: { game, step, start, stop: () => { running = false; } } });
