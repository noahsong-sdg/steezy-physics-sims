import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {separatorComponentId,separatorComponents,fusionComponents} from '../src/apps/marathon/view/component-catalog.js';
import {FUEL_COMPONENTS} from '../src/apps/marathon/centrifuge/fuel-centrifuge-geometry.js';
import {setupApparatus} from '../src/apps/marathon/view/apparatus-ui.js';

class Node{
 children:Node[]=[];attributes:Record<string,string>={};events:Record<string,(event?:any)=>void>={};style:Record<string,string>={};dataset:Record<string,string>={};ownerDocument:any;textContent='';value='';open=false;className='';href='';
 constructor(public tag='div'){}
 append(...children:Node[]){this.children.push(...children);}replaceChildren(...children:Node[]){this.children=children;}
 setAttribute(k:string,v:string){this.attributes[k]=v;}addEventListener(k:string,handler:(event?:any)=>void){this.events[k]=handler;}
 getBoundingClientRect(){return {left:0,top:0,width:200,height:200};}
 querySelector(selector:string):Node|null{return this.children.find(n=>selector==='[data-engineering-decision]'&&n.dataset.engineeringDecision!==undefined)??this.children.map(n=>n.querySelector(selector)).find(Boolean)??null;}
}
const text=(node:Node):string=>node.textContent+node.children.map(text).join(' ');
globalThis.IntersectionObserver=class {observe(){}disconnect(){}} as any;
test('every exported assembly mesh maps to an honest, explicit component description',()=>{
 const bytes=readFileSync('web-assets/models/centrifuge-assembly.glb'),size=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+size).toString());
 const nodes=gltf.nodes.filter((node:any)=>node.mesh!==undefined);assert.ok(nodes.length>100);
 const fuelIds=new Set(FUEL_COMPONENTS.map(c=>c.id));
 for(const node of nodes){
  assert.ok(fuelIds.has(node.extras?.componentId),'Unmapped exported mesh: '+node.name);
  assert.ok(typeof node.extras?.materialBasis==='string'&&node.extras.materialBasis.length>10,'Missing material basis: '+node.name);
  assert.ok(typeof node.extras?.geometryBasis==='string'&&node.extras.geometryBasis.length>10,'Missing geometry basis: '+node.name);
 }
 for(const c of separatorComponents){assert.match(c.basis,/materials do not come from a verified device parts list/);assert.ok(c.material.length>15);}
 assert.equal(separatorComponentId('unidentified object'),null);
 assert.equal(separatorComponentId('Vessel__rear_section'),'vessel');assert.equal(separatorComponentId('Source_electrical_break_004'),'insulators');
 assert.match(fusionComponents.find(c=>c.id==='substrate')!.material,/does not specify/);
 assert.match(fusionComponents.find(c=>c.id==='target')!.basis,/Recycling does not create replacement tritium/);
});
