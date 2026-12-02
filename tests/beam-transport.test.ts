import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DEFAULT_BEAM,LATTICE,apply,lens,moments,rigidity,trackBeam} from '../src/beam-transport.js';
import {derivationMarkup} from '../src/antares-derivations.js';
import {beamReading} from '../src/beam-reading.js';
const close=(a:number,b:number,tolerance=1e-12)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
test('relativistic proton rigidity and drift limit have dimensional values',()=>{
 close(rigidity(10),Math.sqrt(10*(10+2*938.27208816))/.299792458/1000);
 assert.deepEqual(lens(0,.25),[1,.25,0,1]);assert.deepEqual(apply(lens(0,.25),.001,.002),[.0015,.002]);
});
test('focusing and defocusing maps are symplectic and compose exactly',()=>{
 for(const k of [-25,-1,0,1,25]){
  const m=lens(k,.3);close(m[0]*m[3]-m[1]*m[2],1);
  const one=apply(m,.002,-.003),half=lens(k,.15),two=apply(half,...apply(half,.002,-.003));
  close(one[0],two[0]);close(one[1],two[1]);
 }
});
test('lossless monoenergetic transport preserves centered geometric emittance',()=>{
 const r=trackBeam({...DEFAULT_BEAM,spread:0,offset:.0005,aperture:.01});assert.equal(r.fraction,1);
 for(const plane of ['x','y'] as const)close(moments(r.initial,plane).emittance,moments(r.survivors,plane).emittance,1e-18);
});
test('zero gradient recovers a 1.3 m drift for every particle',()=>{
 const r=trackBeam({...DEFAULT_BEAM,gradient:0,aperture:.01});close(LATTICE.reduce((s,e)=>s+e.length,0),1.3);
 for(const [i,p] of r.particles.entries()){close(p.x,r.initial[i].x+1.3*r.initial[i].xp);close(p.y,r.initial[i].y+1.3*r.initial[i].yp);}
});
test('input seeds reproduce raw states; losses never re-enter or create transmission',()=>{
 const p={...DEFAULT_BEAM,aperture:.0002};const a=trackBeam(p),b=trackBeam(p);assert.deepEqual(a,b);
 assert.equal(a.survivors.length+a.losses.length,p.count);assert.ok(a.fraction<1);
 assert.ok(a.samples.every((q,i)=>i===0||q.survivors<=a.samples[i-1].survivors));
 const large=trackBeam({...p,count:p.count*2});assert.deepEqual(a.initial,large.initial.slice(0,p.count));
});
test('second-order split map converges to exact linear optics',()=>{
 const p={...DEFAULT_BEAM,spread:0,aperture:.01,count:32},exact=trackBeam(p);
 const error=(steps:number)=>Math.max(...trackBeam({...p,steps},'split').particles.map((q,i)=>Math.abs(q.x-exact.particles[i].x)));
 assert.ok(error(16)>error(32)*3.8);assert.ok(error(16)<error(32)*4.2);
});
test('dimensional input boundaries reject invalid ensembles and sampling',()=>{
 for(const change of [{spread:NaN},{energy:0},{count:2},{count:40.5},{seed:0},{steps:129},{aperture:-1}])assert.throws(()=>trackBeam({...DEFAULT_BEAM,...change}),RangeError);
});
test('an insufficient survivor sample cannot report a zero physical emittance',()=>{
 assert.ok(Number.isNaN(moments([],'x').emittance));
 assert.ok(Number.isNaN(moments([{x:0,xp:0,y:0,yp:0,delta:0}],'x').emittance));
});
test('all graduate beam equations open complete MathML derivations',()=>{
 assert.match(beamReading(),/physical validation/);
 for(const id of ['beam-rigidity','beam-map','beam-emittance','beam-envelope'])assert.match(derivationMarkup(id),/<math/);
});
test('browser transport recovers independently recorded Xtrack probe coordinates',()=>{
 const record=JSON.parse(readFileSync('web-assets/beam-reference.json','utf8'));
 assert.equal(record.scriptSHA256,createHash('sha256').update(readFileSync('scripts/antares/beam-reference.py')).digest('hex'));
 assert.equal(record.status,'numerically verified');assert.ok(record.maxPositionError<1e-9);
 for(const probe of record.probes){let x=probe.initial[0],xp=probe.initial[1],y=probe.initial[2],yp=probe.initial[3];
  for(const e of LATTICE){[x,xp]=apply(lens(e.sign*8/rigidity(10),e.length),x,xp);[y,yp]=apply(lens(-e.sign*8/rigidity(10),e.length),y,yp);}
  for(const [i,value] of [x,xp,y,yp].entries())close(value,probe.final[i],1e-9);
 }
});
