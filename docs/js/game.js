import { makeSampler, TAU } from './lut.js';
import * as art from './art.js';
import { drawMandala } from './mandala.js';
import { music, sfx, voice } from './audio.js';
export const STEPS = [8, 16, 32, 64, 256], MULT = [1, 2, 3, 5, 8];
/** 説明用の仮想8ビット機。1.79MHz・60fpsの1フレーム分と、1組のsin/cosにかかるサイクル数の仮定 */
export const CPU = { frame: 29780, calc: 1500, lut: 40 };
export const cpuLoad = (pairs, calc) => pairs * (calc ? CPU.calc : CPU.lut) / CPU.frame;
const direct = makeSampler('direct', 16), tables = STEPS.map(n => makeSampler('byte', n));
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PI = Math.PI, DOWN = PI / 2;
export const NAMES = [['第1面　角度の星域', 'Stage 1: The Angle Sector'], ['第2面　鏡の回廊', 'Stage 2: Hall of Mirrors'], ['最終面　時空のさざ波', 'Final: Ripples in Spacetime']];
const BOSS = [['観覧機 ホイール64', 'WHEEL 64'], ['四分儀 クアドラント', 'QUADRANT'], ['ブラックホール連星', 'BLACK HOLE BINARY']];
export class Game {
    node;
    c;
    W = 480;
    H = 270;
    mode = 'title';
    t = 0;
    stage = 0;
    score = 0;
    lives = 3;
    level = 1;
    gauge = 60;
    step = 3;
    locked = false;
    keys = new Set();
    drag = null;
    hold = false;
    auto = false;
    calm = false;
    paused = false;
    p = { x: 240, y: 230, safe: 0, fire: 0, lean: 0 };
    bullets = [];
    shots = [];
    foes = [];
    bits = [];
    items = [];
    pops = [];
    waves = [];
    calls = 0;
    load = 0;
    speed = 1;
    calc = false;
    message = null;
    chain = 0;
    chainT = 0;
    best = 0;
    grazes = 0;
    shake = 0;
    flash = 0;
    stop = 0;
    stageT = 0;
    phase = 'waves';
    phaseT = 0;
    queue = [];
    scroll = 0;
    history = [];
    orbit = 0;
    merge = -1;
    acc = 0;
    wait = 0;
    burst = 0;
    boss = null;
    onEnd = () => { };
    skies = [];
    worlds;
    stars;
    hole = art.blackHole(11);
    bigHole = art.blackHole(18);
    img = { drone: art.drone, saucer: art.saucer, spinner: art.spinner, mirror: art.mirrorBoss(), core: art.orb(17, ['#2a0a2e', '#7a1640', '#d63a4a', '#ff8d4a', '#ffe9a0']), ball: art.orb(6, ['#10163f', '#2b4aa8', '#5b9bf0', '#c4f2ff']), ball2: art.orb(5, ['#3a1608', '#a8541c', '#ffb13a', '#fff3b0']) };
    lit = new Map();
    o = new Float64Array(2);
    // タイトルで表の細かさを順に変える
    show = { i: 3, from: tables[0], mix: 1, t: 0 };
    constructor(node, c = art.ctxOf(node)) {
        this.node = node;
        this.c = c;
        for (let i = 0; i < 3; i++)
            this.skies.push(art.nebula(i));
        this.worlds = [art.planet(46, ['#0b0b34', '#26307c', '#4a6cd0', '#79b8ee', '#e6fbff'], 5, 0), art.planet(38, ['#1a0d2e', '#6a2f4c', '#c9683f', '#f2b45c', '#fff0c0'], 8, 3, true), art.planet(26, ['#0b0714', '#3a1533', '#7c2a3c', '#c9583c'], 12, 0)];
        this.stars = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }));
        for (const s of Object.values(this.img))
            this.lit.set(s, art.silhouette(s));
    }
    get table() { return tables[this.step]; }
    get sampler() { return this.calc ? direct : this.table; }
    /** 縦長の画面では、上のHUDを避けて敵を下げる */
    get top() { return this.W < this.H ? 52 : 0; }
    get titleN() { return STEPS[this.show.i]; }
    /** 角度から向きを得る唯一の窓口。呼んだ回数がCPU負荷になる */
    dir(a) { this.calls++; this.sampler.pair(a, this.o); return this.o; }
    resize() {
        const r = this.node.getBoundingClientRect(), d = devicePixelRatio || 1;
        if (!r.width)
            return;
        const k = Math.max(1, Math.floor(Math.min(r.height * d / 250, r.width * d / 190)));
        this.W = Math.ceil(r.width * d / k);
        this.H = Math.ceil(r.height * d / k);
        this.node.width = this.W;
        this.node.height = this.H;
        this.c.imageSmoothingEnabled = false;
        this.p.x = clamp(this.p.x, 10, this.W - 10);
        this.p.y = clamp(this.p.y, 20, this.H - 12);
    }
    say(ja, en, t = 3.2) { this.message = { s: [ja, en], t }; }
    setStep(i) {
        i = clamp(i, 0, STEPS.length - 1);
        if (this.locked || i === this.step || this.mode !== 'play')
            return;
        this.step = i;
        voice(this.table);
        sfx('step', i);
        this.waves.push({ x: this.p.x, y: this.p.y, t: 0, big: false });
    }
    start(stage = 0, prologue = stage === 0) {
        Object.assign(this, { mode: 'play', score: 0, lives: 3, level: prologue ? 1 : 2 + stage, gauge: 60, step: 3, chain: 0, grazes: 0, calc: false, paused: false, message: null, burst: 0 });
        this.p = { x: this.W / 2, y: this.H - 34, safe: 2, fire: 0, lean: 0 };
        this.shots = [];
        this.items = [];
        this.bits = [];
        this.pops = [];
        this.enter(stage);
        voice(this.table);
        if (prologue) {
            this.phase = 'prologue';
            this.locked = true;
            this.calc = true;
            this.queue = [];
            this.p.safe = 99;
            for (const k of [.24, .5, .76])
                this.saucer(k, 12, 36 + (k === .5 ? -8 : 10), true);
            this.say('弾の向きを、1発ずつ三角関数で計算中…', 'Computing every bullet\'s direction with real trigonometry…', 4);
            music(-1);
        }
    }
    enter(stage) {
        Object.assign(this, { stage, stageT: 0, phase: 'waves', phaseT: 0, bullets: [], foes: [], boss: null, history: [], merge: -1, orbit: 0, locked: false, calc: false });
        this.queue = this.script(stage);
        this.say(NAMES[stage][0], NAMES[stage][1], 2.6);
        music(stage);
    }
    // ---- 敵
    add(img, x, y, hp, r, score, act, extra = {}) {
        const f = { x, y, t: 0, hp, max: hp, r, img, lit: this.lit.get(img), flash: 0, score, act, fire: rand(.2, 1), n: 0, ...extra };
        this.foes.push(f);
        return f;
    }
    shoot(x, y, a, v, ink, big = false, w = 0) { if (this.bullets.length < 620)
        this.bullets.push({ x, y, a, v, w, ink, big, t: 0, near: false, vx: 0, vy: 0 }); }
    ring(f, n, a, v, ink, big = false, w = 0) { for (let i = 0; i < n; i++)
        this.shoot(f.x, f.y, a + i * TAU / n, v, ink, big, w); sfx('hit'); }
    aim(f) { return Math.atan2(this.p.y - f.y, this.p.x - f.x); }
    /** sin波の隊列 */
    train(k, n = 7, side = 1) {
        for (let i = 0; i < n; i++)
            this.add(this.img.drone, k * this.W, -14 - i * 17, 2, 8, 100, (f, dt) => {
                f.y += 52 * dt;
                f.x = k * this.W + side * this.dir(f.t * 2.1 + f.n)[1] * Math.min(52, this.W * .16);
                f.fire -= dt;
                if (f.fire < 0 && f.y > 0 && f.y < this.H * .5) {
                    f.fire = 1.5;
                    this.shoot(f.x, f.y, this.aim(f), 78, 'red');
                }
            }, { n: 0, t: 0, fire: rand(.6, 3) });
    }
    saucer(k, n = 18, y = 46, stay = false, carry = false) {
        this.add(this.img.saucer, k * this.W, -16, carry ? 26 : 18, 12, 500, (f, dt) => {
            f.y += ((f.t < 8 || stay ? y + this.top : -50) - f.y) * Math.min(1, dt * 1.8);
            f.x = k * this.W + this.dir(f.t * .8)[1] * 14;
            f.fire -= dt;
            if (f.fire < 0 && f.t > .8) {
                f.fire = stay ? .42 : 1.05;
                f.n++;
                this.ring(f, n, f.n * .13, 62, f.n & 1 ? 'pink' : 'violet');
            }
            if (f.t > 11 && !stay)
                f.dead = true;
        }, { carry });
    }
    spin(k, arms = 4, dir = 1, carry = false) {
        this.add(this.img.spinner, k * this.W, -18, 34, 12, 900, (f, dt) => {
            f.y += ((f.t < 10 ? 62 + this.top : -60) - f.y) * Math.min(1, dt * 1.4);
            f.fire -= dt;
            if (f.fire < 0 && f.t > 1) {
                f.fire = .2;
                f.n++;
                for (let i = 0; i < arms; i++)
                    this.shoot(f.x, f.y, dir * f.n * .17 + i * TAU / arms, 66, 'green');
            }
            if (f.t > 13)
                f.dead = true;
        }, { carry });
    }
    script(s) {
        const T = (k, n, d) => () => this.train(k, n, d), S = (k, n, y, c = false) => () => this.saucer(k, n, y, false, c), P = (k, a, d, c = false) => () => this.spin(k, a, d, c);
        if (s === 0)
            return [[1.5, T(.3)], [3.5, T(.7, 7, -1)], [7, S(.5, 16, 50, true)], [11, () => this.say('Zで粗く、Xで細かく。弾の通り道が変わる', 'Z: coarser, X: finer. It moves the gaps between bullets')], [11.5, T(.2)], [12.5, T(.8, 7, -1)], [16, S(.27)], [17, S(.73)], [22, P(.5, 4)], [26, T(.25, 9)], [26.5, T(.75, 9, -1)]];
        if (s === 1)
            return [[1.5, P(.28, 3)], [2, P(.72, 3, -1)], [8, T(.5, 10)], [10, S(.5, 24, 48, true)], [15, T(.2, 8)], [15, T(.8, 8, -1)], [19, P(.5, 6)], [23, S(.2)], [24, S(.8)], [29, T(.35, 9)], [29, T(.65, 9, -1)]];
        return [[1.5, S(.25, 20)], [2.5, S(.75, 20)], [8, T(.5, 12)], [9, P(.5, 5, 1, true)], [16, T(.2, 9)], [16, T(.8, 9, -1)], [19, P(.25, 4)], [19.5, P(.75, 4, -1)], [26, S(.5, 28)]];
    }
    summon() {
        const s = this.stage;
        this.phase = 'boss';
        this.phaseT = 0;
        const mid = this.W / 2;
        if (s === 0)
            this.boss = this.add(this.img.core, mid, -60, 430, 22, 10000, (f, dt) => {
                f.y += (72 + this.top - f.y) * Math.min(1, dt * 1.5);
                f.x = mid + this.dir(f.t * .45)[1] * Math.min(70, this.W * .2);
                if (f.t < 2)
                    return;
                f.fire -= dt;
                const rage = f.hp < f.max * .5;
                if (f.fire < 0) {
                    f.fire = rage ? .62 : .8;
                    f.n++;
                    this.ring(f, rage ? 26 : 22, f.n * .09, 58, f.n & 1 ? 'cyan' : 'gold');
                    if (f.n % 4 === 0)
                        this.ring(f, 10, this.aim(f), 84, 'red', true);
                }
            }, { boss: 'wheel' });
        else if (s === 1)
            this.boss = this.add(this.img.mirror, mid, -60, 620, 24, 20000, (f, dt) => {
                f.y += (84 + this.top - f.y) * Math.min(1, dt * 1.5);
                if (f.t < 2)
                    return;
                f.fire -= dt;
                // 1/4周ぶんの角度だけ決め、残り3方向は折り返しと符号反転で作る
                const quad = (a, v, big = false) => { this.shoot(f.x, f.y, a, v, 'gold', big); this.shoot(f.x, f.y, PI - a, v, 'cyan', big); this.shoot(f.x, f.y, PI + a, v, 'violet', big); this.shoot(f.x, f.y, -a, v, 'pink', big); };
                if (f.fire < 0) {
                    f.n++;
                    f.fire = .13;
                    const k = f.n % 96;
                    const sweep = (k / 48) % 1;
                    quad(sweep * DOWN, 64);
                    if (f.hp < f.max * .55)
                        quad((1 - sweep) * DOWN, 50);
                    if (k % 24 === 0)
                        for (let i = 0; i < 5; i++)
                            quad((i + .5) / 5 * DOWN, 82, true);
                }
            }, { boss: 'mirror' });
        else
            this.boss = this.add(this.img.core, mid, 78 + this.top, 900, 24, 50000, (f, dt) => {
                const left = f.hp / f.max, d = 15 + 25 * left, om = 1.5 * Math.pow(40 / d, 1.5);
                this.orbit += om * dt;
                if (f.t < 2)
                    return;
                f.fire -= dt;
                // 近づくほど公転が速くなり、弾の間隔も詰まる
                if (f.fire < 0) {
                    f.fire = .16 - .05 * (1 - left);
                    f.n++;
                    for (const s of [0, PI]) {
                        const [x, y] = this.dir(this.orbit + s), bx = f.x + x * d, by = f.y + y * d * .6;
                        this.shoot(bx, by, this.orbit + s + .5, 60, s ? 'cyan' : 'gold');
                        if (left < .6)
                            this.shoot(bx, by, -this.orbit * .6 + s, 48, 'violet');
                    }
                    if (f.n % 26 === 0)
                        this.ring(f, 28, this.orbit, 70, 'pink', true);
                }
            }, { boss: 'binary' });
    }
    get bossName() { return this.boss && !this.boss.dead ? BOSS[this.stage] : null; }
    get bossLife() { return this.boss ? Math.max(0, this.boss.hp / this.boss.max) : 0; }
    // ---- 効果
    spark(x, y, n, color, v, size = 1) {
        if (this.bits.length > 700)
            return; // 爆発の飛び散る向きも、いまの表で決まる
        for (let i = 0; i < n; i++) {
            this.sampler.pair(Math.random() * TAU, this.o);
            const k = v * rand(.25, 1);
            this.bits.push({ x, y, vx: this.o[0] * k, vy: this.o[1] * k, t: 0, life: rand(.25, .8), color, size: rand(1, size + 1) | 0 });
        }
    }
    boom(x, y, big = false) { const n = big ? 60 : 14; this.spark(x, y, n, '#ffe94a', big ? 190 : 110, big ? 3 : 2); this.spark(x, y, n, '#ff7a2b', big ? 130 : 70, big ? 4 : 2); this.spark(x, y, n >> 1, '#fff', big ? 240 : 150, 1); this.waves.push({ x, y, t: 0, big }); this.shake = Math.max(this.shake, big ? 9 : 2.5); sfx(big ? 'big' : 'boom'); }
    gain(n, x, y) { const v = n * MULT[this.step]; this.score += v; if (n >= 100)
        this.pops.push({ x, y, t: 0, s: '+' + v, c: ['#cad7f2', '#9af0ff', '#7dffb0', '#ffe94a', '#ff79d2'][this.step] }); }
    sweep(gems) { for (const b of this.bullets) {
        if (gems && this.items.length < 160)
            this.items.push({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-50, 0), t: 0, chip: false });
        else
            this.spark(b.x, b.y, 2, art.SHOT[b.ink][0], 40);
    } this.bullets = []; }
    hurt() {
        if (this.p.safe > 0 || this.merge >= 0)
            return;
        this.lives--;
        this.chain = 0;
        this.flash = .6;
        this.shake = 8;
        this.stop = .12;
        this.boom(this.p.x, this.p.y);
        this.sweep(false);
        sfx('hurt');
        this.p.safe = 2.6;
        this.gauge = Math.max(this.gauge, 50);
        if (this.lives <= 0) {
            this.mode = 'over';
            music(-1);
            this.onEnd();
        }
    }
    down(f) {
        f.dead = true;
        this.chain++;
        this.chainT = 2.2;
        this.gain(f.score + this.chain * 10, f.x, f.y);
        this.boom(f.x, f.y, !!f.boss);
        for (let i = 0; i < (f.boss ? 40 : f.score > 400 ? 8 : 2); i++)
            this.items.push({ x: f.x, y: f.y, vx: rand(-60, 60), vy: rand(-90, 10), t: 0, chip: false });
        if (f.carry)
            this.items.push({ x: f.x, y: f.y, vx: 0, vy: -30, t: 0, chip: true });
        if (f.boss) {
            this.sweep(true);
            this.flash = .8;
            this.stop = .18;
            this.phase = 'won';
            this.phaseT = 0;
            this.boss = null;
            this.foes.forEach(g => { if (g !== f)
                g.dead = true; });
            this.say(this.stage === 0 ? '同じ表で、次の星域へ' : '1/4周の表で、全周を作った', this.stage === 0 ? 'Same table, next sector' : 'A quarter table made the whole circle');
        }
    }
    // ---- 更新
    update(real) {
        this.t += real;
        this.scroll += real * (this.mode === 'play' ? 14 * Math.max(.2, this.speed) : 7);
        if (this.mode === 'title') {
            const s = this.show;
            s.t += real;
            s.mix = Math.min(1, s.mix + real * 1.7);
            if (s.t > 3.1) {
                s.t = 0;
                s.from = tables[s.i];
                s.i = (s.i + 1) % STEPS.length;
                s.mix = 0;
            }
            return;
        }
        this.flash = Math.max(0, this.flash - real * 2);
        this.shake = Math.max(0, this.shake - real * 22);
        if (this.message && (this.message.t -= real) < 0)
            this.message = null;
        if (this.mode !== 'play') {
            this.fx(real);
            return;
        }
        if (this.stop > 0) {
            this.stop -= real;
            return;
        }
        if (this.auto)
            this.pilot();
        const was = this.calc;
        if (this.phase !== 'prologue') {
            const want = (this.hold || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space')) && this.merge < 0;
            this.calc = want && this.gauge > (was ? 0 : 8);
            if (this.calc)
                this.gauge = Math.max(0, this.gauge - real * 24);
        }
        if (was !== this.calc)
            voice(this.sampler);
        // 前のフレームで引いたsin/cosの回数が、そのまま今の速さになる
        const target = clamp(1 / Math.max(1, this.load), .16, 1);
        this.speed += (target - this.speed) * Math.min(1, real * 9);
        let dt = real * this.speed;
        if (this.phase === 'prologue') {
            this.acc += dt;
            this.wait += real;
            const need = 1 / 60;
            if (this.acc < need)
                return;
            real = this.wait;
            this.wait = 0;
            dt = Math.min(this.acc, .03);
            this.acc = 0;
        } // 処理落ちをコマ落ちとして見せる
        this.calls = 0;
        this.stageT += dt;
        this.phaseT += dt;
        this.p.safe = Math.max(0, this.p.safe - dt);
        if ((this.chainT -= dt) < 0)
            this.chain = 0;
        this.flow(dt, real);
        this.move(this.phase === 'prologue' ? real * 1.2 : real * Math.max(this.speed, .5));
        this.fire(dt);
        for (const f of this.foes) {
            f.t += dt;
            f.flash -= real;
            f.act(f, dt);
            if (f.y > this.H + 30)
                f.dead = true;
            if (!f.boss && Math.hypot(f.x - this.p.x, f.y - this.p.y) < f.r + 3)
                this.hurt();
        }
        this.fly(dt);
        this.collect(dt);
        this.fx(dt);
        this.foes = this.foes.filter(f => !f.dead);
        this.shots = this.shots.filter(s => !s.dead);
        this.bullets = this.bullets.filter(b => !b.dead);
        this.items = this.items.filter(i => !i.dead);
        this.load = cpuLoad(this.calls, this.calc);
    }
    flow(dt, real) {
        if (this.phase === 'prologue') {
            if (this.phaseT > 1.5 && !this.items.some(i => i.chip)) {
                this.say('処理落ち！　計算が追いつかない', 'Slowdown! The CPU cannot keep up', 9);
                this.items.push({ x: this.W / 2, y: -12, vx: 0, vy: 0, t: 0, chip: true });
            }
            this.items.forEach(i => { if (i.chip) {
                i.t += real;
                i.y += real * 46;
                i.x += (this.p.x - i.x) * real * .8;
            } });
            return;
        }
        if (this.phase === 'waves') {
            while (this.queue.length && this.queue[0][0] <= this.stageT)
                this.queue.shift()[1]();
            if (!this.queue.length && !this.foes.length) {
                this.phase = 'warn';
                this.phaseT = 0;
                music(-1);
                sfx('hurt');
                this.say('WARNING ─ 巨大反応', 'WARNING ─ massive signal', 2.2);
            }
        }
        else if (this.phase === 'warn' && this.phaseT > 2.4) {
            this.summon();
            music(this.stage);
        }
        else if (this.phase === 'won' && this.phaseT > 4 && this.stage < 2)
            this.enter(this.stage + 1);
        const b = this.boss;
        if (this.stage === 2 && b) {
            const left = this.merge >= 0 ? 0 : b.hp / b.max, [x] = this.dir(this.orbit * 2);
            this.history.push(x * (.25 + .75 * (1 - left)));
            if (this.history.length > 260)
                this.history.shift();
            if (this.merge >= 0) {
                this.merge += dt;
                const u = Math.min(1, this.merge / 1.5);
                this.orbit += dt * (10 + 34 * u * u);
                if (u >= 1) {
                    b.dead = true;
                    this.boss = null;
                    this.phase = 'won';
                    this.phaseT = 0;
                    this.flash = 1.3;
                    this.shake = this.calm ? 2 : 16;
                    this.gain(b.score, b.x, b.y);
                    this.sweep(true);
                    for (let i = 0; i < 5; i++)
                        this.waves.push({ x: b.x, y: b.y, t: -i * .16, big: true });
                    this.spark(b.x, b.y, 220, '#ffe9a0', 260, 3);
                    for (let i = 0; i < 70; i++)
                        this.items.push({ x: b.x, y: b.y, vx: rand(-130, 130), vy: rand(-110, 60), t: 0, chip: false });
                    this.say('重力波を検出　合体を確認', 'Gravitational wave detected. Merger confirmed', 5);
                }
            }
        }
        if (this.phase === 'won' && this.stage === 2) {
            const k = this.phaseT;
            this.history.push(Math.exp(-k * 2.2) * this.dir(k * 34)[0]);
            this.history.shift();
            if (k > 6) {
                this.mode = 'clear';
                music(-1);
                this.onEnd();
            }
        }
    }
    move(dt) {
        const k = this.keys, p = this.p;
        let x = +(k.has('ArrowRight') || k.has('KeyD')) - +(k.has('ArrowLeft') || k.has('KeyA')), y = +(k.has('ArrowDown') || k.has('KeyS')) - +(k.has('ArrowUp') || k.has('KeyW'));
        const ox = p.x;
        if (x || y) {
            const [c, s] = this.dir(Math.atan2(y, x));
            p.x += c * 138 * dt;
            p.y += s * 138 * dt;
        }
        else if (this.drag) {
            const dx = this.drag.x - p.x, dy = this.drag.y - p.y, d = Math.hypot(dx, dy), m = Math.min(1, 330 * dt / (d || 1));
            p.x += dx * m;
            p.y += dy * m;
        }
        p.x = clamp(p.x, 9, this.W - 9);
        p.y = clamp(p.y, 24, this.H - 13);
        p.lean += (clamp((p.x - ox) / (dt || 1) / 90, -1, 1) - p.lean) * .2;
    }
    fire(dt) {
        const p = this.p;
        p.fire += dt;
        if (this.merge >= 0 || this.phase === 'won')
            return;
        const put = (kind, x, a, v, dmg, side = 0) => this.shots.push({ x: p.x + x, y: p.y - 9, a, v, kind, t: 0, x0: p.x + x, side, dmg });
        if (this.burst > 0) {
            const b = Math.ceil(this.burst * 9);
            this.burst -= dt;
            if (Math.ceil(this.burst * 9) !== b) {
                for (let i = 0; i < 48; i++)
                    put('burst', 0, i / 48 * TAU + b * .065, 170, 3);
                this.shake = 2;
                sfx('boom');
            }
        }
        while (p.fire > .085) {
            p.fire -= .085;
            const n = this.volley++;
            put('bolt', -4, -DOWN, 340, 1);
            put('bolt', 4, -DOWN, 340, 1);
            if (this.level > 1 && n % 5 === 0)
                for (const s of this.level > 3 ? [-1.1, -.6, .6, 1.1] : [-.8, .8])
                    put('homing', s * 8, -DOWN + s, 190, 2);
            if (this.level > 2 && n % 2 === 0) {
                put('sine', 0, -DOWN, 210, 1, 1);
                put('sine', 0, -DOWN, 210, 1, -1);
            }
        }
    }
    volley = 0;
    fly(dt) {
        for (const s of this.shots) {
            s.t += dt;
            let target;
            if (s.kind === 'homing' && s.t < 1.6) {
                let far = 1e9;
                for (const f of this.foes) {
                    const d = Math.hypot(f.x - s.x, f.y - s.y);
                    if (d < far && f.y > -5) {
                        far = d;
                        target = f;
                    }
                }
                if (target) {
                    let d = Math.atan2(target.y - s.y, target.x - s.x) - s.a;
                    d -= TAU * Math.round(d / TAU);
                    s.a += clamp(d, -7 * dt, 7 * dt);
                }
            }
            if (s.kind === 'bolt')
                s.y -= s.v * dt; // 真上は表を引かなくてよい
            else {
                const [c, n] = this.dir(s.a);
                s.x += c * s.v * dt;
                s.y += n * s.v * dt;
                if (s.kind === 'sine')
                    s.x = s.x0 + s.side * this.dir(s.t * 13)[1] * Math.min(24, 8 + s.t * 60);
            }
            if (s.y < -12 || s.y > this.H + 12 || s.x < -12 || s.x > this.W + 12 || s.t > 4) {
                s.dead = true;
                continue;
            }
            for (const f of this.foes)
                if (!f.dead && f.y > -8 && Math.abs(s.x - f.x) < f.r + 3 && Math.abs(s.y - f.y) < f.r + 4) {
                    s.dead = true;
                    f.hp -= s.dmg;
                    if (f.flash < (f.boss ? -.22 : -.04))
                        f.flash = .04;
                    this.score += MULT[this.step];
                    this.spark(s.x, s.y, 1, s.kind === 'homing' ? '#7dffb0' : '#fff7a8', 60);
                    sfx('hit');
                    if (f.hp <= 0) {
                        if (f.boss === 'binary') {
                            if (this.merge < 0) {
                                this.merge = 0;
                                f.hp = 0;
                                this.calc = false;
                                sfx('merge');
                                music(-1);
                            }
                        }
                        else
                            this.down(f);
                    }
                    break;
                }
        }
        const p = this.p;
        for (const b of this.bullets) {
            b.t += dt;
            b.a += b.w * dt;
            const [c, s] = this.dir(b.a);
            b.vx = c * b.v;
            b.vy = s * b.v;
            if (this.merge >= 0 && this.boss) {
                b.vx += (this.boss.x - b.x) * 1.6;
                b.vy += (this.boss.y - b.y) * 1.6;
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.x < -8 || b.x > this.W + 8 || b.y < -8 || b.y > this.H + 8) {
                b.dead = true;
                continue;
            }
            const d = Math.hypot(b.x - p.x, b.y - p.y);
            if (this.phase === 'prologue') {
                if (d < 17) {
                    b.dead = true;
                    this.spark(b.x, b.y, 2, '#9af0ff', 60);
                }
            }
            else if (d < (b.big ? 4.6 : 3.6))
                this.hurt();
            else if (d < 13 && !b.near && p.safe <= 0) {
                b.near = true;
                this.grazes++;
                this.gauge = Math.min(100, this.gauge + 2.5);
                this.gain(10, b.x, b.y);
                this.spark(b.x, b.y, 2, '#fff', 50);
                sfx('graze');
            }
        }
    }
    collect(dt) {
        const p = this.p;
        for (const i of this.items) {
            const d = Math.hypot(p.x - i.x, p.y - i.y);
            if (this.phase !== 'prologue')
                i.t += dt;
            if (!(this.phase === 'prologue' && i.chip)) {
                i.vy = Math.min(62, i.vy + 120 * dt);
                if (d < (i.chip ? 60 : 46) || i.t > 1.1 && (this.phase === 'won' || !i.chip && i.t > 2)) {
                    i.vx = (p.x - i.x) / d * 260;
                    i.vy = (p.y - i.y) / d * 260;
                }
                i.x += i.vx * dt;
                i.y += i.vy * dt;
                if (i.chip)
                    i.x = clamp(i.x, 12, this.W - 12);
            }
            if (i.y > this.H + 14)
                i.dead = true;
            if (d < (i.chip ? 18 : 11)) {
                i.dead = true;
                if (i.chip)
                    this.install();
                else {
                    this.gain(30, i.x, i.y);
                    this.gauge = Math.min(100, this.gauge + 1.2);
                    sfx('gem', this.gemN++);
                }
            }
        }
    }
    gemN = 0;
    install() {
        sfx('rom');
        this.level = Math.min(5, this.level + 1);
        this.gauge = 100;
        this.flash = .9;
        this.waves.push({ x: this.p.x, y: this.p.y, t: 0, big: true });
        this.burst = this.phase === 'prologue' ? 1.5 : .5;
        if (this.phase === 'prologue') {
            this.calc = false;
            this.locked = false;
            this.phase = 'waves';
            this.stageT = -2.6;
            this.load = 0;
            this.speed = 1;
            this.p.safe = 3.5;
            this.queue = this.script(0);
            voice(this.table);
            this.sweep(true);
            music(0);
            this.say('ROM装着　sin表 32バイト', 'ROM installed: 32-byte sine table', 3.4);
        }
        else
            this.say(`武器強化 Lv${this.level}`, `Weapon Lv${this.level}`, 1.6);
    }
    fx(dt) {
        for (const b of this.bits) {
            b.t += dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vx *= 1 - 2.2 * dt;
            b.vy *= 1 - 2.2 * dt;
        }
        this.bits = this.bits.filter(b => b.t < b.life);
        for (const w of this.waves)
            w.t += dt;
        this.waves = this.waves.filter(w => w.t < (w.big ? 1.1 : .45));
        for (const q of this.pops) {
            q.t += dt;
            q.y -= 22 * dt;
        }
        this.pops = this.pops.filter(q => q.t < .8);
    }
    /** 見るだけモード。少し先の弾の位置を読み、安全な向きを選ぶ */
    pilot() {
        const p = this.p, b = this.bullets.filter(b => Math.hypot(b.x - p.x, b.y - p.y) < 75), aim = this.foes.reduce((a, f) => f.y > 0 && (!a || f.y > a.y) && f.y < this.H * .6 ? f : a, null);
        this.keys.clear();
        let best = -1e9, pick = 0;
        const D = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
        D.forEach(([x, y], n) => { let v = 0; for (const t of [.08, .2, .36, .55]) {
            const X = clamp(p.x + x * 138 * t, 9, this.W - 9), Y = clamp(p.y + y * 138 * t, 24, this.H - 13);
            for (const q of b) {
                const d = Math.hypot(q.x + q.vx * t - X, q.y + q.vy * t - Y);
                if (d < 24)
                    v -= (24 - d) ** 2 * (d < 8 ? 12 : 1) / (1 + t * 3);
            }
            for (const f of this.foes) {
                const d = Math.hypot(f.x - X, f.y - Y);
                if (d < f.r + 26)
                    v -= 2500;
            }
            if (t > .3)
                v -= Math.abs((aim ? aim.x : this.W / 2) - X) * .9 + Math.abs(this.H * .8 - Y) * 1.2;
        } if (v > best) {
            best = v;
            pick = n;
        } });
        const [x, y] = D[pick];
        if (x > 0)
            this.keys.add('ArrowRight');
        if (x < 0)
            this.keys.add('ArrowLeft');
        if (y > 0)
            this.keys.add('ArrowDown');
        if (y < 0)
            this.keys.add('ArrowUp');
        if (best < -2600 && this.gauge > 20 || this.calc && best < -1400)
            this.keys.add('ShiftLeft');
    }
    // ---- 描画
    draw() {
        const c = this.c, { W, H } = this, st = this.mode === 'title' ? 0 : this.stage;
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (this.shake > .5 && !this.calm)
            c.translate(Math.round(rand(-1, 1) * this.shake * .5), Math.round(rand(-1, 1) * this.shake * .5));
        const sky = this.skies[st], off = Math.floor(this.scroll * .6) % 320;
        for (let y = off - 320; y < H + 8; y += 320)
            for (let x = -8; x < W + 8; x += 320)
                c.drawImage(sky, x, y);
        for (const s of this.stars) {
            const y = (s.y * H + this.scroll * (.8 + s.z * 5)) % H;
            c.fillStyle = s.z > .85 ? '#fff' : s.z > .5 ? '#8fb0ee' : '#4a5aa0';
            c.fillRect(Math.floor(s.x * W), Math.floor(y), 1, s.z > .85 ? 2 : 1);
        }
        const w = this.worlds[st], wy = this.mode === 'title' ? H * .62 : ((this.scroll * 1.1 + H * .2) % (H * 2.4)) - 110;
        c.drawImage(w, Math.round(W * [.8, .04, .74][st] - (st === 1 ? 20 : 0)), Math.round(wy));
        if (this.mode === 'title') {
            const s = this.show;
            drawMandala(c, { cx: W >> 1, cy: Math.round(H * .46), radius: Math.max(W * .55, H * .78), t: this.t, pattern: ['ring', 'flower', 'rose', 'flower', 'spiral'][s.i], count: 780, from: s.from, to: tables[s.i], mix: s.mix * s.mix * (3 - 2 * s.mix), inner: .06, glow: true });
            return;
        }
        if (st === 2)
            this.fabric();
        for (const v of this.waves)
            if (v.t > 0)
                this.hoop(v.x, v.y, v.t * (v.big ? 330 : 120), v.big ? 1 - v.t / 1.1 : .8 - v.t / .6, v.big);
        for (const i of this.items) {
            const s = i.chip ? art.chip : art.gem;
            if (i.chip)
                this.glow('gold', i.x, i.y, true);
            const sq = i.chip ? 1 : Math.abs(Math.cos(i.t * 5 + i.x));
            const sw = Math.max(2, Math.round(s.width * sq));
            c.drawImage(s, Math.round(i.x - sw / 2), Math.round(i.y - s.height / 2), sw, s.height);
        }
        for (const f of this.foes)
            this.foe(f);
        if (this.phase === 'won' && this.stage === 2) {
            const k = this.phaseT, f = this.bigHole[Math.floor(this.t * 14) % 12];
            const wob = Math.round(Math.exp(-k * 2) * 12 * Math.cos(k * 30));
            c.drawImage(f, Math.round(W / 2 - f.width / 2 - wob), Math.round(78 + this.top - f.height / 2 + wob / 2), f.width + wob * 2, f.height - wob);
        }
        for (const s of this.shots)
            this.shot(s);
        if (this.mode === 'play')
            this.player();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = .7;
        for (const b of this.bullets) {
            const h = art.halos[b.ink];
            c.drawImage(h, Math.round(b.x) - 10, Math.round(b.y) - 10);
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        for (const b of this.bullets) {
            const s = b.big ? art.pellets[b.ink] : art.dots[b.ink], k = b.big ? 9 : s.width + 1;
            if (b.big)
                c.drawImage(s, Math.round(b.x - k / 2), Math.round(b.y - k / 2), k, k);
            else
                c.drawImage(art.pellets[b.ink], Math.round(b.x) - 3, Math.round(b.y) - 3);
        }
        for (const b of this.bits) {
            c.fillStyle = b.t > b.life * .7 ? '#7a2a4a' : b.color;
            c.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
        }
        for (const q of this.pops)
            art.tiny(c, q.s, q.x, q.y, q.c);
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (this.calc) {
            c.fillStyle = this.phase === 'prologue' ? 'rgba(180,20,60,.13)' : 'rgba(40,120,255,.13)';
            c.fillRect(0, 0, W, H);
            c.fillStyle = 'rgba(0,0,0,.16)';
            for (let y = 0; y < H; y += 2)
                c.fillRect(0, y, W, 1);
        }
        if (this.phase === 'warn') {
            c.fillStyle = `rgba(244,40,70,${.16 + .12 * Math.sin(this.t * 9)})`;
            c.fillRect(0, 0, W, H);
        }
        if (this.flash > 0) {
            c.fillStyle = `rgba(255,252,230,${Math.min(this.calm ? .2 : .85, this.flash * .7)})`;
            c.fillRect(0, 0, W, H);
        }
    }
    glow(ink, x, y, big = false) { const c = this.c, s = (big ? art.blooms : art.halos)[ink]; c.globalCompositeOperation = 'lighter'; c.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.width / 2)); c.globalCompositeOperation = 'source-over'; }
    /** 輪も表で描く。8段階なら八角形に並ぶ */
    hoop(x, y, r, a, big) {
        const c = this.c, n = big ? 128 : 40, o = this.o;
        c.globalAlpha = clamp(a, 0, 1);
        c.fillStyle = big ? '#fff3b0' : '#9af0ff';
        for (let i = 0; i < n; i++) {
            this.sampler.pair(i / n * TAU, o);
            const s = big ? 3 : 1;
            c.fillRect(Math.round(x + o[0] * r), Math.round(y + o[1] * r), s, s);
            if (big)
                c.fillRect(Math.round(x + o[0] * r * .93), Math.round(y + o[1] * r * .93), 1, 1);
        }
        c.globalAlpha = 1;
    }
    /** 時空の格子。連星から広がるsin波で揺れる(演出なので負荷には数えない) */
    fabric() {
        const c = this.c, { W, H } = this, o = this.o, G = 18, sx = W / 2, sy = 78 + this.top, left = this.boss ? (this.merge >= 0 ? 0 : this.boss.hp / this.boss.max) : 1, won = this.phase === 'won';
        const amp = won ? 26 * Math.exp(-this.phaseT * .8) : this.boss ? 5 + 9 * (1 - left) + (this.merge > 0 ? this.merge * 7 : 0) : 2.2, ph = this.boss ? this.orbit * 2 : this.t * 3 + (won ? this.phaseT * 14 : 0);
        const at = (x, y) => { const dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy) + 1; this.sampler.pair(d * .085 - ph + (this.boss ? 2 * Math.atan2(dy, dx) : 0), o); const k = amp * o[1] * Math.min(1, d / 40) * (60 / (60 + d * .5)) - (this.boss || won ? 260 / (d + 14) : 0); return [x + dx / d * k, y + dy / d * k]; };
        c.strokeStyle = won || this.merge >= 0 ? '#b0643c' : '#5c3050';
        c.lineWidth = 1;
        c.beginPath();
        for (let x = -G; x <= W + G; x += G)
            for (let y = -8; y <= H + 8; y += 9) {
                const [u, v] = at(x, y);
                y < 0 ? c.moveTo(u, v) : c.lineTo(u, v);
            }
        for (let y = -G; y <= H + G; y += G)
            for (let x = -8; x <= W + 8; x += 9) {
                const [u, v] = at(x, y);
                x < 0 ? c.moveTo(u, v) : c.lineTo(u, v);
            }
        c.stroke();
        if (this.history.length > 1) {
            const n = this.history.length, w = Math.min(W - 30, 300), x0 = (W - w) / 2, y0 = H - 16;
            c.fillStyle = '#57f0ff';
            c.globalAlpha = .85;
            let prev = y0;
            this.history.forEach((h, i) => { const y = Math.round(y0 - h * 13), x = Math.round(x0 + i / 260 * w); c.fillRect(x, Math.min(prev, y), 1, Math.max(1, Math.abs(prev - y))); prev = y; });
            c.globalAlpha = 1;
            void n;
        }
    }
    foe(f) {
        const c = this.c, hit = f.flash > 0;
        if (f.boss === 'binary') {
            const left = this.merge >= 0 ? 0 : f.hp / f.max, d = this.merge >= 0 ? 15 * (1 - Math.min(1, this.merge / 1.5)) : 15 + 25 * left, o = this.o, fr = this.hole[Math.floor(this.t * 12) % 12];
            const pos = [0, PI].map(s => { this.sampler.pair(this.orbit + s, o); return [f.x + o[0] * d, f.y + o[1] * d * .6]; }).sort((a, b) => a[1] - b[1]);
            this.glow('gold', f.x, f.y, true);
            for (const [x, y] of pos) {
                this.glow('red', x, y, true);
            }
            for (const [x, y] of pos)
                c.drawImage(fr, Math.round(x - fr.width / 2), Math.round(y - fr.height / 2));
            return;
        }
        if (f.boss)
            this.glow(f.boss === 'wheel' ? 'red' : 'green', f.x, f.y, true);
        if (f.boss === 'wheel') { // 球の位置も表で決まる。粗い表では重なって、8個に見える
            const o = this.o;
            for (const [n, r, sp, img] of [[24, 46, .55, this.img.ball], [16, 31, -.8, this.img.ball2]])
                for (let i = 0; i < n; i++) {
                    this.sampler.pair(i / n * TAU + f.t * sp, o);
                    c.drawImage(hit ? this.lit.get(img) : img, Math.round(f.x + o[0] * r - img.width / 2), Math.round(f.y + o[1] * r - img.height / 2));
                }
            c.drawImage(hit ? f.lit : f.img, Math.round(f.x - 18), Math.round(f.y - 18));
            const a = this.aim(f), ex = Math.round(f.x + Math.cos(a) * 6), ey = Math.round(f.y + Math.sin(a) * 6);
            c.fillStyle = '#0a0d2c';
            c.fillRect(ex - 5, ey - 4, 10, 8);
            c.fillRect(ex - 4, ey - 5, 8, 10);
            c.fillStyle = '#9af0ff';
            c.fillRect(ex - 3, ey - 3, 6, 6);
            c.fillStyle = '#fff';
            c.fillRect(ex - 2, ey - 2, 2, 2);
            return;
        }
        const s = hit ? f.lit : f.img;
        c.drawImage(s, Math.round(f.x - s.width / 2), Math.round(f.y - s.height / 2));
        if (f.carry && Math.floor(this.t * 6) & 1) {
            c.strokeStyle = '#ffe94a';
            c.strokeRect(Math.round(f.x - 17) + .5, Math.round(f.y - 11) + .5, 34, 22);
        }
    }
    shot(s) {
        const c = this.c, x = Math.round(s.x), y = Math.round(s.y);
        if (s.kind === 'bolt') {
            c.fillStyle = '#ff982b';
            c.fillRect(x - 1, y - 5, 3, 10);
            c.fillStyle = '#fff7a8';
            c.fillRect(x, y - 5, 1, 8);
        }
        else if (s.kind === 'burst') {
            this.glow('gold', x, y);
            c.drawImage(art.dots.gold, x - 2, y - 2);
        }
        else {
            const ink = s.kind === 'homing' ? 'green' : 'cyan';
            this.glow(ink, x, y);
            c.drawImage(art.dots[ink], x - 2, y - 2);
            if (s.kind === 'homing') {
                this.sampler.pair(s.a, this.o);
                c.fillStyle = '#12a06c';
                for (let i = 1; i < 5; i++)
                    c.fillRect(Math.round(s.x - this.o[0] * i * 3), Math.round(s.y - this.o[1] * i * 3), 2, 2);
            }
        }
    }
    player() {
        const c = this.c, p = this.p;
        if (p.safe > 0 && this.phase !== 'prologue' && Math.floor(this.t * 16) & 1)
            return;
        const x = Math.round(p.x), y = Math.round(p.y), w = art.ship.width - Math.round(Math.abs(p.lean) * 6), f = Math.floor(this.t * 20) & 1;
        this.glow('red', x, y + 12);
        for (const s of [-3, 3]) {
            c.fillStyle = '#ff982b';
            c.fillRect(x + s - 1, y + 11, 3, 4 + f * 3);
            c.fillStyle = '#fff7a8';
            c.fillRect(x + s, y + 11, 1, 3 + f * 2);
        }
        c.drawImage(art.ship, x - (w >> 1), y - 12, w, art.ship.height);
        if (this.calc || this.phase !== 'prologue') {
            c.fillStyle = '#ff3b6b';
            c.fillRect(x - 2, y - 2, 4, 4);
            c.fillStyle = '#fff';
            c.fillRect(x - 1, y - 1, 2, 2);
        }
        if (this.phase === 'prologue')
            this.hoop(x, y, 17, .7, false);
    }
}
