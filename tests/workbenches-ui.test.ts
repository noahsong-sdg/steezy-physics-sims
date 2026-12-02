import test from 'node:test';
import assert from 'node:assert/strict';
import {setupFusionLaboratory} from '../src/apps/marathon/beam/fusion-ui.js';
import {solveEquilibrium} from '../src/apps/marathon/reference/equilibrium-model.js';
import {equilibriumPresentation} from '../src/apps/marathon/reference/focused-diagnostics.js';
import {DEFAULT_DOUBLEWELL,simulateDoublewell} from '../src/apps/marathon/reference/doublewell-dynamics.js';
import {magneticCentrifuge} from '../src/apps/marathon/reference/magnetic-centrifuge.js';
import {centrifugeDiagnostics} from '../src/apps/marathon/reference/centrifuge-diagnostics.js';
import {readFileSync} from 'node:fs';

// Source-unit DOM exercise; no browser, origin request, native worker or GPU.
const registry=new Map<string,Element>();
class Element{
 dataset:Record<string,string>={};
 parentElement:Element|null=null;
 private identifier='';children:Element[]=[];attributes:Record<string,string>={};value:string|number='';
 textContent='';className='';type='';disabled=false;checked=true;min:number|string='';max:number|string='';step:number|string='';htmlFor='';
 events=new Map<string,()=>void>();
 constructor(public tag='div'){}
 set id(id:string){this.identifier=id;registry.set(id,this);}get id(){return this.identifier;}
 append(...children:Element[]){for(const child of children){child.remove();child.parentElement=this;this.children.push(child);}}replaceChildren(...children:Element[]){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);}
 remove(){if(this.parentElement){const siblings=this.parentElement.children;siblings.splice(siblings.indexOf(this),1);this.parentElement=null;}}
 insertBefore(child:Element,before:Element|null){child.remove();const index=before?this.children.indexOf(before):this.children.length;if(index<0)throw new Error('Reference node is not a child.');this.children.splice(index,0,child);child.parentElement=this;return child;}
 setAttribute(key:string,value:string){this.attributes[key]=value;}
 addEventListener(key:string,listener:()=>void){this.events.set(key,listener);}
}
function dom(t:{after:(fn:()=>void)=>void}){
 const before=(globalThis as unknown as {document?:unknown}).document;registry.clear();
 for(const id of ['failure-coverage','failure-controls','failure-plots','failure-metrics','failure-notes','failure-status','export-failure',
  'fusion-controls','fusion-assumption-controls','fusion-readouts','fusion-spot','fusion-spot-size','fusion-current-label','fusion-beam','fusion-neutrons','fusion-beam-enabled','fusion-target-enabled','marathon-energy-plots','fusion-plots','fusion-metrics','fusion-notes','fusion-status','fusion-energy-label','fusion-target-label','export-fusion']){
  const e=new Element();e.id=id;
 }
 (globalThis as unknown as {document:unknown}).document={getElementById:(id:string)=>registry.get(id),
  createElement:(tag:string)=>new Element(tag),createElementNS:(_ns:string,tag:string)=>new Element(tag)};
 t.after(()=>{(globalThis as unknown as {document?:unknown}).document=before;});
}
const text=(e:Element):string=>e.textContent+e.children.map(text).join(' ');

test('bulk composition inversion does not reject a valid magnetic mixture because an unused pure-species trial fails',()=>{
 const base={radius:.2,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:100,
  species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}],
  magneticBoundary:'axis' as const,magneticT:.06,densityWidthM:.1,axisDensityM3:1e18};
 const target=solveEquilibrium({...base,closure:'gaussian',compositionBoundary:'bulk',bulkFractionA:.5});
 const mixture=magneticCentrifuge({...base,species:target.species});
 const pure=magneticCentrifuge({...base,species:base.species.map((s,i)=>({...s,axisFraction:i?1:0}))});
 const rise=(r:typeof mixture)=>r.wallMagneticT**2-r.axisMagneticT**2;
 const wallB=Math.sqrt((rise(mixture)+rise(pure))/2);
 assert.throws(()=>magneticCentrifuge({...base,magneticBoundary:'wall',magneticT:wallB,
  species:pure.species}),/No regular nonzero-B/);
 const actual=solveEquilibrium({...base,magneticT:wallB,magneticBoundary:'wall',
  closure:'magnetic-gaussian',compositionBoundary:'bulk',bulkFractionA:.5});
 assert.ok(Math.abs(centrifugeDiagnostics(actual).bulkNumberFractions[0]!-.5)<1e-9);
 assert.equal(actual.model,'coupled-magnetic-gaussian');
});

test('beam controls drive computed power and curves; invalid settings clear old outputs and export',t=>{
 dom(t);let result:any;const lab=setupFusionLaboratory({onUpdate:value=>result=value}),before=result.beamPowerW;
 registry.get('fusion-beamCurrentA')!.value=-1;registry.get('fusion-beamCurrentA')!.events.get('input')!();
 assert.equal(lab.read().beamCurrentA,.1);assert.notEqual(result.beamPowerW,before);
 registry.get('fusion-beamEnergyKeV')!.value=200;registry.get('fusion-beamEnergyKeV')!.events.get('input')!();

 const config=lab.read();assert.equal(config.beamEnergyKeV,200);
 registry.get('fusion-beam-enabled')!.checked=false;registry.get('fusion-beam-enabled')!.events.get('change')!();
 assert.equal(lab.read().beamCurrentA,0);
 registry.get('fusion-beam-enabled')!.checked=true;registry.get('fusion-beam-enabled')!.events.get('change')!();
 registry.get('fusion-target-enabled')!.checked=false;registry.get('fusion-target-enabled')!.events.get('change')!();
 assert.equal(lab.read().targetColumnM2,0);
 registry.get('fusion-beamEnergyKeV')!.value=-1;lab.update();
 assert.equal(registry.get('fusion-plots')!.children.length,0);assert.equal(registry.get('fusion-metrics')!.children.length,0);
 assert.equal(registry.get('export-fusion')!.disabled,true);assert.match(registry.get('fusion-status')!.textContent,/finite physical/);

});
