import test from 'node:test';
import assert from 'node:assert/strict';
import {Ajv} from 'ajv';
import schema from '../../schemas/scenario-v2-v3.schema.json' with {type:'json'};
import fixtures from '../../schemas/scenario-fixtures.json' with {type:'json'};
import validateGenerated from '../../src/studies/marathon/state/scenario-validator.js';
import {validateScenario} from '../../src/studies/marathon/state/scenario-state.ts';

test('shared schema preserves old setup links and rejects malformed current history',()=>{
 const validate=new Ajv({strict:true,strictNumbers:true}).compile(schema);
 const legacy={version:2,level:'1',controls:{field:.1}};
 const current={version:3,level:'2',controls:{'marathon-apparatus':'centrifuge','fuel-durationS':2},fuelRun:{initialCurrentA:.03,events:[{timeS:1,currentA:0}],mode:'transport',timeS:1}};
 for(const value of [legacy,current]){assert.equal(validate(value),true);assert.doesNotThrow(()=>validateScenario(value));}
 for(const value of [null,{...legacy,version:1},{...legacy,fuelRun:current.fuelRun},{...current,fuelRun:{...current.fuelRun,events:[{}]}},{...current,controls:{x:Infinity}},{...legacy,controls:{x:'x'.repeat(161)}}])assert.equal(validate(value),false);
 // Shape is necessary, but ordered events and supported control IDs remain domain checks.
 const invalid={...current,fuelRun:{...current.fuelRun,events:[{timeS:1,currentA:0},{timeS:.5,currentA:.03}]}};
 assert.equal(validate(invalid),true);assert.throws(()=>validateScenario(invalid));
});

test('TypeScript admits the same durable fixtures as Python',()=>{
 const validate=new Ajv({strict:true,strictNumbers:true}).compile(schema);
 for(const fixture of fixtures){assert.equal(validate(fixture.value),fixture.valid,fixture.name);assert.equal(validateGenerated(fixture.value),fixture.valid,fixture.name);}
});

test('direct JavaScript admission preserves JSON boundaries and UTF-16 limits',()=>{
 const legacy={version:2,level:'1',controls:{field:.1}};
 const current={version:3,level:'2',controls:{'marathon-apparatus':'centrifuge','fuel-durationS':2},fuelRun:{initialCurrentA:.03,events:[{timeS:1,currentA:0}],mode:'transport',timeS:1}};
 for(const text of ['😀'.repeat(80),'😀'.repeat(79)+'ab','\ud800'.repeat(160),'\udc00'.repeat(160)])assert.doesNotThrow(()=>validateScenario({...legacy,controls:{field:text}}));
 for(const text of ['😀'.repeat(81),'😀'.repeat(80)+'a','\ud800'.repeat(161),'\udc00'.repeat(161)])assert.throws(()=>validateScenario({...legacy,controls:{field:text}}));
 for(const fuelRun of [null,undefined])assert.throws(()=>validateScenario({...legacy,fuelRun}));
 for(const controls of [null,undefined,{field:null},{field:undefined},{unknown:1},JSON.parse('{"__proto__":1}'),{constructor:1}])assert.throws(()=>validateScenario({...legacy,controls}));
 assert.doesNotThrow(()=>validateScenario({...legacy,controls:Object.assign(Object.create({unknown:null,field:Infinity}),{voltage:1})}));
 for(const value of [Object.assign(Object.create(legacy),{}),{...legacy,extra:undefined},{...current,fuelRun:{...current.fuelRun,extra:undefined}},{...current,fuelRun:{...current.fuelRun,events:[{timeS:1,currentA:0,extra:undefined}]}}])assert.throws(()=>validateScenario(value));
 assert.doesNotThrow(()=>validateScenario(Object.defineProperty({...legacy},'fuelRun',{value:undefined})));
 for(const value of [{...current,fuelRun:Object.create(current.fuelRun)},{...current,fuelRun:{...current.fuelRun,events:[Object.create({timeS:1,currentA:0})]}}])assert.throws(()=>validateScenario(value));
 assert.doesNotThrow(()=>validateScenario(Object.assign(Object.create({fuelRun:null,extra:1}),legacy)));
 const hidden={...legacy};Object.defineProperty(hidden,'version',{enumerable:false});assert.throws(()=>validateScenario(hidden));
 for(const n of [NaN,Infinity,-Infinity]){
  for(const value of [{...legacy,controls:{field:n}},{...current,fuelRun:{...current.fuelRun,initialCurrentA:n}},{...current,fuelRun:{...current.fuelRun,timeS:n}},{...current,fuelRun:{...current.fuelRun,events:[{timeS:n,currentA:0}]}},{...current,fuelRun:{...current.fuelRun,events:[{timeS:1,currentA:n}]}}])assert.throws(()=>validateScenario(value));
 }
 assert.doesNotThrow(()=>validateScenario(legacy));assert.doesNotThrow(()=>validateScenario(current));
});


test('checked-in standalone validator is fresh and has no runtime compiler dependency',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {scenarioValidatorSources}=await import('../../scripts/generate-scenario-validator.mjs');
 const {source,declaration}=await scenarioValidatorSources();
 assert.equal(await readFile(new URL('../../src/studies/marathon/state/scenario-validator.js',import.meta.url),'utf8'),source);
 assert.equal(await readFile(new URL('../../src/studies/marathon/state/scenario-validator.d.ts',import.meta.url),'utf8'),declaration);
 assert.doesNotMatch(source,/require\(|from ['"]ajv/);
});
