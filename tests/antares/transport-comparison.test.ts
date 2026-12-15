import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSicTransport} from '../../src/studies/antares/antares-transport.js';
import {comparisonRecord,transportComparisonScale} from '../../src/studies/antares/antares-transport-comparison.js';
const load=(name='antares-sic-transport.json')=>readSicTransport(JSON.parse(readFileSync(antaresRecordPath(`${name}`),'utf8')));
function linearProfile(length:number,slope:number){
 const data=load();data.parameters.box_lengths_A[2]=length;
 for(const row of data.analysis.result.mean_profile)row[3]=1400+slope*row[1]*length;
 for(const branch of data.analysis.result.branches)branch.slope_K_per_A=slope;
 return comparisonRecord(data,`Length ${length}`,'/data/example.json');
}
test('equal physical gradients have equal displayed slopes across different cell lengths',()=>{
 const short=linearProfile(50,2),long=linearProfile(100,2),scale=transportComparisonScale([short,long]);
 assert.equal(scale.length,100);
 const displayedSlope=(record:typeof short)=>{
  const [a,b]=record.values;
  return (scale.y(b[1])-scale.y(a[1]))/(scale.x(b[0])-scale.x(a[0]));
 };
 assert.ok(Math.abs(displayedSlope(short)-displayedSlope(long))<1e-10);
 assert.ok(scale.x(50)<scale.x(100));
 const steep=linearProfile(50,4),shared=transportComparisonScale([short,steep]);
 const rise=(record:typeof short)=>shared.y(record.values[1][1])-shared.y(record.values[0][1]);
 assert.ok(Math.abs(rise(steep)/rise(short)-2)<1e-10);
});
test('a kept full-average record owns its parameter and provenance snapshot',()=>{
 const data=load(),kept=comparisonRecord(data,'30 ps','/data/antares-sic-transport.json');
 data.parameters.box_lengths_A[2]=1;data.parameters.random_seeds.hot=1;data.sourceSha256['input.lmp']='changed';
 assert.notEqual(kept.parameters.box_lengths_A[2],1);assert.notEqual(kept.parameters.random_seeds.hot,1);
 assert.notEqual(kept.sourceSha256['input.lmp'],'changed');
 assert.ok(Math.abs(kept.durationPs-30)<1e-10);assert.equal(kept.values.length,24);
});

function antaresRecordPath(name:string){const shipped=new URL(`../../web-assets/data/${name}`,import.meta.url);return existsSync(shipped)?shipped:new URL(`../fixtures/antares/${name}`,import.meta.url);}
