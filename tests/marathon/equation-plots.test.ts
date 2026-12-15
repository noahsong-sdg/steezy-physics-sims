import test from 'node:test';
import assert from 'node:assert/strict';
import {equationPlots,equationGroups,sampleEquation,type EquationPlotId,type EquationPlot} from '../../src/studies/marathon/course/equation-plots.js';
import {understandingPage} from '../../src/studies/marathon/course/readers/understanding-page.mjs';
import {equationDerivations} from '../../src/studies/marathon/course/equation-derivations.js';
import {withEquationDerivations} from '../../src/studies/marathon/course/readers/equation-links.mjs';

const near=(a:number,b:number,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const defaults=(id:EquationPlotId)=>Object.fromEntries(equationPlots[id].inputs.map(c=>[c.key,c.value]));
const at=(id:EquationPlotId,x:number,parameters:Record<string,number>={})=>equationPlots[id].values(x,{...defaults(id),...parameters});

test('every plot stays finite throughout its exposed input domain',()=>{
 for(const ids of Object.values(equationGroups))for(const id of ids)assert.ok(Object.hasOwn(equationPlots,id));
 for(const [id,plot]of Object.entries(equationPlots) as [EquationPlotId,EquationPlot][]){
  let parameters=[defaults(id)];
  for(const c of plot.inputs)parameters=parameters.flatMap(p=>[c.min,c.value,c.max].map(value=>({...p,[c.key]:value})));
  for(const p of parameters)for(const sample of sampleEquation(id,p,12)){
   assert.equal(sample.y.length,plot.labels.length,id);
   for(const y of sample.y)assert.ok(y===null||Number.isFinite(y),`${id}: ${JSON.stringify(p)}`);
  }
 }
});

test('neutral radial references obey force balance, temperature scaling and cylindrical inventory',()=>{
 const k=1.380649e-23,m=6.0151228874*1.66053906892e-27;
 assert.deepEqual(at('density',12,{omega:0}),[1,1]);
 near(Math.log(at('density',12,{temperature:1000})[0]!),Math.log(at('density',12,{temperature:500})[0]!)/2);
 near(Math.log(at('density',6)[0]!),Math.log(at('density',12)[0]!)/4);
 const dr=.0001;
 const derivative=(at('gas-pressure',6+dr)[0]!-at('gas-pressure',6-dr)[0]!)/(2*dr/100);
 near(derivative,at('pressure',6)[0]!,1e-7);
 near(at('density-gradient',6)[0]!*k*500,at('pressure',6)[0]!);
 near(at('mass-density',6)[0]!/m,at('gas-pressure',6)[0]!/(k*500));
 near(at('log-gradient',6)[0]!,m*12500**2*.06/(k*500));
 near(at('separation',1000)[0]!**2,at('separation',500)[0]!);
 near(at('normalization',0)[0]!,1);
 const b=2,n=10000;
 let integral=0;for(let i=0;i<n;i++)integral+=Math.exp(b*(i+.5)/n)/n;
 near(at('normalization',b)[0]!,integral,1e-8);
 for(const r of [0,3,6,12]){
  near(at('species-cut',r,{omega:0})[0]!,100*(r/12)**2);
  near(at('composition',r,{omega:0})[0]!,7.59);assert.equal(at('composition',r).length,1,'show the light fraction without a dominant complementary curve');
 }
 assert.equal(at('collection',0)[0],null);
 near(at('collection',12)[0]!,7.59);near(at('collection',12)[1]!,100);
 assert.equal(at('collection',6,{feed:0})[1],null);
 near(at('collection',6,{feed:1})[0]!,100);
 const volume=Math.PI*.12**2*.8;
 near(at('species-density',6,{omega:0})[0]!*1e22,1e20*.0759/volume);
});

test('drive, collision and heat plots retain signs, units and conservation',()=>{
 assert.equal(at('magnetic-force',180)[0],0);assert.equal(at('force-density',180)[0],0);
 near(at('magnetic-force',0)[0]!,0);near(at('magnetic-force',90,{charge:0})[0]!,0);
 near(at('magnetic-force',90,{charge:-1})[0]!,-at('magnetic-force',90)[0]!);
 near(at('force-density',90,{currentDensity:-10})[0]!,-5);
 near(at('torque',1)[0]!,1000*.5*(.12**2-.036**2)/2);
 near(at('power',.4)[0]!,2*at('power',.2)[0]!);near(at('power',.4)[1]!,4*at('power',.2)[1]!);
 near(at('slip',-30)[0]!,at('slip',30)[0]!);near(at('slip',0)[0]!,0);
 for(const t of [0,.1,1,2]){
  const [ion,gas]=at('coupled-speeds',t),[di,dn,total]=at('coupled-rates',t);
  near(ion!+gas!,10*t);near(di!+dn!,total!);near(total!,10);
 }
 for(const drag of [0,2]){
  const dt=1e-5,t=.8;
  const a=at('coupled-speeds',t-dt,{drag}),b=at('coupled-speeds',t+dt,{drag});
  const rates=at('coupled-rates',t,{drag});
  for(let j=0;j<2;j++)near((b[j]!-a[j]!)/(2*dt),rates[j]!,1e-7);
 }
 assert.deepEqual(at('coupled-speeds',1,{coupling:0}),[10,0]);
 assert.deepEqual(at('coupled-speeds',1,{torque:0}),[0,0]);
 near(at('momentum-time',1,{drive:0,loss:2})[0]!,-2);
 const energy=at('energy',2);near(energy[0]!-energy[1]!,energy[2]!);
 near(at('diffusion',24)[0]!,4*at('diffusion',12)[0]!);
 near(at('conduction',-1000)[0]!,100);near(at('conduction',1000)[0]!,-100);
});

test('pumping and fuel references use the stated boundary conditions and consumed flow',()=>{
 const s=.02,c=.05,q=at('pump-load',s)[0]!,upstream=at('pump-pressure',s,{conductance:c})[0]!;
 near(q,.2);near(upstream,1+q/c);near(at('pump-speed',s,{conductance:c})[0]!,q/upstream);
 near(at('pump-speed',0)[0]!,0);
 near(at('inventory',1)[0]!,0);near(at('inventory',.05,{delay:0})[0]!,0);
 near(at('inventory',.05,{power:0})[0]!,0);
 const burn=1000e6/(17.6e6*1.602176634e-19);
 near(at('fuel-burn',1000)[0]!,burn/1e20);
 near(at('inventory',.05)[0]!,burn*19*100*3.016049282*1.66053906892e-27*1000);
});

 test('thermal plots preserve heat signs, equilibrium and the combined power ledger',()=>{
 near(at('solid-cell',-50)[0]!,0);
 near(at('solid-cell',0)[0]!,10);
 near(at('solid-cell',50)[0]!,20);
 for(const flow of [0,.05,.1,.2]){
  const [deposited,outlet,storage]=at('coolant-balance',flow);
  near(deposited!,outlet!+storage!);near(outlet!,flow*4180*2);
 }
 near(at('coolant-balance',1000/(4180*2))[2]!,0);
 });

test('rare-score plot agrees with explicit batch sample variance',()=>{
 assert.equal(at('batch-precision',0)[0],null);
 near(at('batch-precision',1)[0]!,100);
 for(const count of [2,10,20,39,40]){
  const scores:number[]=Array.from({length:40},(_,i)=>i<count?8:0);
  const mean=scores.reduce((sum,value)=>sum+value,0)/40;
  const variance=scores.reduce((sum,value)=>sum+(value-mean)**2,0)/(40*39);
  near(at('batch-precision',count)[0]!,100*Math.sqrt(variance)/mean);
 }
});


test('open inventory preserves available atoms and stops at depletion',()=>{
 const values=at('open-inventory',10);
 assert.deepEqual(values,[200,200,700]);
 near(values.reduce<number>((sum,n)=>sum+n!,0),100+100*10);
 assert.deepEqual(at('open-inventory',10,{feed:90}),[100,200,700]);
 assert.deepEqual(at('open-inventory',10,{feed:0}),[null,null,null]);
 assert.deepEqual(at('open-inventory',10,{initial:100,feed:0,product:10,tails:0}),[0,100,0]);
 assert.deepEqual(at('open-inventory',0,{initial:0,feed:0,product:0,tails:0}),[0,0,0]);
});

test('outlet momentum satisfies its stationary balance and drag-free limit',()=>{
 for(const tau of [.01,.5,5]){
  const [withOutlet,withoutOutlet]=at('outlet-momentum',tau);
  near(10,withOutlet!*(1+1/tau));
  near(withoutOutlet!,10);
  assert.ok(withOutlet!<withoutOutlet!);
  const [noDrag,undefinedReference]=at('outlet-momentum',tau,{drag:0});
  near(noDrag!,10*tau);assert.equal(undefinedReference,null);
 }
 near(at('outlet-momentum',.5,{torque:0})[0]!,0);
});

test('process plots preserve analytic composition, thermal, and decay limits',()=>{
 near(at('process-product',0)[0]!,0);near(at('process-product',1)[0]!,100);
 near(at('process-product',.5)[0]!,100*6/13);
 assert.deepEqual(at('target-forcing-screen',0),[293.15,293.15]);
 near(at('target-forcing-screen',1)[0]!,398.220185529089);
 near(at('target-forcing-screen',1.2)[1]!,507.35400461376406);
 near(at('activation-operating-study',0,{irradiation:1})[0]!,.5);
 near(at('activation-operating-study',1,{irradiation:1})[0]!,.25);
 near(at('activation-operating-study',3,{irradiation:0})[0]!,0);
});

test('ion replacement demand follows stationary particle balance without adding supply twice',()=>{
 const inventory=10*Math.PI*.12**2*.8/(1.380649e-23*500);
 const supply=.000121491210642584;
 const demand=inventory*(.01/.99)*5.391719*1.602176634e-19;
 near(at('ion-loss-floor',1)[0]!,demand/supply);
 near(at('ion-loss-floor',.1)[0]!,10*demand/supply);
 near(at('ion-loss-floor',.01)[0]!,100*demand/supply);
});


test('stationary charge plot distinguishes source, loss, and net growth',()=>{
 const te=.6,rate=4,n0=10/(1.380649e-23*500);
 const cs=Math.sqrt(1.602176634e-19*te/(7*1.66053906892e-27));
 const balanced=.8*n0*rate*1e-18/(2*cs);
 const values=at('stationary-charge',balanced,{electron:te,rate});
 near(values[0]!,n0*rate*1e-18);near(values[1]!,values[0]!);near(values[2]!,0);
 assert.ok(at('stationary-charge',balanced/2,{electron:te,rate})[2]!>0);
 assert.ok(at('stationary-charge',1,{electron:te,rate})[2]!<0);
});

test('equation and derivation registries agree and unknown authored equations fail the build',()=>{
 assert.deepEqual(Object.keys(equationDerivations).sort(),Object.keys(equationGroups).sort());
 assert.throws(()=>understandingPage('```math\nx=1\n```','445eb36aa4b862cf5ef021359206fdb8c2493fe8'),/known plot marker/);
 assert.throws(()=>understandingPage('<!-- equation:missing -->\n\n```math\nx=1\n```','445eb36aa4b862cf5ef021359206fdb8c2493fe8'),/known plot marker/);
 assert.throws(()=>withEquationDerivations('<button data-equation-plot="missing">x</button>'),/known derivation/);
});
