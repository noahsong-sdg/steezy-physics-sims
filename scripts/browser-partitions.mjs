import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

/** @typedef {{title:string,file:string,specs?:{title:string,file:string,tests:{projectName:string}[]}[],suites?:Suite[]}} Suite */
/**
 * Assign every current test once. Historical durations affect order, never membership.
 * @param {{suites:Suite[],errors?:unknown[]}} report
 * @param {Record<string,number>} seconds
 * @param {number} count
 */
export function partitionTests(report,seconds,count){
 if(!Number.isInteger(count)||count<1)throw new Error('Invalid partition count');
 if(report.errors?.length)throw new Error('Browser test discovery failed');
 /** @type {{key:string,seconds:number}[]} */
 const tests=[];
 /** @param {Suite} suite @param {string[]} titles */
 function visit(suite,titles=[]){
  const ancestors=suite.file&&suite.title===suite.file?titles:[...titles,suite.title];
  for(const spec of suite.specs??[])for(const test of spec.tests){
   const title=[...ancestors,spec.title];
   if(title.some(part=>part.includes(' › ')||part.includes('\n')))throw new Error('Ambiguous test-list title');
   const key=`[${test.projectName}] › ${spec.file} › ${title.join(' › ')}`;
   tests.push({key,seconds:seconds[key]??30});
  }
  for(const child of suite.suites??[])visit(child,ancestors);
 }
 for(const suite of report.suites)visit(suite);
 if(tests.length<count||new Set(tests.map(test=>test.key)).size!==tests.length)throw new Error('Empty or duplicate test inventory');
 const partitions=Array.from({length:count},()=>({seconds:0,tests:/** @type {string[]} */([])}));
 for(const test of tests.sort((a,b)=>b.seconds-a.seconds||a.key.localeCompare(b.key))){
  if(!Number.isFinite(test.seconds)||test.seconds<0)throw new Error('Invalid historical duration');
  const target=partitions.reduce((a,b)=>a.seconds<=b.seconds?a:b);
  target.tests.push(test.key);target.seconds+=test.seconds;
 }
 return partitions;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const count=Number(process.argv[2]),index=Number(process.argv[3]);
 if(!Number.isInteger(index)||index<1||index>count)throw new Error('Invalid partition index');
 /** @param {string[]} args */
 function discover(args=[]){
  const listing=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test','--list','--reporter=json',...args],{encoding:'utf8',maxBuffer:16*1024*1024});
  if(listing.status!==0)throw new Error(`Browser discovery failed: ${listing.stderr}`);
  return JSON.parse(listing.stdout);
 }
 const report=discover(),history=JSON.parse(readFileSync('ci/browser-durations.json','utf8'));
 const partitions=partitionTests(report,history.seconds,count);
 mkdirSync('browser-plan',{recursive:true});
 writeFileSync('browser-plan/partition-plan.json',JSON.stringify({historyRun:history.run,total:partitions.flatMap(p=>p.tests).length,partitions},null,2));
 writeFileSync('browser-plan/selected-tests.txt',partitions[index-1].tests.join('\n')+'\n');
 const selected=partitionTests(discover(['--test-list=browser-plan/selected-tests.txt']),{},1)[0].tests;
 if(JSON.stringify(selected.sort())!==JSON.stringify([...partitions[index-1].tests].sort()))throw new Error('Browser test-list does not match its partition');
 console.log(`Partition ${index}/${count}: ${partitions[index-1].tests.length} tests, ${partitions[index-1].seconds.toFixed(1)} historical seconds`);
}
