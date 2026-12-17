import { makeSampler, methods, TAU } from './lut.js';
self.onmessage = (event) => {
    const { n, interpolation } = event.data;
    const samplers = methods.map(m => makeSampler(m, n, interpolation));
    const inputs = new Float64Array(65536);
    let seed = 23771;
    for (let i = 0; i < inputs.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        inputs[i] = (seed / 4294967296 - .5) * TAU * 8;
    }
    const out = new Float64Array(2);
    const block = (s, passes) => {
        let sum = 0;
        const fn = s.pair;
        const start = performance.now();
        for (let p = 0; p < passes; p++)
            for (let j = 0; j < inputs.length; j++) {
                fn(inputs[j], out);
                sum += out[0] + out[1];
            }
        return { ms: performance.now() - start, sum };
    };
    const rounds = samplers.map(() => []);
    let audit = 0;
    for (const s of samplers)
        audit += block(s, 2).sum;
    for (let round = 0; round < 7; round++) {
        for (let j = 0; j < samplers.length; j++) {
            const i = (j + round) % samplers.length;
            const result = block(samplers[i], 8);
            audit += result.sum;
            rounds[i].push(result.ms);
        }
    }
    const result = samplers.map((s, i) => ({ method: s.method, ms: rounds[i].sort((a, b) => a - b)[3], bytes: s.bytes }));
    self.postMessage({ result, audit, count: inputs.length * 8 });
};
