import test from 'node:test';
import assert from 'node:assert';
import {simulate,detect,report} from '../src/lib/sim.js';
test('deterministic',()=>{assert.deepEqual(simulate({seed:7}).emissions,simulate({seed:7}).emissions);});
test('emissions sum to one',()=>{const s=simulate({}).emissions.reduce((a,b)=>a+b,0);assert.ok(Math.abs(s-1)<1e-9);});
test('collusion skew detected',()=>{const d=detect(simulate({attack:{type:'collusion'}}));assert.ok(d.findings.some(f=>f.type==='collusion-affinity'));});
test('weight copy detected',()=>{const d=detect(simulate({attack:{type:'weightcopy'}}));assert.ok(d.findings.some(f=>f.type==='weight-copy'));});
test('sybil clones detected',()=>{const d=detect(simulate({attack:{type:'sybil'}}));assert.ok(d.findings.some(f=>f.type==='sybil-clone'));});
test('report covers attacks',()=>{assert.equal(report().attacks.length,3);});
