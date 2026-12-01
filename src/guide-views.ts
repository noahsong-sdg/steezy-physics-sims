export type Frame={time:number;ion:number;gas:number;ionPhase:number;gasPhase:number;cdf:number[][]};
export type ViewData={frames:Frame[];reference:Frame;turnoverHz:number};
import {radialCDF,FUEL_PAIRS} from './fuel-centrifuge.js';
const reading='The shaded rings show total gas density, not isotope percentage. Dashed rings show ideal equilibrium at the selected rotation speed. The reference uses a uniform 500 K temperature and does not calculate settling time.';
const text=(x:number,y:number,value:string)=>`<text x="${x}" y="${y}" text-anchor="middle">${value}</text>`;


export function viewsDiagram(data:ViewData){
 return `<figure class="view-example" data-view-example data-mode="transport" data-motion="paused" data-view-values='${JSON.stringify(data)}'>
 <div class="drive-heading"><span>Compare the calculated run with ideal equilibrium.</span><button type="button" data-view-play disabled>Play example</button></div>
 <label><input type="checkbox" data-view-reference checked disabled>Show equilibrium reference</label>
 <p class="view-question" data-view-question>How far is the live distribution from ideal equilibrium?</p>
 <div class="view-panels"><svg viewBox="0 0 320 300" role="img" aria-labelledby="view-gas-title view-gas-description">
 <title id="view-gas-title">End view of the example gas</title><desc id="view-gas-description">Filled dots show neutral gas. Open rings show ions. Shading shows total neutral density. Straight arrows show radial displacement, not force. The wall stays still.</desc>
 <defs><marker id="view-displacement" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#edbe90"/></marker></defs>
 ${text(160,20,'End view · stationary wall')}<g data-view-density></g><circle cx="160" cy="140" r="105" class="view-wall"/>
 <g data-view-gas></g><g data-view-ions></g><g data-view-arrows></g><g data-view-equilibrium></g><circle cx="160" cy="140" r="2" class="view-axis"/>${text(160,160,'axis')}
 <text x="160" y="276" text-anchor="middle" data-view-gas-label>Shading = neutral density</text></svg>
 <div><svg viewBox="0 0 320 260" role="img" aria-labelledby="view-plot-title view-plot-description">
 <title id="view-plot-title">The selected view and its calculated quantities</title><desc id="view-plot-description">The live run shows speed against time. Dashed rings compare its distribution with ideal equilibrium.</desc>
 <g data-view-grid></g><path d="M48 45V210H300" class="diagram-axis"/>
 <path data-view-line="0" class="view-ion-line"/><path data-view-line="1" class="view-neutral-line"/>
 <path data-view-cursor class="view-cursor"/><text x="175" y="20" text-anchor="middle" data-view-plot-label></text>
 <text x="175" y="251" text-anchor="middle" data-view-x-label></text></svg>
 <p class="view-key" data-view-plot-key></p><p class="view-values" data-view-speeds></p></div></div>
 <label class="view-time">Example time <output data-view-time>0.00 s</output><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Gas view example time (s)" disabled></label>
 <p class="view-key"><span class="view-light-key">● ⁶Li · light</span> <span class="view-heavy-key">● ⁷Li · heavy</span> <span>○ Ions · extra markers for visibility</span></p>
 <p class="diagram-reading" data-view-reading aria-live="polite">${reading}</p>
 <figcaption>Fixed example, not your run: 0.06 A current, constant 500 K temperature, 12 cm radius and 1 s duration.
 The existing solver calculates rotation and radial transport. One calculated second plays in 12 screen seconds, with a separate reduced scale for rotation.
 Markers show weighted populations, not atom paths. The equilibrium reference keeps the selected time and does not replace the calculated distribution.</figcaption></figure>`;
}

/** Interpolate CDFs and accumulated angles together, as in the live display. */
export function viewExampleFrame(data:ViewData,time:number):Frame{
 const hi=data.frames.findIndex(f=>f.time>=time);
 if(hi<=0)return data.frames[hi===0?0:data.frames.length-1];
 const a=data.frames[hi-1],b=data.frames[hi],f=(time-a.time)/(b.time-a.time),mix=(x:number,y:number)=>x+(y-x)*f;
 return {time,ion:mix(a.ion,b.ion),gas:mix(a.gas,b.gas),ionPhase:mix(a.ionPhase,b.ionPhase),gasPhase:mix(a.gasPhase,b.gasPhase),cdf:a.cdf.map((row,j)=>row.map((v,i)=>mix(v,b.cdf[j][i])))};
}
const neutralDensity=(cdf:number[][])=>cdf[0].slice(1).map((v,i)=>(.0759*(v-cdf[0][i])+.9241*(cdf[1][i+1]-cdf[1][i]))*(cdf[0].length-1));
function quantile(cdf:number[],p:number){
 const i=cdf.findIndex(value=>value>=p),a=cdf[i-1],b=cdf[i];
 return Math.sqrt((i-1+(p-a)/(b-a))/(cdf.length-1));
}

export function setupViewsDiagram(figure:HTMLElement){
 const win=figure.ownerDocument.defaultView!,data=JSON.parse(figure.dataset.viewValues!) as ViewData;
 const input=figure.querySelector<HTMLInputElement>('input[type=range]')!,reference=figure.querySelector<HTMLInputElement>('[data-view-reference]')!,play=figure.querySelector<HTMLButtonElement>('[data-view-play]')!;
 let time=0,frame:number|null=null,last:number|undefined;
 const densityMax=Math.ceil(Math.max(...[...data.frames,data.reference].flatMap(f=>neutralDensity(f.cdf))));
 const scale=1.8/(Math.max(...data.frames.map(f=>f.ion),data.reference.ion)/.12);
 const put=(selector:string,value:string)=>{figure.querySelector(selector)!.textContent=value;};
 function paint(){
  const s=viewExampleFrame(data,time);
  const phase=[s.gasPhase*scale,s.ionPhase*scale];
  figure.dataset.mode='transport';
  put('[data-view-time]',`${time.toFixed(2)} s`);
  input.value=String(time);input.disabled=false;
  put('[data-view-speeds]',`Selected time: ions ${s.ion.toFixed(0)} / gas ${s.gas.toFixed(0)} m/s`);
  const density=neutralDensity(s.cdf);
  const rings=figure.querySelector<SVGGElement>('[data-view-density]')!;rings.style.display='';
  rings.innerHTML=density.map((d,i)=>{const n=density.length,r0=105*Math.sqrt(i/n),r1=105*Math.sqrt((i+1)/n);return `<circle cx="160" cy="140" r="${(r0+r1)/2}" fill="none" stroke="#90a393" stroke-width="${r1-r0+.1}" opacity="${.7*d/densityMax}"/>`;}).join('');
  for(const [kind,count]of [['gas',80],['ions',20]] as const){
   figure.querySelector(`[data-view-${kind}]`)!.innerHTML=Array.from({length:count},(_,i)=>{
    const light=i<Math.round(count*.0759),species=light?0:1,within=light?i:i-Math.round(count*.0759),amount=light?Math.round(count*.0759):count-Math.round(count*.0759);
    const q=(within+.5)/amount,r=105*(kind==='gas'?quantile(s.cdf[species],q):Math.sqrt(q)),angle=i*2.399963229728653+phase[kind==='gas'?0:1];
    return `<circle cx="${160+r*Math.cos(angle)}" cy="${140-r*Math.sin(angle)}" r="${kind==='gas'?2.6:3.5}" class="view-${light?'light':'heavy'}${kind==='ions'?' view-ion':''}"/>`;
   }).join('');
  }
  figure.querySelector('[data-view-arrows]')!.innerHTML=[.2,.5,.8].flatMap(q=>[0,1,2,3].map(j=>{
   const mixture=s.cdf[0].map((v,i)=>.0759*v+.9241*s.cdf[1][i]);
   const a=j*Math.PI/2+.4,r0=105*Math.sqrt(q),r1=105*quantile(mixture,q);
   return Math.abs(r1-r0)<1?'':`<path d="M${160+r0*Math.cos(a)} ${140-r0*Math.sin(a)}L${160+r1*Math.cos(a)} ${140-r1*Math.sin(a)}" class="view-displacement" marker-end="url(#view-displacement)"/>`;
  })).join('');
  figure.querySelector('[data-view-equilibrium]')!.innerHTML=reference.checked?FUEL_PAIRS.lithium.masses.flatMap((mass,species)=>{
   const beta=mass*1.66053906892e-27*s.gas**2/(2*1.380649e-23*500);
   return Array.from({length:6},(_,i)=>{
    const p=(i+1)/7;let lo=0,hi=1;
    for(let j=0;j<40;j++){const mid=(lo+hi)/2;if(radialCDF(beta,mid)<p)lo=mid;else hi=mid;}
    return `<circle cx="160" cy="140" r="${105*Math.sqrt((lo+hi)/2)}" fill="none" stroke="${species?'#e5ab70':'#94d9cd'}" stroke-dasharray="5 4"/>`;
   });
  }).join(''):'';
  put('[data-view-gas-label]',`Shading: 0 → ${densityMax}× mean density`);
  const curves=[data.frames.map(f=>f.ion),data.frames.map(f=>f.gas)];
  const max=Math.max(1,...curves.flat()),ceiling=Math.ceil(max/500)*500,y=(v:number)=>210-165*v/ceiling;
  figure.querySelector('[data-view-grid]')!.innerHTML=[0,.5,1].map(f=>`<path d="M48 ${y(f*ceiling)}H300" class="diagram-grid"/>${text(24,y(f*ceiling)+4,String(f*ceiling))}`).join('')+text(48,232,'0')+text(300,232,'1');
  curves.forEach((_,i)=>{
   const points=[...data.frames.filter(f=>f.time<time).map(f=>[f.time,i?f.gas:f.ion]),[time,i?s.gas:s.ion]];
   figure.querySelector(`[data-view-line="${i}"]`)!.setAttribute('d',points.map(([x,v],j)=>`${j?'L':'M'}${48+252*x} ${y(v)}`).join(' '));
  });
  figure.querySelector('[data-view-cursor]')!.setAttribute('d',`M${48+252*time} 45V210`);
  put('[data-view-plot-label]','Speed at the wall (m/s)');put('[data-view-x-label]','Physical time (s)');
  put('[data-view-plot-key]','━ Ions · ┄ Neutral gas');
 }
 function pause(){figure.dataset.motion='paused';play.textContent=time===1?'Replay example':'Play example';last=undefined;if(frame!==null)win.cancelAnimationFrame(frame);frame=null;}
 function tick(now:number){
  frame=null;if(last!==undefined){const dt=Math.min(.1,(now-last)/1000);time=Math.min(1,time+dt/12);}
  last=now;paint();if(time===1)pause();else frame=win.requestAnimationFrame(tick);
 }
 play.disabled=false;play.addEventListener('click',()=>{
  if(figure.dataset.motion==='running'){pause();return;}
  if(time===1)time=0;
  figure.dataset.motion='running';play.textContent='Pause example';frame=win.requestAnimationFrame(tick);
 });
 input.addEventListener('input',()=>{time=input.valueAsNumber;pause();paint();});
 reference.disabled=false;reference.addEventListener('change',paint);
 win.addEventListener('pagehide',pause);paint();
}
