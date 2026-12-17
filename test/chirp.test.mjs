import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK,HOP,massOf,match,observe,template } from '../docs/js/chirp.js';
const best=data=>{let top=[0,0,0];for(let i=0;i<BANK;i++)match(data,template(massOf(i))).forEach((v,k)=>{if(v>top[0])top=[v,i,k];});return top;};
test('matching the whole bank recovers hidden mass and arrival time',()=>{
  for(const seed of [7,8*7919,9*7919,10*7919]){
    const o=observe(seed),[snr,i,k]=best(o.data);
    assert(snr>9,`snr ${snr}`);assert(Math.abs(massOf(i)/o.mc-1)<.06,`${massOf(i)} vs ${o.mc}`);assert(Math.abs(k*HOP-o.lag)<30);
  }
});
test('pure noise stays below the detection line',()=>{
  for(const seed of [1,2,3])assert(best(observe(seed,0).data)[0]<9);
});
