import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {productionSource,productionFunctions,productionAssignment,productionMethodCall,productionEventBody} from './helpers/production-code.js';
import {renderPlots,geometryModes,transportModes} from '../src/ui/plots/laboratory.js';
import {simulate,DEFAULT_CONFIG} from '../src/apps/marathon/reference/physics.js';
import {geometry,DEFAULT_GEOMETRY} from '../src/apps/marathon/reference/geometries.js';
import * as THREE from 'three';

class Node{
 children:Node[]=[];parentElement:Node|null=null;dataset:Record<string,string>={};attributes:Record<string,string>={};events:Record<string,(e?:any)=>unknown>={};textContent='';value='';disabled=false;
 constructor(public tag='div'){}
 append(...nodes:Node[]){for(const node of nodes){node.remove();node.parentElement=this;this.children.push(node);}}
 replaceChildren(...nodes:Node[]){for(const node of this.children)node.parentElement=null;this.children=[];this.append(...nodes);}
 remove(){if(this.parentElement){const siblings=this.parentElement.children;siblings.splice(siblings.indexOf(this),1);this.parentElement=null;}}
 insertBefore(node:Node,before:Node|null){node.remove();const index=before?this.children.indexOf(before):this.children.length;if(index<0)throw new Error('Reference node is not a child.');this.children.splice(index,0,node);node.parentElement=this;return node;}
 setAttribute(k:string,v:string){this.attributes[k]=v;}addEventListener(k:string,f:(e?:any)=>unknown){this.events[k]=f;}
}
function dom(t:any){
 const nodes=new Map<string,Node>();const $=(id:string)=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)!;};
 const document={createElement:(tag:string)=>new Node(tag),createElementNS:(_ns:string,tag:string)=>new Node(tag),getElementById:$};
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{value:document,configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');});
 return {$,document};
}
test('survival scales are physical and exact samples can be inspected with the keyboard',t=>{
 dom(t);const host=new Node();renderPlots(host,[{label:'Survival',x:[0,1,2],y:[1,.999998,.999995],xLabel:'Depth',yLabel:'Fraction',yDomain:[0,1],selectedX:1}]);
 const svg=host.children[0].children[1],readout=host.children[0].children[2];
 assert.deepEqual(svg.children.filter(n=>n.tag==='text'&&n.attributes.x==='65').map(n=>n.textContent),['0','0.25','0.5','0.75','1']);
 assert.equal(svg.attributes.tabindex,'0');assert.match(readout.textContent,/Survival: 1,/);
 let prevented=0;const key=(key:string)=>svg.events.keydown({key,preventDefault(){prevented++;}});
 key('End');assert.match(readout.textContent,/Survival: 2,/);key('ArrowRight');assert.match(readout.textContent,/Survival: 2,/);
 key('Home');assert.match(readout.textContent,/Survival: 0,/);key('ArrowRight');assert.match(readout.textContent,/Survival: 1,/);
 assert.equal(prevented,4);key('Tab');assert.equal(prevented,4);
});
test('offered 8ns resolves the supported high charge/mass orbit point without weakening budgets',()=>{
 const c={...DEFAULT_CONFIG,particlesPerSpecies:1,magneticT:.25,species:[{massU:20,chargeState:3},{massU:84,chargeState:1}]};
 assert.throws(()=>simulate({...c,dt:1e-8}),/Timestep must resolve/);

 assert.doesNotThrow(()=>simulate({...c,dt:8e-9}));
});
