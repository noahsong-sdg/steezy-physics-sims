import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DEFAULT_BEAM,LATTICE,APERTURE_TOLERANCE,apertureCrossing,transmissionInterval,pairedTransmission,apply,lens,moments,rigidity,trackBeam} from '../../src/studies/antares/beam-transport.js';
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
test('checked step endpoints recover whole-element maps with momentum spread and displaced magnets',()=>{
 const result=trackBeam({...DEFAULT_BEAM,spread:.05,offset:.0005,aperture:.01,count:32,steps:64});
 assert.equal(result.fraction,1);
 for(const [index,initial] of result.initial.entries()){
  let q={...initial};
  for(const element of LATTICE){
   const k=element.sign*DEFAULT_BEAM.gradient/rigidity(DEFAULT_BEAM.energy)/(1+q.delta),offset=element.sign?.0005:0;
   const [x,xp]=apply(lens(k,element.length),q.x-offset,q.xp),[y,yp]=apply(lens(-k,element.length),q.y,q.yp);
   q={x:x+offset,xp,y,yp,delta:q.delta};
  }
  for(const key of ['x','xp','y','yp','delta'] as const)close(result.particles[index][key],q[key]);
 }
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
test('browser transport recovers independently recorded Xtrack probe coordinates',()=>{
 const record=JSON.parse(readFileSync('web-assets/beam-reference.json','utf8'));
 assert.equal(record.scriptSHA256,createHash('sha256').update(readFileSync('scripts/antares/beam-reference.py')).digest('hex'));
 assert.equal(record.status,'numerically verified');assert.ok(record.maxPositionError<1e-9);
 for(const probe of record.probes){let x=probe.initial[0],xp=probe.initial[1],y=probe.initial[2],yp=probe.initial[3];
  for(const e of LATTICE){[x,xp]=apply(lens(e.sign*8/rigidity(10),e.length),x,xp);[y,yp]=apply(lens(-e.sign*8/rigidity(10),e.length),y,yp);}
  for(const [i,value] of [x,xp,y,yp].entries())close(value,probe.final[i],1e-9);
 }
});

test('Wilson intervals remain informative at zero and full transmission',()=>{
 const zero=transmissionInterval(0,32),full=transmissionInterval(32,32);
 assert.equal(zero.low,0);assert.equal(full.high,1);close(zero.high,.1071791982550706);close(full.low,.8928208017449294);
 const middle=transmissionInterval(4,20);close(middle.low,.080657662579798);close(middle.high,.4160174322518936);
 assert.throws(()=>transmissionInterval(33,32),RangeError);
});
test('paired differences count discordant outcomes on the shared prefix',()=>{
 assert.deepEqual(pairedTransmission([true,false,true,false],[false,true,true,true,false]),{count:4,gained:2,lost:1,difference:.25});
 assert.equal(pairedTransmission([true,false],[true,false]).difference,0);
});
test('continuous aperture detects drift crossings and exit-and-reentry between samples',()=>{
 const drift=apertureCrossing({x:0,xp:.002,y:0,yp:0,delta:0},0,0,1,.001)!;
 close(drift.distance,.5,1e-8);close(drift.particle.x,.001,1e-8);
 const w=2*Math.PI,slope=.02,radius=.001;
 const oscillating=apertureCrossing({x:0,xp:slope,y:0,yp:0,delta:0},w*w,0,1,radius)!;
 close(oscillating.distance,Math.asin(radius*w/slope)/w,1e-6);
 assert.equal(apertureCrossing({x:0,xp:.0001,y:0,yp:0,delta:0},0,0,1,.001),null);
});
test('offset magnetic centers and momentum errors obey analytic orbit boundaries',()=>{
 const offset=.0005,k=25,aperture=.001;
 assert.equal(apertureCrossing({x:offset,xp:0,y:0,yp:0,delta:0},k,offset,1,aperture),null);
 // A negative gradient gives x = offset + (x0-offset) cosh(sqrt(|k|) s).
 for(const delta of [-.1,.1]){
  const strength=k/(1+delta),w=Math.sqrt(strength),x0=.0007;
  const crossing=apertureCrossing({x:x0,xp:0,y:0,yp:0,delta},-strength,offset,1,aperture)!;
  close(crossing.distance,Math.acosh((aperture-offset)/(x0-offset))/w,1e-5);
 }
});

test('bounded aperture separates near-wall clear orbits and reports its conservative band',()=>{
 const w=2*Math.PI,a=.001;
 assert.equal(apertureCrossing({x:0,xp:(a-2*APERTURE_TOLERANCE)*w,y:0,yp:0,delta:0},w*w,0,1,a),null);
 const tangent=apertureCrossing({x:0,xp:a*w,y:0,yp:0,delta:0},w*w,0,1,a)!;
 assert.ok(tangent);assert.ok(Math.abs(Math.hypot(tangent.particle.x,tangent.particle.y)-a)<=APERTURE_TOLERANCE);
 const p={...DEFAULT_BEAM,gradient:20,spread:.05,offset:.001,aperture:.001,count:32};
 assert.deepEqual(trackBeam({...p,steps:2}).alive,trackBeam({...p,steps:64}).alive);
});

test('oblique drift uses a circular aperture rather than separate coordinate limits',()=>{
 const q={x:.0001,xp:.0007,y:.0002,yp:.0006,delta:0},a=.001;
 const A=q.xp*q.xp+q.yp*q.yp,B=2*(q.x*q.xp+q.y*q.yp),C=q.x*q.x+q.y*q.y-a*a;
 const distance=(-B+Math.sqrt(B*B-4*A*C))/(2*A);
 assert.ok(q.x+q.xp<a&&q.y+q.yp<a);assert.ok(Math.hypot(q.x+q.xp,q.y+q.yp)>a);
 const crossing=apertureCrossing(q,0,0,1,a)!;assert.ok(crossing);
 const radialSpeed=(A*distance+B/2)/a;
 close(crossing.distance,distance,APERTURE_TOLERANCE/radialSpeed);close(crossing.particle.x,q.x+q.xp*distance,APERTURE_TOLERANCE);close(crossing.particle.y,q.y+q.yp*distance,APERTURE_TOLERANCE);
 assert.ok(crossing.particle.x<a&&crossing.particle.y<a);close(Math.hypot(crossing.particle.x,crossing.particle.y),a,APERTURE_TOLERANCE);
});
test('vertical defocusing crosses the circular wall with an offset horizontal equilibrium',()=>{
 const k=25,w=Math.sqrt(k),offset=.0006,y0=.0002,a=.001;
 // x remains at its magnetic center, while y = y0 cosh(w s).
 const expected=Math.acosh(Math.sqrt(a*a-offset*offset)/y0)/w;
 const crossing=apertureCrossing({x:offset,xp:0,y:y0,yp:0,delta:0},k,offset,1,a)!;assert.ok(crossing);
 close(crossing.distance,expected,5e-6);close(crossing.particle.x,offset);close(crossing.particle.y,y0*Math.cosh(w*crossing.distance));
 close(crossing.particle.yp,y0*w*Math.sinh(w*crossing.distance));close(Math.hypot(crossing.particle.x,crossing.particle.y),a,APERTURE_TOLERANCE);
});

test('expanded Xtrack probes recover offset and momentum transport and sliced circular losses',()=>{
 const record=JSON.parse(readFileSync('web-assets/beam-reference.json','utf8')),expanded=record.expanded;
 assert.ok(expanded);let survived=0,lost=0;
 for(const probe of expanded.probes){
  let q={x:probe.initial[0],xp:probe.initial[1],y:probe.initial[2],yp:probe.initial[3],delta:probe.delta},position=0,loss:number|null=null;
  for(const element of LATTICE){
   const k=element.sign*record.gradientTm/rigidity(record.energyMeV)/(1+q.delta),offset=element.sign?expanded.offsetM:0;
   const crossing=apertureCrossing(q,k,offset,element.length,expanded.apertureM);
   if(crossing){loss=position+crossing.distance;break;}
   const [x,xp]=apply(lens(k,element.length),q.x-offset,q.xp),[y,yp]=apply(lens(-k,element.length),q.y,q.yp);
   q={x:x+offset,xp,y,yp,delta:q.delta};position+=element.length;
  }
  assert.equal(loss===null,probe.survived);
  if(loss===null){survived++;for(const [i,value] of [q.x,q.xp,q.y,q.yp].entries())close(value,probe.final[i],1e-9);}
  else{lost++;assert.ok(loss>=probe.lossBracketM[0]-1e-5&&loss<=probe.lossBracketM[1]+1e-5);}
 }
 assert.ok(survived>0&&lost>0);
});
