import {renderPlots} from '../../src/studies/marathon/view/laboratory.js';
import {geometry,DEFAULT_GEOMETRY} from '../../src/studies/marathon/reference/geometries.js';
import {simulate,DEFAULT_CONFIG} from '../../src/studies/marathon/reference/physics.js';
import {arrivalCurves} from '../../src/studies/marathon/reference/ensemble.js';

const response={label:'Response',x:[0,.5,1],y:[0,.5,1],xLabel:'Input',yLabel:'Output'};
let host:HTMLElement,control:ReturnType<typeof renderPlots>,selected:number[]=[],initial:SVGSVGElement|null,disconnected=0,observed=0;
let curves:any[]=[];
export function mount(kind='response',width=300){
 document.head.innerHTML='<style>figure{margin:0}</style>';document.body.style.margin='0';document.body.innerHTML='<main aria-label="Plot fixture"></main>';
 host=document.querySelector('main')!;host.style.width=`${width}px`;selected=[];disconnected=0;observed=0;
 const NativeObserver=window.ResizeObserver;
 window.ResizeObserver=class extends NativeObserver{constructor(callback:ResizeObserverCallback){super(callback);observed++;}disconnect(){disconnected++;super.disconnect();}};
 curves=[response];
 if(kind==='history')curves=[{...response,xLabel:'Time (s)'}];
 if(kind==='purity')curves=[{label:'Purity',x:[0,.5,1],y:[null,.4,.3],xLabel:'Cut radius',yLabel:'Fraction'},{label:'Recovery',x:[0,.5,1],y:[0,.6,1],xLabel:'Cut radius',yLabel:'Fraction'}];
 if(kind==='event')curves=[{...response,x:[0,.4,.4,.6,1],y:[0,1,2,null,4]}];
 if(kind==='legends')curves=[{...response,label:'A very long descriptive scientific quantity with units and uncertainty',equalAspect:true},{...response,label:'Other species',equalAspect:true,y:[1,.5,0]}];
 if(kind==='orbit')curves=[{label:'Orbit',x:[0,1,0,-1,0],y:[1,0,-1,0,1],xLabel:'x (m)',yLabel:'y (m)',equalAspect:true}];
 if(kind==='gyro')curves=geometry('gyro',DEFAULT_GEOMETRY).curves;
 if(kind==='gaps')curves=[...geometry('gyro',{...DEFAULT_GEOMETRY,temperatureEV:0}).curves,{label:'Gapped',x:[0,1,2,3,4],y:[0,1,NaN,3,4],low:[-.1,.9,NaN,2.9,3.9],high:[.1,1.1,NaN,3.1,4.1],xLabel:'Input',yLabel:'Output'}];
 if(kind==='jump'){
  const result=simulate({...DEFAULT_CONFIG,voltage:0,particlesPerSpecies:4,distribution:'thermal',axialTemperatureEV:100,parallelEV:.01,duration:1e-6});
  const curve=arrivalCurves(result).find(c=>c.label==='A source')!;curves=[{...curve,selectedX:0}];
 }
 if(kind==='ledger'){
  const x=Array.from({length:32000},(_,i)=>-2+5*i/31999);
  curves=Array.from({length:6},(_,j)=>({label:`Ledger ${j}`,x,y:x.map((_,i)=>j-3+i/31999),xLabel:'Time (s)',yLabel:'Energy (J)'}));
 }
 if(kind==='dense'){
  const x=Array.from({length:20001},(_,i)=>i/20000),y:(number|null)[]=x.map(value=>value),low=y.map(value=>value!-.01),high=y.map(value=>value!+.01);
  y[10001]=3;y[10002]=-2;y[12000]=null;low[12000]=NaN;high[12000]=NaN;
  curves=[{label:'Dense',x:Object.freeze(x),y:Object.freeze(y),low:Object.freeze(low),high:Object.freeze(high),xLabel:'Time (s)',yLabel:'Value',eventX:[x[5555]],sampleAt:(time:number)=>time*time}];
 }
 control=renderPlots(host,curves,{...(kind==='history'?{revealUntil:0}:kind==='event'?{revealUntil:.4}:kind==='dense'?{revealUntil:1}:{}),onSelect:(value:number)=>selected.push(value)});
 initial=host.querySelector('svg');
}
export function points(path:Element){return [...(path.getAttribute('d')??'').matchAll(/[ML]([\d.e+-]+) ([\d.e+-]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);}
export function state(){
 const svg=host.querySelector('svg');
 const paths=[...host.querySelectorAll('path[stroke-width="2"][fill="none"]')].filter(path=>!(path.getAttribute('d')??'').includes('h20'));
 return {width:svg?.viewBox.baseVal.width,height:svg?.viewBox.baseVal.height,selected:[...selected],readout:host.querySelector('.plot-readout')?.textContent,
  paths:paths.map(points),finite:[...host.querySelectorAll('path')].every(p=>!/(NaN|Infinity)/.test(p.getAttribute('d')??'')),
  moves:paths.map(p=>(p.getAttribute('d')?.match(/M/g)??[]).length),bands:host.querySelectorAll('polygon').length,
  focused:document.activeElement===svg,sameChart:svg===initial,observed,disconnected,visibleUntil:svg?.dataset.visibleUntil,
  markerY:Number(svg?.querySelector('circle')?.getAttribute('cy')),curves:curves.map(c=>({x:[...c.x],y:[...c.y]}))};
}
export function cursor(value:number){control.setCursor(value);}
export function resize(width:number){host.style.width=`${width}px`;}
export function refresh(short=false,replaceOnSelect=false){
 curves=[{...response,x:short?[0,1]:[0,.25,1],y:short?[0,2]:[0,4,2]}];
 control=renderPlots(host,curves,{onSelect:value=>{selected.push(value*10);if(replaceOnSelect)refresh(true);}});
}
export function clear(){renderPlots(host,[]);}
export function gyroScales(){
 const paths=[...host.querySelectorAll('path[stroke-width="2"][fill="none"]')].filter(path=>!(path.getAttribute('d')??'').includes('h20')).map(points);
 return curves.map((curve,index)=>{const p=paths[index]!,maxX=curve.x.indexOf(Math.max(...curve.x)),minX=curve.x.indexOf(Math.min(...curve.x)),maxY=curve.y.indexOf(Math.max(...curve.y)),minY=curve.y.indexOf(Math.min(...curve.y));return {sx:(p[maxX]![0]!-p[minX]![0]!)/(curve.x[maxX]-curve.x[minX]),sy:-(p[maxY]![1]!-p[minY]![1]!)/(curve.y[maxY]-curve.y[minY]),points:p,x:curve.x,y:curve.y};});
}
