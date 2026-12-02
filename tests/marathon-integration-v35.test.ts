import {bindDOMEvents} from './helpers/dom-realm.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {setupMarathonModels} from '../src/apps/marathon/beam/marathon-ui.js';
import {simulateCoupledTarget} from '../src/apps/marathon/beam/coupled-target.ts';

const settle=()=>new Promise(resolve=>setTimeout(resolve,400));
function fixture(t:any,requestTarget=async(request:any)=>simulateCoupledTarget(request.beam,request.config)){
 const {window}=new JSDOM(readFileSync('marathon.html','utf8'),{url:'https://example.com/?level=2'});
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:window.document,configurable:true});bindDOMEvents(t,window.document);
 const states:any[]=[],sources:any[]=[];const models=setupMarathonModels({onState:state=>states.push(state),onSource:source=>sources.push(source),
  requestTarget});
 window.document.body.append(models.target.settings,models.target.snapshot);
 const node=(id:string)=>window.document.getElementById(id)! as any;
 const neutronPanel=window.document.querySelector<HTMLDetailsElement>('.neutron-transport-panel')!;
 neutronPanel.open=true;neutronPanel.dispatchEvent(new window.Event('toggle'));
 const change=(id:string,value:string|number,event='input')=>{
  node(id).value=String(value);node(id).dispatchEvent(new window.Event(event,{bubbles:true}));
 };
 t.after(()=>{
  models.target.update(null);window.close();
  if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');
 });
 change('fusion-exposureS',1);change('coupled-cooldownS',1);change('coupled-depthCells',4,'change');
 return {window,models,states,sources,node,change};
}

test('material failure clears live source motion while explicit initial-source mode restores it',async t=>{
 let fail=false;
 const f=fixture(t,async request=>{if(fail)throw new Error('Rejected material state');return simulateCoupledTarget(request.beam,request.config);});assert.ok(f.sources.at(-1));
 f.change('fusion-stopping-model','geant4-bragg','change');await settle();assert.ok(f.models.target.result);
 fail=true;f.change('coupled-replacementProbability',.5);await settle();assert.equal(f.models.target.status.phase,'invalid');
 assert.equal(f.states.at(-1),null);assert.ok(f.sources.at(-1));
 f.change('fusion-stopping-model','linear','change');assert.ok(f.sources.at(-1));
 assert.equal(f.sources.at(-1).config.stoppingModel,'linear');
});

test('production Marathon orchestration preserves one exposure and explicit material admission',async t=>{
 const f=fixture(t),doc=f.window.document;
 assert.equal(doc.querySelectorAll('#fusion-exposureS').length,1);
 assert.ok(f.models.target.durationHost.contains(f.node('fusion-exposureS')));

 f.change('fusion-stopping-model','linear','change');
 assert.equal(f.models.target.result,null);assert.equal(f.models.neutrons.read(),null);
 f.node('coupled-target').querySelector('.target-mode-prompt button').click();await settle();
 assert.equal(f.models.source.read().stoppingModel,'geant4-bragg');
 assert.ok(f.models.target.result,f.node('coupled-status').textContent);
 assert.equal(f.node('coupled-export').disabled,false);
 const state=f.states.at(-1).state,transport=f.models.neutrons.read();
 assert.ok(state.neutronRateS>0);assert.equal(transport.config.sourceRateS,state.neutronRateS);
 assert.equal(transport.config.sourceEnergyMeV,state.neutronMeanEnergyMeV);
 f.change('coupled-time',f.models.target.result.history.length-1);
 assert.equal(f.states.at(-1).state.beamOn,false);
 assert.equal(f.models.neutrons.read().config.sourceRateS,0);
 for(const rate of Object.values(f.models.neutrons.read().rates))assert.equal(rate,0);
 /* Retired initial-source chrome is covered by direct source calculations. */
 const accepted=f.models.target.result,acceptedTransport=f.models.neutrons.read();
 f.change('coupled-replacementProbability',.5);
 assert.equal(f.models.target.result,accepted);assert.equal(f.models.neutrons.read(),acceptedTransport);
 assert.equal(f.models.target.status.phase,'pending');assert.match(f.node('coupled-status').textContent,/last completed case/);
 assert.equal(f.node('coupled-export').disabled,true);

 await settle();assert.ok(f.models.target.result);assert.notEqual(f.models.target.result,accepted);assert.ok(f.models.neutrons.read());
 assert.equal(f.models.target.status.phase,'accepted');assert.equal(f.models.target.result.config.replacementProbability,.5);assert.equal(f.node('coupled-export').disabled,false);

});

test('shared source failure clears dependent models and recovery uses current controls',async t=>{
 const f=fixture(t);f.change('fusion-stopping-model','geant4-bragg','change');await settle();
 assert.ok(f.models.target.result);
 f.change('fusion-beamEnergyKeV',20);f.change('fusion-materialColumnM2',23);
 assert.equal(f.models.target.result,null);assert.equal(f.models.neutrons.read(),null);
 assert.equal(f.node('coupled-export').disabled,true);assert.equal(f.node('export-fusion').disabled,true);
 assert.equal(f.states.at(-1),null);
 f.change('fusion-beamEnergyKeV',100);f.change('fusion-materialColumnM2',21);await settle();
 assert.ok(f.models.target.result);assert.ok(f.models.neutrons.read());
 assert.equal(f.node('fusion-exposureS').value,'1');
 const source=f.models.source.read(),target=f.models.target.result;
 f.change('neutron-transport-absorption',10);
 assert.equal(f.models.neutrons.read(),null);assert.equal(f.models.target.result,target);
 assert.deepEqual(f.models.source.read(),source);
 f.change('neutron-transport-total',20);assert.ok(f.models.neutrons.read());
});
