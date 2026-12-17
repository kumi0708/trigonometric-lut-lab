let ac, master, wave, hiss;
let muted = false, timer = 0, beat = 0, at = 0, song = 0, last = {};
const BASE = 48000 / 256;
export function voice(s) {
    if (!ac)
        return;
    const b = ac.createBuffer(1, 256, 48000), d = b.getChannelData(0), o = new Float64Array(2);
    for (let i = 0; i < 256; i++) {
        s.pair(i / 256 * Math.PI * 2, o);
        d[i] = o[1];
    }
    wave = b;
}
export function wake(s) {
    if (!ac) {
        try {
            ac = new AudioContext();
        }
        catch {
            return;
        }
        master = ac.createGain();
        master.gain.value = muted ? 0 : .32;
        master.connect(ac.destination);
        hiss = ac.createBuffer(1, 24000, 48000);
        const d = hiss.getChannelData(0);
        for (let i = 0; i < d.length; i++)
            d[i] = Math.random() * 2 - 1;
    }
    void ac.resume();
    voice(s);
}
export function mute(v) { muted = v; if (ac)
    master.gain.value = v ? 0 : .32; }
function tone(f, t, len, vol, slide = 1) {
    if (!ac || !wave)
        return;
    const n = ac.createBufferSource(), g = ac.createGain();
    n.buffer = wave;
    n.loop = true;
    n.playbackRate.setValueAtTime(f / BASE, t);
    if (slide !== 1)
        n.playbackRate.exponentialRampToValueAtTime(f * slide / BASE, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + len);
    n.connect(g).connect(master);
    n.start(t);
    n.stop(t + len + .02);
}
function noise(t, len, vol, cut) {
    if (!ac)
        return;
    const n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    n.buffer = hiss;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(90, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + len);
    n.connect(f).connect(g).connect(master);
    n.start(t);
    n.stop(t + len);
}
export function sfx(k, v = 0) {
    if (!ac || muted)
        return;
    const t = ac.currentTime;
    if (t - (last[k] ?? -1) < (k === 'hit' ? .07 : .035))
        return;
    last[k] = t;
    if (k === 'hit')
        tone(1300, t, .04, .05, .6);
    else if (k === 'boom') {
        noise(t, .25, .35, 2600);
        tone(240, t, .18, .22, .3);
    }
    else if (k === 'big') {
        noise(t, 1.1, .7, 3800);
        tone(130, t, .9, .5, .25);
    }
    else if (k === 'gem')
        tone(880 * 2 ** ((v % 8) / 12), t, .09, .1, 1.5);
    else if (k === 'graze')
        tone(2400, t, .03, .05);
    else if (k === 'hurt') {
        noise(t, .5, .6, 1800);
        tone(500, t, .5, .35, .12);
    }
    else if (k === 'step') {
        tone(330 * 2 ** (v / 5), t, .1, .2);
        tone(495 * 2 ** (v / 5), t + .07, .14, .2);
    }
    else if (k === 'rom')
        [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(330 * 2 ** (n / 12), t + i * .06, .3, .22));
    else {
        tone(38, t, 1.5, .8, 14);
        noise(t + 1.4, 1.8, .8, 5000);
        tone(420, t + 1.5, 1.6, .4, .25);
    }
}
// 4小節の進行。面ごとに調と速さを変える
const CHORDS = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]], LEAD = [12, 0, 15, 0, 19, 0, 15, 22, 0, 19, 0, 15, 14, 0, 10, 0];
export function music(stage) {
    clearInterval(timer);
    timer = 0;
    if (stage < 0 || !ac)
        return;
    song = stage;
    beat = 0;
    at = ac.currentTime + .08;
    timer = window.setInterval(() => {
        if (!ac)
            return;
        const d = [.125, .118, .108][song];
        if (at < ac.currentTime - .5)
            at = ac.currentTime;
        while (at < ac.currentTime + .18) {
            const root = [110, 98, 92.5][song], c = CHORDS[(beat >> 4) & 3], s = beat & 15;
            if (s % 2 === 0)
                tone(root / 2 * 2 ** ((c[0] + (s % 8 === 6 ? 12 : 0)) / 12), at, .2, .3);
            tone(root * 2 * 2 ** (c[beat & 3] / 12), at, .09, .055);
            const l = LEAD[s];
            if (l && beat & 64)
                tone(root * 2 * 2 ** ((l + c[0]) / 12), at, .24, .1);
            if (s % 8 === 0) {
                tone(150, at, .13, .5, .25);
            }
            if (s % 8 === 4)
                noise(at, .13, .2, 5200);
            else if (s % 2 === 0)
                noise(at, .03, .07, 9000);
            beat++;
            at += d;
        }
    }, 40);
}
