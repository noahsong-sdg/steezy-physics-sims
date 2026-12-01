import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {renderPlots} from '../src/laboratory.js';

function fixture(t:any,initialWidth=0){
 const {window}=new JSDOM('<div id="plots"></div>');
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:window.document,configurable:true});
 const observers:any[]=[];
 class Observer{
  target:any;disconnected=false;
  constructor(public callback:any){observers.push(this);}
  observe(target:any){this.target=target;}
  disconnect(){this.disconnected=true;}
  resize(width:number){this.callback([{target:this.target,contentRect:{width}}]);}
 }
 Object.defineProperty(window,'ResizeObserver',{value:Observer});
 window.HTMLElement.prototype.getBoundingClientRect=function(){return {width:initialWidth,height:0,left:0,top:0} as DOMRect;};
 const host=window.document.getElementById('plots')!;
 t.after(()=>{renderPlots(host,[]);window.close();if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');});
 return {window,host,observers};
}
const curve={label:'Response',x:[0,.5,1],y:[0,.5,1],xLabel:'Input',yLabel:'Output'};
const points=(path:Element)=>[...path.getAttribute('d')!.matchAll(/[ML]([\d.e+-]+) ([\d.e+-]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);
test('hover reads samples without committing time; deliberate pointer and keyboard scrub share a persistent cursor',t=>{
 const {host,window}=fixture(t,300),times:number[]=[],control=renderPlots(host,[curve],{onSelect:(x:number)=>times.push(x)}),svg=host.querySelector('svg')!;
 svg.getBoundingClientRect=()=>({width:300,height:310,left:0,top:0} as DOMRect);
 const readout=host.querySelector('.plot-readout'),path=svg.querySelector('path[stroke-width="2"]');
 svg.dispatchEvent(new window.MouseEvent('pointermove',{clientX:280,clientY:100}));assert.deepEqual(times,[]);assert.match(readout!.textContent!,/Response: 1, 1/);
 svg.dispatchEvent(new window.MouseEvent('pointerdown',{clientX:280,clientY:100}));assert.deepEqual(times,[1]);
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home'}));assert.deepEqual(times,[1,0]);
 control.setCursor(.5);assert.equal(host.querySelector('svg'),svg);assert.equal(svg.querySelector('path[stroke-width="2"]'),path);assert.equal(host.querySelector('.plot-readout'),readout);assert.match(svg.lastElementChild!.getAttribute('d')!,/177.5/);assert.match(readout!.textContent!,/Response: 0.5, 0.5/);assert.equal(readout!.getAttribute('aria-live'),'off');
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End'}));assert.equal(readout!.getAttribute('aria-live'),'polite');assert.match(readout!.textContent!,/Response: 1, 1/);
});

test('visible content width sets pixel-sized typography and fewer horizontal ticks',t=>{
 const {host}=fixture(t,300);renderPlots(host,[curve]);
 const svg=host.querySelector('svg')!;
 assert.equal(svg.getAttribute('viewBox'),'0 0 300 310');
 assert.match(svg.getAttribute('style')!,/height:310px/);
 assert.ok([...svg.querySelectorAll('text')].every(text=>text.getAttribute('font-size')==='12'));
 assert.equal(svg.querySelectorAll('text[y="272"]').length,3,'Two intervals fit a 205px horizontal plot');
 assert.deepEqual(points(svg.querySelector('path[stroke-width="2"]')!),[[75,250],[177.5,147.5],[280,45]]);
});

test('hidden-to-visible and subsequent resize preserve selected values, exact inspection and observer lifecycle',t=>{
 const {host,window,observers}=fixture(t);renderPlots(host,[{...curve,selectedX:.5}]);
 const svg=host.querySelector('svg')!,readout=host.querySelector('.plot-readout')!;
 assert.equal(svg.getAttribute('viewBox'),'0 0 800 310');
 observers[0].resize(300);assert.equal(svg.getAttribute('viewBox'),'0 0 300 310');
 assert.equal(Number(svg.querySelector('circle')!.getAttribute('cx')),177.5);
 assert.match(readout.textContent!,/Response: 0.5, 0.5/);
 Object.defineProperty(svg,'getBoundingClientRect',{value:()=>({width:500,height:310,left:20,top:30})});
 observers[0].resize(500);assert.equal(svg.getAttribute('viewBox'),'0 0 500 310');
 svg.dispatchEvent(new window.MouseEvent('pointermove',{clientX:470,clientY:75}));
 assert.match(readout.textContent!,/Response: 1, 1/);
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home'}));
 assert.match(readout.textContent!,/Response: 0, 0/);
 observers[0].resize(0);assert.equal(svg.getAttribute('viewBox'),'0 0 500 310','Hiding a panel must retain finite coordinates');
 renderPlots(host,[curve]);assert.equal(observers[0].disconnected,false);
 assert.equal(host.querySelector('svg'),svg);assert.equal(observers.length,1);renderPlots(host,[]);assert.equal(observers[0].disconnected,true);
});

test('narrow legends wrap without reducing type, spatial scale remains equal and uncertainty gaps survive resize',t=>{
 const {host,observers}=fixture(t,300);
 renderPlots(host,[{...curve,label:'A very long descriptive scientific quantity with units and uncertainty',equalAspect:true},
  {...curve,label:'Other species',equalAspect:true,x:[0,.5,1],y:[1,.5,0]}]);
 const svg=host.querySelector('svg')!,view=svg.getAttribute('viewBox')!.split(' ').map(Number);
 assert.ok(view[3]>300,'Wrapping legends adds height instead of compressing plotting space');
 assert.ok(svg.querySelectorAll('tspan').length>2);
 const path=points(svg.querySelector('path[stroke-width="2"]')!);
 assert.ok(Math.abs((path[2][0]-path[0][0])+(path[2][1]-path[0][1]))<1e-10);
 observers[0].resize(450);
 const resized=points(svg.querySelector('path[stroke-width="2"]')!);
 assert.ok(Math.abs((resized[2][0]-resized[0][0])+(resized[2][1]-resized[0][1]))<1e-10);
 renderPlots(host,[{...curve,x:[0,1,2,3],y:[0,1,NaN,3],low:[-.1,.9,NaN,2.9],high:[.1,1.1,NaN,3.1]}]);
 observers.at(-1).resize(240);
 assert.equal(host.querySelectorAll('polygon').length,2);
 assert.equal((host.querySelector('path[stroke-width="2"]')!.getAttribute('d')!.match(/M/g)||[]).length,2);
});


test('a scalar probe preserves undefined purity at an empty cut instead of borrowing a neighboring value',t=>{
 const {host,window}=fixture(t,300);
 renderPlots(host,[
  {label:'Purity',x:[0,.5,1],y:[null,.4,.3],xLabel:'Cut radius',yLabel:'Fraction'},
  {label:'Recovery',x:[0,.5,1],y:[0,.6,1],xLabel:'Cut radius',yLabel:'Fraction'},
 ]);
 const svg=host.querySelector('svg')!,readout=host.querySelector('.plot-readout')!;
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));
 assert.equal(readout.textContent,'Purity: 0, — · Recovery: 0, 0');
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
 assert.equal(readout.textContent,'Purity: 1, 0.3 · Recovery: 1, 1');
});


test('chronological plots grow and rewind without future paths, readouts or focus loss',t=>{
 const {host,window,observers}=fixture(t,300),selected:number[]=[];
 const history={...curve,xLabel:'Time (s)'};
 const control=renderPlots(host,[history],{revealUntil:0,onSelect:time=>{selected.push(time);}});
 const svg=host.querySelector('svg')!,readout=host.querySelector('.plot-readout')!;
 const line=()=>svg.querySelector('g[data-series="Response"] path')!;
 assert.equal(points(line()).length,1);svg.focus();
 control.setCursor(.25);assert.deepEqual(points(line()),[[75,250],[126.25,198.75]]);
 assert.match(readout.textContent!,/Response: 0.25, 0.25/);
 assert.equal(window.document.activeElement,svg);assert.equal(host.querySelector('svg'),svg);
 assert.equal(svg.dataset.visibleUntil,'0.25');
 // Hovering beyond the exposed history must not reveal future numerical values.
 svg.getBoundingClientRect=()=>({width:300,height:310,left:0,top:0} as DOMRect);
 svg.dispatchEvent(new window.MouseEvent('pointermove',{clientX:280,clientY:100}));
 assert.match(readout.textContent!,/Response: 0.25, 0.25/);assert.deepEqual(selected,[]);
 // Explicit keyboard seeking still reaches the complete accepted timeline.
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End'}));assert.deepEqual(selected,[1]);assert.equal(points(line()).length,3);assert.match(readout.textContent!,/Response: 1, 1/);
 svg.dispatchEvent(new window.MouseEvent('pointerdown',{clientX:177.5,clientY:100}));assert.equal(svg.dataset.visibleUntil,'0.5');assert.equal(points(line()).length,2);assert.match(readout.textContent!,/Response: 0.5, 0.5/);
 control.setCursor(0);assert.equal(points(line()).length,1);assert.match(readout.textContent!,/Response: 0, 0/);
 observers[0].resize(450);assert.equal(points(line()).length,1,'resizing must not expose future data');
 assert.deepEqual(history.y,[0,.5,1],'the accepted trajectory stays immutable');
});

test('progressive histories retain gaps and right-continuous event values',t=>{
 const {host}=fixture(t,300);
 const control=renderPlots(host,[{...curve,x:[0,.4,.4,.6,1],y:[0,1,2,null,4]}],{revealUntil:.4});
 const line=()=>host.querySelector('g[data-series] path')!;
 assert.equal(points(line()).length,3,'both sides of the event are retained');
 control.setCursor(.8);assert.equal(points(line()).length,3,'no interpolation across missing data');
 control.setCursor(1);assert.equal((line().getAttribute('d')!.match(/M/g)??[]).length,2);
 control.setCursor(.4);assert.match(host.querySelector('.plot-readout')!.textContent!,/Response: 0.4, 2/);
});


test('data refresh preserves the focused chart and uses current samples, callbacks and observer',t=>{
 const {host,window,observers}=fixture(t,300),selected:number[]=[];
 renderPlots(host,[curve],{onSelect:value=>selected.push(value)});
 const svg=host.querySelector('svg')!,figure=host.querySelector('figure'),readout=host.querySelector('.plot-readout');svg.focus();
 renderPlots(host,[{...curve,x:[0,.25,1],y:[0,4,2]}],{onSelect:value=>selected.push(value*10)});
 assert.equal(host.querySelector('svg'),svg);assert.equal(host.querySelector('figure'),figure);assert.equal(host.querySelector('.plot-readout'),readout);
 assert.equal(window.document.activeElement,svg);assert.equal(observers.length,1);assert.equal(observers[0].disconnected,false);
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home'}));svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight'}));
 assert.deepEqual(selected,[0,2.5]);assert.match(readout!.textContent!,/Response: 0.25, 4/);assert.equal(window.document.activeElement,svg);
 renderPlots(host,[{...curve,y:[null,null,null]}]);assert.equal(host.querySelector('svg'),null);assert.equal(observers[0].disconnected,true);
});


test('a keyboard callback can replace data with fewer samples without replacing the focused SVG',t=>{
 const {host,window}=fixture(t,300);
 renderPlots(host,[curve],{onSelect:()=>{renderPlots(host,[{...curve,x:[0,1],y:[0,2]}]);}});
 const svg=host.querySelector('svg')!;svg.focus();
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End'}));
 assert.equal(window.document.activeElement,svg);assert.equal(host.querySelector('svg'),svg);
 assert.match(host.querySelector('.plot-readout')!.textContent!,/Response: 1, 2/);
 svg.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home'}));assert.match(host.querySelector('.plot-readout')!.textContent!,/Response: 0, 0/);
});

test('a small curve uses its labelled right axis while readouts retain physical values',t=>{
 const {host,window}=fixture(t,360);
 const large={...curve,label:'Heavy',x:[0,1],y:[0,100],xLabel:'Time (s)',yLabel:'Energy (J)'};
 const small={...large,label:'Light',y:[0,.01],low:[0,.009],high:[0,.011],rightAxis:true};
 renderPlots(host,[large,small],{revealUntil:.5});
 assert.match(host.textContent!,/separate vertical scales/);
 assert.match(host.querySelector('svg')!.textContent!,/Light · right axis/);
 assert.match(host.querySelector('svg')!.textContent!,/Heavy · left axis/);
 assert.equal(host.querySelectorAll('[data-axis="right"]').length,5);
 const svg=host.querySelector('svg')!;
 assert.match(host.querySelector('.plot-readout')!.textContent!,/Light: 0.5, 0.005/);
 assert.doesNotMatch(svg.innerHTML,/NaN|Infinity/);
 renderPlots(host,[large,{...small,rightAxis:false}],{revealUntil:1});
 assert.equal(host.querySelector('svg'),svg);assert.equal(host.querySelectorAll('[data-axis="right"]').length,0);
 assert.doesNotMatch(host.querySelector('figcaption')!.textContent!,/separate vertical scales/);
});

test('right-axis data remain finite when the left species is absent',t=>{
 const {host}=fixture(t,300);
 renderPlots(host,[{...curve,label:'Absent',x:[0,1],y:[null,null]},{...curve,label:'Present',x:[0,1],y:[1,2],rightAxis:true}]);
 assert.equal(host.querySelectorAll('[data-axis="right"]').length,5);
 assert.doesNotMatch(host.querySelector('svg')!.innerHTML,/NaN|Infinity/);
});
