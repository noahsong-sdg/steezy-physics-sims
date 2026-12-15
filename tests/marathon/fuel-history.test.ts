import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelTransport,sampleFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
import {fuelHistoryCurve} from '../../src/studies/marathon/centrifuge/fuel-history.js';

test('revealed energy and speed reconstruct conserved state between knots, including changing inertia',()=>{
 const rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:.06,lightFraction:.5});
 const model=simulateFuelTransport(rotor,{cells:16,steps:32});
 // Deliberately coarse retained history makes a derived-value interpolation error observable.
 model.checkpoints=[model.snapshots[0],model.snapshots.at(-1)!];
 const [a,b]=model.checkpoints,time=b.timeS*.37,sample=sampleFuelTransport(model,time);
 const li=a.ionAngularMomentumKgM2S*.63+b.ionAngularMomentumKgM2S*.37;
 const ln=a.neutralAngularMomentumKgM2S*.63+b.neutralAngularMomentumKgM2S*.37;
 const expected=.5*(li*li/model.mechanics.ii+ln*ln/sample.neutralInertiaKgM2);
 assert.ok(Math.abs(a.neutralInertiaKgM2/b.neutralInertiaKgM2-1)>1e-5);
 assert.ok(Math.abs(expected-b.energy.kineticJ*.37)>1e-8*expected);
 const curve=fuelHistoryCurve(model,model.checkpoints,'Kinetic energy','Energy (J)',s=>s.energy.kineticJ);
 assert.ok(Math.abs(curve.sampleAt!(time)!-expected)<=4*Number.EPSILON*expected);
 const speed=fuelHistoryCurve(model,model.checkpoints,'Neutrals','Speed (m/s)',s=>s.neutralRadS*model.radiusM);
 assert.ok(Math.abs(speed.sampleAt!(time)!-ln/sample.neutralInertiaKgM2*model.radiusM)<=4*Number.EPSILON*Math.abs(speed.sampleAt!(time)!));
 assert.deepEqual(curve.y,[a.energy.kineticJ,b.energy.kineticJ]);
});

test('each pinned/current curve owns its canonical sampler and undefined ordinates stay undefined',()=>{
 const run=(currentA:number)=>simulateFuelTransport(simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA}),{cells:8,steps:8});
 const a=run(.02),b=run(.06),time=.037;
 const ca=fuelHistoryCurve(a,a.snapshots,'A','Energy (J)',s=>s.energy.kineticJ);
 const cb=fuelHistoryCurve(b,b.snapshots,'B','Energy (J)',s=>s.energy.kineticJ);
 assert.equal(ca.sampleAt!(time),sampleFuelTransport(a,time).energy.kineticJ);
 assert.equal(cb.sampleAt!(time),sampleFuelTransport(b,time).energy.kineticJ);
 assert.notEqual(ca.sampleAt!(time),cb.sampleAt!(time));
 const undefinedCurve=fuelHistoryCurve(a,a.snapshots,'Empty cut','Purity',()=>null);
 assert.ok(undefinedCurve.y.every(value=>value===null));assert.equal(undefinedCurve.sampleAt!(time),null);
});
