import test from 'node:test';
import assert from 'node:assert/strict';
import {setupFusionLaboratory} from '../src/apps/marathon/beam/fusion-ui.js';
import {solveEquilibrium} from '../src/apps/marathon/reference/equilibrium-model.js';
import {equilibriumPresentation} from '../src/apps/marathon/reference/focused-diagnostics.js';
import {simulateDoublewell} from '../src/apps/marathon/reference/doublewell-dynamics.js';

// Source-unit DOM only: no browser, native worker, origin request or GPU.
const registry=new Map<string,Element>();
class Element{
 parentElement:Element|null=null;
 private identifier='';value:string|number='';type='';disabled=false;textContent='';className='';
 min:string|number='';max:string|number='';step:string|number='';htmlFor='';open=false;
 href='';download='';children:Element[]=[];attributes:Record<string,string>={};dataset:Record<string,string>={};events=new Map<string,()=>void>();
 constructor(public tag='div'){}
 set id(id:string){this.identifier=id;registry.set(id,this);}get id(){return this.identifier;}
 append(...children:Element[]){for(const child of children){child.remove();child.parentElement=this;this.children.push(child);}}add(child:Element){this.children.push(child);}
 replaceChildren(...children:Element[]){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);}
 remove(){if(this.parentElement){const siblings=this.parentElement.children;siblings.splice(siblings.indexOf(this),1);this.parentElement=null;}}
 insertBefore(child:Element,before:Element|null){child.remove();const index=before?this.children.indexOf(before):this.children.length;if(index<0)throw new Error('Reference node is not a child.');this.children.splice(index,0,child);child.parentElement=this;return child;}
 setAttribute(key:string,value:string){this.attributes[key]=value;}
 addEventListener(key:string,listener:()=>void){this.events.set(key,listener);}
 click(){}fire(key:string){this.events.get(key)!();}
}
function dom(t:{after:(callback:()=>void)=>void}){
 const previous=(globalThis as unknown as {document?:unknown}).document;registry.clear();
 for(const id of ['failure-coverage','failure-controls','failure-plots','failure-metrics','failure-notes','failure-status','export-failure',
  'fusion-controls','fusion-assumption-controls','fusion-readouts','fusion-spot','fusion-spot-size','fusion-current-label','fusion-beam','fusion-neutrons','fusion-beam-enabled','fusion-target-enabled','marathon-energy-plots','fusion-plots','fusion-metrics','fusion-notes','fusion-status','fusion-energy-label','fusion-target-label','export-fusion',
  'doublewell-controls','doublewell-initial-note']){const e=new Element();e.id=id;}
 (globalThis as unknown as {document:unknown}).document={getElementById:(id:string)=>registry.get(id),
  createElement:(tag:string)=>new Element(tag),createElementNS:(_namespace:string,tag:string)=>new Element(tag)};
 t.after(()=>{(globalThis as unknown as {document?:unknown}).document=previous;});
}
const get=(id:string)=>registry.get(id)!;
const all=(element:Element):Element[]=>[element,...element.children.flatMap(all)];

test('all coupled field/composition boundary combinations retain the declared B boundary and generalized potential in plotted data',()=>{
 const c={radius:.48,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:100,
  species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}],
  closure:'magnetic-gaussian' as const,magneticT:.1,densityWidthM:.25,axisDensityM3:1e17,bulkFractionA:.35};
 for(const magneticBoundary of ['axis','wall'] as const)for(const compositionBoundary of ['central','bulk'] as const){
  const r=solveEquilibrium({...c,magneticBoundary,compositionBoundary});assert.equal(r.model,'coupled-magnetic-gaussian');
  if(r.model!=='coupled-magnetic-gaussian')throw new Error('Wrong closure');
  assert.ok(Math.abs((magneticBoundary==='axis'?r.axisMagneticT:r.wallMagneticT)-c.magneticT)<1e-14);
  const p=equilibriumPresentation(r,.7),field=p.curves.find(curve=>curve.yLabel==='Axial magnetic field (T)');
  assert.deepEqual(field?.y,r.gaussianProfiles.map(point=>point.magneticFieldT));
  const potential=p.curves.find(curve=>curve.label==='ψ = φ − Ω ∫ B(r)r dr');
  r.gaussianProfiles.forEach((point,i)=>assert.ok(Math.abs(point.laboratoryPotentialV-c.rotationRadS*point.magneticFluxTM2-potential!.y[i])<1e-12));
  if(compositionBoundary==='bulk')assert.ok(Math.abs(p.diagnostics.bulkNumberFractions[0]!-c.bulkFractionA)<1e-9);
  else assert.equal(r.species[0].axisFraction,.5);
 }
});
