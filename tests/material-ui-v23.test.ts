import test from 'node:test';
import assert from 'node:assert/strict';
import {setupFusionLaboratory} from '../src/apps/marathon/beam/fusion-ui.js';
import {setupNeutronGeometry} from '../src/apps/marathon/beam/neutron-geometry-ui.js';

// Source-unit DOM only: runs production handlers, not a browser/GPU substitute.
class El{
 dataset:Record<string,string>={};
 parentElement:El|null=null;
 private identifier='';value:string|number='';type='';checked=false;disabled=false;hidden=false;open=false;textContent='';className='';
 min:string|number='';max:string|number='';step:string|number='';htmlFor='';children:El[]=[];
 attributes:Record<string,string>={};events=new Map<string,()=>void>();
 constructor(private registry:Map<string,El>){}
 set id(id:string){this.identifier=id;this.registry.set(id,this);}get id(){return this.identifier;}
 append(...children:El[]){for(const child of children){child.remove();child.parentElement=this;this.children.push(child);}}replaceChildren(...children:El[]){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);}
 remove(){if(this.parentElement){const siblings=this.parentElement.children;siblings.splice(siblings.indexOf(this),1);this.parentElement=null;}}
 insertBefore(child:El,before:El|null){child.remove();const index=before?this.children.indexOf(before):this.children.length;if(index<0)throw new Error('Reference node is not a child.');this.children.splice(index,0,child);child.parentElement=this;return child;}
 setAttribute(k:string,v:string){this.attributes[k]=v;}addEventListener(k:string,fn:()=>void){this.events.set(k,fn);}
 fire(k:string){this.events.get(k)!();}
}
const descendants=(e:El):El[]=>[e,...e.children.flatMap(descendants)];
const text=(e:El)=>descendants(e).map(e=>e.textContent).join(' ');
function dom(t:{after:(fn:()=>void)=>void}){
 const registry=new Map<string,El>(),previous=(globalThis as unknown as {document?:unknown}).document;
 for(const id of ['fusion-controls','fusion-assumption-controls','fusion-readouts','fusion-spot','fusion-spot-size',
  'fusion-current-label','fusion-beam','fusion-neutrons','fusion-beam-enabled','fusion-target-enabled',
  'marathon-energy-plots','fusion-plots','fusion-metrics','fusion-notes','fusion-status','fusion-energy-label',
  'fusion-target-label','export-fusion']){const e=new El(registry);e.id=id;}
 (globalThis as unknown as {document:unknown}).document={getElementById:(id:string)=>registry.get(id),
  createElement:()=>new El(registry),createElementNS:()=>new El(registry),
  createTextNode:(text:string)=>Object.assign(new El(registry),{textContent:text})};
 t.after(()=>{(globalThis as unknown as {document?:unknown}).document=previous;});
 const get=(id:string)=>registry.get(id)!;
 return {get,change:(id:string,value:string|number,event='input')=>{get(id).value=value;get(id).fire(event);},
  box:(id:string)=>descendants(get('fusion-assumption-controls')).find(e=>e.children.includes(get(id)))!,
  host:()=>new El(registry)};
}
function panel(host:El,name:string){
 const all=()=>descendants(host);
 return {plot:all().find(e=>e.className==='live-plots')!,status:all().find(e=>e.attributes.role==='status')!,
  export:all().find(e=>e.textContent===`Export ${name} calculation ↓`)!};
}

test('actual source stopping selector couples formula column and loading, preserving legacy setpoints',t=>{
 const {get,change,box}=dom(t);let source:any;
 const lab=setupFusionLaboratory({onUpdate:(r:any)=>{source=r;}});
 change('fusion-stopping-model','linear','change');
 assert.equal(lab.read().stoppingModel,'linear');assert.ok(source.neutronRateS>0);
 assert.equal(box('fusion-materialColumnM2').hidden,true);assert.equal(box('fusion-tritiumSiteFraction').hidden,true);
 assert.equal(box('fusion-targetColumnM2').hidden,false);assert.equal(box('fusion-stoppingFraction').hidden,false);
 change('fusion-targetColumnM2',22.3);change('fusion-stoppingFraction',.35);
 change('fusion-stopping-model','geant4-bragg','change');
 assert.ok(source);assert.equal(lab.read().stoppingModel,'geant4-bragg');
 assert.equal(box('fusion-targetColumnM2').hidden,true);assert.equal(box('fusion-stoppingFraction').hidden,true);
 assert.equal(box('fusion-materialColumnM2').hidden,false);assert.equal(box('fusion-tritiumSiteFraction').hidden,false);
 assert.equal(get('fusion-materialColumnM2').attributes['aria-valuetext'],'1.000e+21 m⁻²');
 change('fusion-tritiumSiteFraction',.25);
 assert.equal(source.config.targetColumnM2,2.5e20);assert.equal(source.siteColumnM2,1e21);
 assert.equal(lab.read().targetColumnM2,2.5e20);assert.equal('tritiumSiteFraction'in lab.read(),false);
 assert.equal(get('fusion-tritiumSiteFraction').attributes['aria-valuetext'],'0.25');
 assert.equal(get('fusion-status').textContent,'');
 const exit=source.exitEnergyKeV;
 get('fusion-target-enabled').checked=false;get('fusion-target-enabled').fire('change');
 assert.equal(source.config.targetColumnM2,0);assert.equal(source.neutronRateS,0);
 assert.equal(source.siteColumnM2,1e21);assert.equal(source.exitEnergyKeV,exit);
 assert.equal(get('fusion-tritiumSiteFraction').disabled,true);assert.ok(source.beamStoppingPowerW>0);
 get('fusion-target-enabled').checked=true;get('fusion-target-enabled').fire('change');
 assert.equal(source.config.targetColumnM2,2.5e20);assert.equal(get('fusion-tritiumSiteFraction').disabled,false);
 change('fusion-stopping-model','linear','change');
 assert.equal(source.config.targetColumnM2,10**22.3);assert.equal(source.config.stoppingFraction,.35);
 assert.equal(box('fusion-materialColumnM2').hidden,true);assert.equal(box('fusion-targetColumnM2').hidden,false);
 assert.ok(source.neutronRateS>0);
});
