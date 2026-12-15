/** Independent-particle, paraxial transport. SI units except kinetic energy in MeV. */
export const BEAM_MODEL='linear-hard-edge-v1';
export const PROTON_MEV=938.27208816;
export type BeamInput={energy:number;gradient:number;spread:number;offset:number;aperture:number;beta:number;alpha:number;count:number;seed:number;steps:number};
export const DEFAULT_BEAM:BeamInput={energy:10,gradient:8,spread:.01,offset:0,aperture:.003,beta:.35,alpha:0,count:512,seed:7,steps:16};
export const LATTICE=[{name:'Entrance drift',length:.25,sign:0},{name:'QF',length:.15,sign:1},{name:'Central drift',length:.5,sign:0},{name:'QD',length:.15,sign:-1},{name:'Exit drift',length:.25,sign:0}] as const;
export type Particle={x:number;xp:number;y:number;yp:number;delta:number};
export type Matrix=readonly [number,number,number,number];
export function rigidity(energy:number){return Math.sqrt(energy*(energy+2*PROTON_MEV))/.299792458/1000;}
export function lens(k:number,length:number):Matrix{
 if(k===0)return [1,length,0,1];
 const w=Math.sqrt(Math.abs(k)),u=w*length,c=k>0?Math.cos(u):Math.cosh(u),s=(k>0?Math.sin(u):Math.sinh(u))/w;
 return [c,s,-k*s,c];
}
export function apply(m:Matrix,x:number,p:number):[number,number]{return [m[0]*x+m[1]*p,m[2]*x+m[3]*p];}
/** 95% Wilson score interval for independent draws from the declared population. */
export function transmissionInterval(passed:number,count:number){
 if(!Number.isInteger(count)||count<1||!Number.isInteger(passed)||passed<0||passed>count)throw new RangeError('Invalid survivor count.');
 const z=1.959963984540054,f=passed/count,d=1+z*z/count,c=(f+z*z/(2*count))/d,h=z*Math.sqrt(f*(1-f)/count+z*z/(4*count*count))/d;
 return {low:passed===0?0:c-h,high:passed===count?1:c+h,level:.95,method:'Wilson score'};
}
/** Common random numbers couple A/B particles; no independence is assumed between settings. */
export function pairedTransmission(a:readonly boolean[],b:readonly boolean[]){
 const count=Math.min(a.length,b.length);if(!count)throw new RangeError('A paired comparison needs particles.');
 let gained=0,lost=0;for(let i=0;i<count;i++){if(b[i]&&!a[i])gained++;if(a[i]&&!b[i])lost++;}
 return {count,gained,lost,difference:(gained-lost)/count};
}
function advance(q:Particle,k:number,offset:number,length:number):Particle{
 const [x,xp]=apply(lens(k,length),q.x-offset,q.xp),[y,yp]=apply(lens(-k,length),q.y,q.yp);
 return {x:x+offset,xp,y,yp,delta:q.delta};
}
export const APERTURE_TOLERANCE=1e-8;
/** Exact maps, conservative continuous-aperture enclosure; unresolved 10 nm bands count as lost. */
export function apertureCrossing(q:Particle,k:number,offset:number,length:number,aperture:number):{distance:number;particle:Particle}|null{
 return crossingBeforeEndpoint(q,k,offset,length,aperture,advance(q,k,offset,length));
}
function crossingBeforeEndpoint(q:Particle,k:number,offset:number,length:number,aperture:number,end:Particle):{distance:number;particle:Particle}|null{
 const r0=Math.hypot(q.x,q.y),r1=Math.hypot(end.x,end.y);
 if(r0>=aperture)return {distance:0,particle:q};
 // |x''| and |y''| bounds follow from the absolute hyperbolic majorant of the map.
 const w=Math.sqrt(Math.abs(k)),u=w*length,c=Math.cosh(u),t=w?Math.sinh(u)/w:length;
 const ax=Math.abs(k)*(Math.abs(q.x-offset)*c+Math.abs(q.xp)*t),ay=Math.abs(k)*(Math.abs(q.y)*c+Math.abs(q.yp)*t);
 const error=Math.hypot(ax,ay)*length*length/8;
 if(Math.max(r0,r1)+error<aperture)return null;
 if(length<=1e-9||Math.abs(r1-aperture)+error<=APERTURE_TOLERANCE)return {distance:length,particle:end};
 const half=length/2,first=apertureCrossing(q,k,offset,half,aperture);if(first)return first;
 const second=apertureCrossing(advance(q,k,offset,half),k,offset,half,aperture);
 return second?{distance:half+second.distance,particle:second.particle}:null;
}
export function beamInput(p:BeamInput){
 const bounds:Record<keyof BeamInput,readonly [number,number]>={energy:[1,100],gradient:[0,20],spread:[0,.05],offset:[-.001,.001],aperture:[.0002,.01],beta:[.05,2],alpha:[-3,3],count:[32,2048],seed:[1,4294967295],steps:[2,64]};
 for(const key of Object.keys(bounds) as (keyof BeamInput)[]){const [lo,hi]=bounds[key];if(!Number.isFinite(p[key])||p[key]<lo||p[key]>hi)throw new RangeError(`Invalid beam input: ${key}`);}
 for(const key of ['count','seed','steps'] as const)if(!Number.isInteger(p[key]))throw new RangeError(`${key} must be an integer.`);
 return p;
}
export function initialBeam(count:number,seed:number,beta=.35,alpha=0):Particle[]{
 let state=seed>>>0;
 const uniform=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return ((state>>>0)+.5)/4294967296;};
 const normal=()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
 return Array.from({length:count},()=>{const x=normal()*Math.sqrt(1e-6*beta),xp=-alpha*x/beta+normal()*Math.sqrt(1e-6/beta),y=normal()*Math.sqrt(1e-6*beta),yp=-alpha*y/beta+normal()*Math.sqrt(1e-6/beta);return {x,xp,y,yp,delta:normal()};});
}
export function moments(particles:Particle[],plane:'x'|'y'){
 const n=particles.length;if(n<2)return {mean:NaN,sigma:NaN,emittance:NaN,beta:NaN,alpha:NaN};
 const slope=plane==='x'?'xp':'yp',mean=particles.reduce((s,p)=>s+p[plane],0)/n,mp=particles.reduce((s,p)=>s+p[slope],0)/n;
 let a=0,b=0,c=0;for(const p of particles){const x=p[plane]-mean,v=p[slope]-mp;a+=x*x/n;b+=x*v/n;c+=v*v/n;}
 const emittance=Math.sqrt(Math.max(0,a*c-b*b));return {mean,sigma:Math.sqrt(a),emittance,beta:emittance?a/emittance:0,alpha:emittance?-b/emittance:0};
}
export function trackBeam(parameters:BeamInput,method:'exact'|'split'='exact'){
 const p=beamInput(parameters),initial=initialBeam(p.count,p.seed,p.beta,p.alpha).map(q=>({...q,delta:q.delta*p.spread})),beam=initial.map(q=>({...q}));
 const alive=beam.map(q=>Math.hypot(q.x,q.y)<p.aperture),losses:{s:number;x:number;y:number}[]=[];
 beam.forEach((q,i)=>{if(!alive[i])losses.push({s:0,x:q.x,y:q.y});});
 const paths=beam.slice(0,24).map(q=>[{s:0,x:q.x,y:q.y}]);
 const sample=(s:number)=>{const active=beam.filter((_,i)=>alive[i]);return {s,x:moments(active,'x'),y:moments(active,'y'),survivors:active.length};};
 const samples=[sample(0)];let s=0;
 for(const element of LATTICE)for(let j=0;j<p.steps;j++){
  const h=element.length/p.steps;
  beam.forEach((q,i)=>{
   if(!alive[i])return;
   const k=element.sign*p.gradient/rigidity(p.energy)/(1+q.delta),dx=element.sign?p.offset:0;
   const end=method==='exact'?advance(q,k,dx,h):null;
   const crossing=end?crossingBeforeEndpoint(q,k,dx,h,p.aperture,end):null;
   if(crossing){Object.assign(q,crossing.particle);alive[i]=false;losses.push({s:s+crossing.distance,x:q.x,y:q.y});if(i<paths.length)paths[i].push({s:s+crossing.distance,x:q.x,y:q.y});return;}
   if(end)Object.assign(q,end);
   else for(const [axis,slope,sign,center] of [['x','xp',1,dx],['y','yp',-1,0]] as const){
    let x=q[axis]-center,v=q[slope];
    v-=sign*k*x*h/2;x+=v*h;v-=sign*k*x*h/2;
    q[axis]=x+center;q[slope]=v;
   }
   if(i<paths.length)paths[i].push({s:s+h,x:q.x,y:q.y});
   if(Math.hypot(q.x,q.y)>=p.aperture){alive[i]=false;losses.push({s:s+h,x:q.x,y:q.y});}
  });s+=h;samples.push(sample(s));
 }
 const survivors=beam.filter((_,i)=>alive[i]),fraction=survivors.length/p.count;
 const margin=samples.some(q=>q.survivors<2)?NaN:Math.min(...samples.map(q=>p.aperture-Math.max(Math.abs(q.x.mean)+3*q.x.sigma,Math.abs(q.y.mean)+3*q.y.sigma)));
 return {parameters:{...p},initial,particles:beam,alive,survivors,samples,paths,losses,fraction,margin,interval:transmissionInterval(survivors.length,p.count),apertureTolerance:APERTURE_TOLERANCE,standardError:Math.sqrt(fraction*(1-fraction)/p.count),rigidity:rigidity(p.energy)};
}
export type BeamResult=ReturnType<typeof trackBeam>;
