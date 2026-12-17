import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSampler,scan,TAU } from '../docs/js/lut.js';
const vec=new Float64Array(2);
test('actual table lengths, storage and zero-allocation output',()=>{
  for(const [m,e,b] of [['direct',0,0],['full',64,256],['half',32,128],['quarter',17,68],['fixed',17,34],['interp',17,68]]){
    const s=makeSampler(m,64);
    assert.equal(s.entries,e);assert.equal(s.bytes,b);
    s.pair(0,vec);assert.deepEqual([...vec],[1,0]);
  }
});
test('full, half, quarter reconstruct both components across wrap and all quadrants',()=>{
  for(const n of [8,16,32,64,128,256,512,1024]){
    for(const m of ['full','half','quarter','fixed','interp']){
      const sampler=makeSampler(m,n);
      for(let i=-n; i<=n; i++){
        const a=i*TAU/n;sampler.pair(a,vec);
        assert(Math.hypot(vec[0]-Math.cos(a),vec[1]-Math.sin(a)) < (m==='fixed' ? 0.000023 : 1e-7),`${m}: ${n}:${i}`);
      }
    }
  }
});
test('interpolation strongly reduces 16-step error; greater resolution reduces both errors',()=>{
  const nearest=scan(makeSampler('quarter',16));
  const interpolated=scan(makeSampler('interp',16));
  assert(nearest.max>.19 && nearest.max<.197);
  assert(interpolated.max<.02);
  assert(interpolated.rms<nearest.rms/5);
  assert(scan(makeSampler('quarter',256)).max<nearest.max/15);
  assert.equal(scan(makeSampler('direct',16)).max,0);
});
test('continuity across the seam with interpolation and fixed path',()=>{
  for(const m of ['full','half','quarter','fixed','interp']){
    const s=makeSampler(m,64,true);
    for(const a of [-1e-8,1e-8,TAU-1e-8,TAU+1e-8]){
      s.pair(a,vec);assert(Math.hypot(vec[0]-1,vec[1])<.00004);
    }
  }
});
test('bad resolutions and methods are rejected',()=>{
  for(const n of [3,10,16.1,2048,NaN])assert.throws(()=>makeSampler('quarter',n),RangeError);
  assert.throws(()=>makeSampler('invalid',16),RangeError);
});
test('Elite-style table: 32 unsigned bytes, peak clamped to 255, all quadrants',()=>{
  const s=makeSampler('byte',64);
  assert.equal(s.bytes,32);assert.equal(s.table[0],0);assert.equal(s.table[16],255);
  for(let i=-64;i<=128;i++){const a=i*TAU/64;s.pair(a,vec);assert(Math.hypot(vec[0]-Math.cos(a),vec[1]-Math.sin(a))<.006);}
});
