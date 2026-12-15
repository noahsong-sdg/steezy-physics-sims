import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_TRISO,sphericalResistance,trisoTemperatures} from '../../src/studies/antares/triso-thermal.js';
const close=(a:number,b:number,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} != ${b}`);
test('shell resistance agrees with independent numerical Fourier-law quadrature',()=>{
 const ri=.00025,ro=.000425,k=20,n=10000,dr=(ro-ri)/n;
 let integral=0;for(let i=0;i<n;i++)integral+=dr/(4*Math.PI*k*(ri+(i+.5)*dr)**2);
 close(sphericalResistance(ri,ro,k),integral);
});
test('thin spherical shell recovers plane-wall resistance at inner area',()=>{
 const r=.001,k=20,L=r*1e-6;
 close(sphericalResistance(r,r+L,k)/(L/(4*Math.PI*r*r*k)),1,2e-6);
});
test('single shell, generated kernel and film reproduce independent closed-form center temperature',()=>{
 const p={...DEFAULT_TRISO,kernelM:.001,kernelConductivity:10,heatW:2,coolantK:300,filmWm2K:1000,layers:[{name:'shell',outerM:.002,conductivity:20,contactM2KW:0}]},r=trisoTemperatures(p);
 const expected=300+2/(8*Math.PI*10*.001)+2/(4*Math.PI*20)*(1/.001-1/.002)+2/(4*Math.PI*.002**2*1000);
 close(r.centerK,expected);close(r.balanceK,0);
 close(r.heatDensityWm3*(4*Math.PI*.001**3/3),2);
});
test('each shell carries the prescribed heat; contacts jump at their own inner area',()=>{
 const p={...DEFAULT_TRISO,layers:DEFAULT_TRISO.layers.map(l=>({...l,contactM2KW:l.name==='Silicon carbide'?1e-6:0}))},r=trisoTemperatures(p);
 for(const layer of r.layers){close((layer.innerK-layer.outerK)/layer.resistance,p.heatW);close(layer.upstreamK-layer.innerK,p.heatW*layer.contact);assert.ok(layer.innerK>=layer.outerK);}
 close(r.layers[2].contact,1e-6/(4*Math.PI*.00039**2));close(r.balanceK,0);
});
test('zero heat is isothermal; doubling heat doubles all temperature rises',()=>{
 const a=trisoTemperatures(DEFAULT_TRISO),b=trisoTemperatures({...DEFAULT_TRISO,heatW:.1}),zero=trisoTemperatures({...DEFAULT_TRISO,heatW:0});
 for(const key of ['centerK','kernelSurfaceK','outerK'] as const){close(zero[key],900);close(b[key]-900,2*(a[key]-900));}
});
test('changing SiC conductivity isolates its shell resistance; changing film shifts entire particle',()=>{
 const a=trisoTemperatures(DEFAULT_TRISO),p={...DEFAULT_TRISO,layers:DEFAULT_TRISO.layers.map(l=>({...l,conductivity:l.name==='Silicon carbide'?40:l.conductivity}))},b=trisoTemperatures(p);
 close(a.centerK-b.centerK,DEFAULT_TRISO.heatW*a.layers[2].resistance/2);close(a.outerK,b.outerK);
 const c=trisoTemperatures({...DEFAULT_TRISO,filmWm2K:6000});close(a.centerK-c.centerK,a.outerK-c.outerK);
});
test('nonphysical geometry, coefficients, contacts and heating are rejected',()=>{
 for(const patch of [{kernelM:0},{heatW:-1},{filmWm2K:0},{kernelConductivity:NaN},{layers:[]},{layers:[{name:'bad',outerM:.0002,conductivity:20,contactM2KW:0}]},{layers:[{name:'bad',outerM:.001,conductivity:0,contactM2KW:0}]},{layers:[{name:'bad',outerM:.001,conductivity:20,contactM2KW:-1}]}])assert.throws(()=>trisoTemperatures({...DEFAULT_TRISO,...patch}),RangeError);
});
