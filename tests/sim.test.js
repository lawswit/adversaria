import test from 'node:test';
import assert from 'node:assert';
import {simulate,detect,report} from '../src/lib/sim.js';
test('deterministic',()=>{assert.deepEqual(simulate({seed:7}).emissions,simulate({seed:7}).emissions);});
test('emissions sum to one',()=>{const s=simulate({}).emissions.reduce((a,b)=>a+b,0);assert.ok(Math.abs(s-1)<1e-9);});
test('collusion skew detected',()=>{const d=detect(simulate({attack:{type:'collusion'}}));assert.ok(d.findings.some(f=>f.type==='collusion-affinity'));});
test('weight copy detected',()=>{const d=detect(simulate({attack:{type:'weightcopy'}}));assert.ok(d.findings.some(f=>f.type==='weight-copy'));});
test('sybil clones detected',()=>{const d=detect(simulate({attack:{type:'sybil'}}));assert.ok(d.findings.some(f=>f.type==='sybil-clone'));});
test('report covers attacks',()=>{assert.equal(report().attacks.length,3);});
import {economics,defense} from '../src/lib/sim.js';
test('economics measures attack gain',()=>{const h=simulate({});const a=simulate({attack:{type:'collusion'}});assert.ok(economics(a,h).emissionGainShare>=0);});
test('defense recommends per finding',()=>{assert.ok(defense(detect(simulate({attack:{type:'sybil'}})).findings).length>=1);});
import {analyzeMetagraph} from '../src/lib/live.js';
test('live analyzer flags concentration',()=>{
 const neurons=Array.from({length:20},(_,i)=>({uid:i,is_validator:i<3,type:i<3?'validator':'miner',emission_tao:i<2?50:0.1,incentive:0.5,consensus:0.5,stake:i===0?900:10}));
 const a=analyzeMetagraph({subnet:{id:1,name:'Test'},neurons});
 assert.ok(a.findings.some(f=>f.type==='emission-concentration'));
 assert.ok(a.findings.some(f=>f.type==='validator-dominance'));
});
