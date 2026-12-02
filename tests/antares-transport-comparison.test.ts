import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {readSicTransport} from '../src/apps/antares/antares-transport.js';
import {comparisonRecord,transportComparisonScale,mountTransportComparison} from '../src/apps/antares/antares-transport-comparison.js';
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
test('loading and failed records cannot appear as the current comparison',()=>{
 const dom=new JSDOM('<main></main>'),doc=dom.window.document,ui=mountTransportComparison(doc.querySelector('main')!);
 const get=<T extends HTMLElement>(id:string)=>doc.getElementById(id) as T;
 const first=load(),second=load('antares-sic-transport-l24.json');
 second.parameters.random_seeds={cold:25,hot:24,velocity:23};
 ui.ready(first,'12 cells / 30 ps','/data/first.json');get('transport-keep-profile').click();
 ui.loading();assert.equal(get('transport-comparison-result').hidden,true);
 assert.equal(get<HTMLButtonElement>('transport-keep-profile').disabled,true);
 assert.match(get('transport-comparison-status').textContent!,/Loading.*Kept: 12 cells/);
 ui.failed();assert.equal(get('transport-comparison-result').hidden,true);
 assert.match(get('transport-comparison-status').textContent!,/could not be loaded.*No comparison/);
 ui.ready(second,'24 cells / 30 ps','/data/second.json');assert.equal(get('transport-comparison-result').hidden,false);
 const parameters=get('transport-comparison-parameters');
 assert.match(parameters.textContent!,/864/);assert.match(parameters.textContent!,/1728/);
 assert.match(parameters.textContent!,/23 \/ 24 \/ 25/);
 assert.match(parameters.textContent!,new RegExp(first.run));assert.match(parameters.textContent!,new RegExp(second.run));
 assert.deepEqual([...parameters.querySelectorAll('a')].map(link=>link.getAttribute('href')),['/data/first.json','/data/second.json']);
 ui.failed();get('transport-clear-profile').click();
 assert.doesNotMatch(get('transport-comparison-status').textContent!,/Kept:/);
 assert.equal(get<HTMLButtonElement>('transport-clear-profile').disabled,true);dom.window.close();
});

function antaresRecordPath(name:string){const shipped=new URL(`../web-assets/data/${name}`,import.meta.url);return existsSync(shipped)?shipped:new URL(`./fixtures/antares/${name}`,import.meta.url);}
