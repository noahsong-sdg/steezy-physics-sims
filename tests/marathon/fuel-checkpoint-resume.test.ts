import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelOperation} from '../../src/studies/marathon/centrifuge/fuel-operation.js';
import {sampleFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';

test('legacy histories without checkpoints retain samples and conservative continuation diagnostics',()=>{
 const r=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,durationS:.1});
 const options={cells:8,steps:256},history=simulateFuelOperation(r,{schemaVersion:1,events:[]},options);
 delete history.checkpoints;
 for(const s of history.snapshots)delete s.resolution;
 const cursor=history.snapshots[2].timeS,old=sampleFuelTransport(history,cursor);
 const resumed=simulateFuelOperation(r,{schemaVersion:1,events:[{timeS:cursor,currentA:0}]},options,{transport:history,timeS:cursor});
 assert.deepEqual(sampleFuelTransport(resumed,cursor).lightMass,old.lightMass);
 assert.ok(resumed.maxCellExponent>=history.maxCellExponent);
 assert.ok(resumed.maxCouplingIterations>=history.maxCouplingIterations);
});

test('branch diagnostics exclude the discarded future when checkpoints are available',()=>{
 const r=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,durationS:.1});
 const options={cells:8,steps:256},history=simulateFuelOperation(r,{schemaVersion:1,events:[]},options);
 const cursor=.1/256,at=sampleFuelTransport(history,cursor);
 assert.ok(history.maxCellExponent>at.resolution!.maxCellExponent);
 const ended=simulateFuelCentrifuge({...r.config,durationS:cursor});
 const resumed=simulateFuelOperation(ended,{schemaVersion:1,events:[{timeS:cursor,currentA:0}]},options,{transport:history,timeS:cursor});
 assert.equal(resumed.maxCellExponent,at.resolution!.maxCellExponent);
 assert.equal(resumed.maxCouplingIterations,at.resolution!.maxCouplingIterations);
 assert.ok(resumed.checkpoints!.every(s=>!('profiles' in s)&&!('lightCDF' in s)&&!('heavyCDF' in s)));
});

test('continuation rejects corrupted checkpoint resolution instead of losing qualification warnings',()=>{
 const r=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,durationS:.1});
 const options={cells:8,steps:16},history=simulateFuelOperation(r,{schemaVersion:1,events:[]},options);
 history.checkpoints!.at(-1)!.resolution!.maxCellExponent=NaN;
 assert.throws(()=>simulateFuelOperation(r,{schemaVersion:1,events:[]},options,{transport:history,timeS:.1}),RangeError);
});
