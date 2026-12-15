import test from 'node:test';
import assert from 'node:assert/strict';
import {fuelAccount,BEAM_PRACTICE_RECORDS,BEAM_REQUIREMENTS,beamPracticeChoices,type FuelAccountInput} from '../../src/studies/marathon/course/marathon-practice.js';
import {simulateCoupledTarget,DEFAULT_COUPLED_TARGET} from '../../src/studies/marathon/beam/coupled-target.js';
import {DEFAULT_FUSION_BEAM} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {componentDecision} from '../../src/studies/marathon/view/component-decisions.js';
import {FUEL_COMPONENTS} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-geometry.js';
import {separatorComponents,fusionComponents} from '../../src/studies/marathon/view/component-catalog.js';

const input:FuelAccountInput={burnGDay:1,burnFraction:.05,exhaustRecovery:.99,breedingRatio:1.2,extractionEfficiency:.95,delayDays:5,days:30,initialG:15};
const close=(a:number,b:number,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)),`${a} != ${b}`);

test('fuel account closes all destinations and needs initial fuel despite breeding above burn',()=>{
 const r=fuelAccount(input);close(r.feed,20);close(r.returned,18.81);close(r.draw,1.19);
 close(r.received,28.5);close(r.queued,6);close(r.exhaustLoss,5.7);close(r.extractionLoss,1.5);
 close(r.burned,30);close(r.available,7.8);close(r.minimumInitial,7.2);close(r.residual,0);
 close(fuelAccount({...input,delayDays:10}).minimumInitial,12.9);
 for(const delayDays of [0,5,30,40])for(const breedingRatio of [0,1.2,3])for(const exhaustRecovery of [0,.99,1]){
  const c={...input,delayDays,breedingRatio,exhaustRecovery},account=fuelAccount(c);close(account.residual,0);
  for(const days of [0,Math.min(delayDays,30),30])assert.ok(fuelAccount({...c,initialG:account.minimumInitial,days}).available>=-1e-10);
 }
 close(fuelAccount({...input,breedingRatio:3}).minimumInitial,5.95);
 close(fuelAccount({...input,days:2}).minimumInitial,2.38);
 assert.ok(fuelAccount({...input,initialG:0}).available<0,'An infeasible schedule must not be clipped into a plausible inventory.');
});

test('fuel account rejects invalid domains and numerical overflow',()=>{
 for(const c of [{burnFraction:0},{burnFraction:2},{exhaustRecovery:-1},{extractionEfficiency:2},{delayDays:-1},{days:Infinity},{initialG:NaN},{burnGDay:Number.MAX_VALUE,burnFraction:Number.MIN_VALUE}])
  assert.throws(()=>fuelAccount({...input,...c}),RangeError);
 close(fuelAccount({...input,burnGDay:0}).minimumInitial,0);
});

test('saved beam-cycle examples match the existing coupled solver and requirements reverse the feasible choice',()=>{
 const beam={...DEFAULT_FUSION_BEAM,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e22,targetColumnM2:1e22,exposureS:2,beamCurrentA:.001,beamAreaM2:.0001};
 for(const record of BEAM_PRACTICE_RECORDS){
  const r=simulateCoupledTarget(beam,{...DEFAULT_COUPLED_TARGET,depthCells:4,backingCells:2,samples:20,cooldownS:1,maxStepS:.1,replacementProbability:.6,pulseDuty:record.duty});
  close(r.final.cumulativeNeutrons,record.neutrons,1e-7);
  close(Math.max(...r.history.flatMap(s=>s.temperatureK)),record.temperatureK,1e-7);
  close(r.final.energy.incidentBeamJ,record.beamJ,1e-7);
  close(r.final.tritiumFraction.reduce((a,b)=>a+b,0)/4,record.remaining,1e-7);
  close(r.final.timeS,3);close(r.final.beamOnS,2*record.duty);
 }
 assert.deepEqual(BEAM_REQUIREMENTS.map(beamPracticeChoices),[['B'],['A'],[]]);
});

test('every hardware component has a decision record and unknown components remain unsupported',()=>{
 for(const [kind,components] of [['separator',separatorComponents],['fuel',FUEL_COMPONENTS],['fusion',fusionComponents]] as const){
  for(const component of components)assert.ok(componentDecision(component.id,kind),`${kind}/${component.id}`);
 }
 assert.equal(componentDecision('missing','fuel'),null);
});
