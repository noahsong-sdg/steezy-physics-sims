import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {DEFAULT_COUPLED_TARGET,simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';
import {ionSpeedMS,motionPopulation,neutronDirection,reactionDepthQuantile,sourceMotionState,targetMotionState} from '../../src/studies/marathon/view/reactor-motion.js';

test('beam visuals follow calculated current, energy, loading and stopping without inventing fusion events',()=>{
 const initial=sourceMotionState(simulateFusionBeam(DEFAULT_FUSION_BEAM))!;
 assert.ok(ionSpeedMS(initial)>3e6&&ionSpeedMS(initial)<3.2e6);
 const faster=sourceMotionState(simulateFusionBeam({...DEFAULT_FUSION_BEAM,beamEnergyKeV:400}))!;
 assert.equal(ionSpeedMS(faster)/ionSpeedMS(initial),2);
 const off=sourceMotionState(simulateFusionBeam({...DEFAULT_FUSION_BEAM,beamCurrentA:0}))!;
 assert.equal(off.particleRateS,0);assert.equal(off.neutronRateS,0);assert.equal(off.depositedPowerW,0);assert.equal(off.neutronEnergyMeV,null);
 const noT=sourceMotionState(simulateFusionBeam({...DEFAULT_FUSION_BEAM,targetColumnM2:0}))!;
 assert.equal(noT.neutronRateS,0);assert.ok(noT.depositedPowerW>0);assert.equal(noT.particleRateS,initial.particleRateS);
 assert.equal(sourceMotionState(null),null);assert.deepEqual(initial.temperatureK,[],'initial source does not predict temperatures');
 assert.equal(initial.reactionDepthCDF?.at(0)?.cumulativeFraction,0);assert.equal(initial.reactionDepthCDF?.at(-1)?.cumulativeFraction,1);
 for(const rate of [0,1,1e12,1e20])assert.ok(motionPopulation(rate,1e11,64)<=64);
 assert.equal(motionPopulation(0,1e11,64),0);assert.ok(motionPopulation(1e10,1e11,64)<motionPopulation(1e12,1e11,64));
});

test('reaction sites invert the solver cumulative depth profile instead of flashing on one plane',()=>{
 const cdf=[{depthFraction:0,cumulativeFraction:0},{depthFraction:.25,cumulativeFraction:.8},{depthFraction:1,cumulativeFraction:1}];
 assert.ok(Math.abs(reactionDepthQuantile(cdf,.4)-.125)<1e-12);
 assert.ok(Math.abs(reactionDepthQuantile(cdf,.9)-.625)<1e-12);
 assert.equal(reactionDepthQuantile(null,.5),0);
});

test('neutron directions cover solid angle without an artificial forward beam',()=>{
 const directions=Array.from({length:64},(_,i)=>neutronDirection(i,64));
 for(const d of directions)assert.ok(Math.abs(Math.hypot(...d)-1)<1e-14);
 for(let axis=0;axis<3;axis++){
  assert.ok(Math.abs(directions.reduce((s,d)=>s+d[axis],0)/64)<.005);
  assert.ok(Math.abs(directions.reduce((s,d)=>s+d[axis]**2,0)/64-1/3)<.005);
 }
});

function selectedTarget(){
 const source={...DEFAULT_FUSION_BEAM,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e22,beamCurrentA:0,exposureS:.01};
 const config={...DEFAULT_COUPLED_TARGET,depthCells:2,backingCells:2,cooldownS:0,samples:10,contactResistanceM2KPerW:.001};
 const result=simulateCoupledTarget(source,config),state={...result.history[0],temperatureK:[700,600,450,400]};
 return {source,result,state};
}
test('selected thermal arrows reproduce Fourier/contact/Robin fluxes, including cooling after beam shutoff',()=>{
 const snapshot=selectedTarget(),s=targetMotionState(snapshot),c=snapshot.result.config;
 assert.equal(s.particleRateS,0);assert.equal(s.neutronRateS,0);assert.ok(s.heatFacesWM2.at(-1)!>0);
 const filmHalf=c.filmThicknessM/2/(2*c.filmConductivityWMK),firstBackHalf=c.backingThicknessM/4/(2*c.backingConductivityWMK),lastBackHalf=3*c.backingThicknessM/4/(2*c.backingConductivityWMK);
 assert.equal(s.heatFacesWM2[0],0,'front thermal boundary is insulated');
 assert.ok(Math.abs(s.heatFacesWM2[1]-(700-600)/(2*filmHalf))<1e-5);
 assert.ok(Math.abs(s.heatFacesWM2[2]-(600-450)/(filmHalf+c.contactResistanceM2KPerW+firstBackHalf))<1e-8);
 assert.ok(Math.abs(s.heatFacesWM2.at(-1)!-(400-c.coolantK)/(lastBackHalf+1/c.backHeatTransferWM2K))<1e-8);
 snapshot.state.temperatureK=[200,210,220,230];assert.ok(targetMotionState(snapshot).heatFacesWM2.at(-1)!<0,'hot coolant heats the target');
 snapshot.result.config.backHeatTransferWM2K=0;assert.ok(targetMotionState(snapshot).heatFacesWM2.at(-1)===0,'adiabatic back has no coolant heat');
});

