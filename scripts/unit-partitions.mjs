import {globSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

/** Historical weights affect scheduling, never the discovered test inventory.
 * @param {string[]} files @param {Record<string,number>} seconds @param {number} count
 */
export function partitionUnitFiles(files,seconds,count){
 if(!Number.isInteger(count)||count<1||files.length<count)throw new Error('Invalid unit partition count');
 if(new Set(files).size!==files.length)throw new Error('Duplicate unit test file');
 const tests=files.map(file=>({file,seconds:seconds[file]??1}));
 for(const test of tests)if(!Number.isFinite(test.seconds)||test.seconds<0)throw new Error(`Invalid historical duration: ${test.file}`);
 const partitions=Array.from({length:count},()=>({seconds:0,files:/** @type {string[]} */([])}));
 for(const test of tests.sort((a,b)=>b.seconds-a.seconds||a.file.localeCompare(b.file))){
  const target=partitions.reduce((a,b)=>a.seconds<b.seconds||a.seconds===b.seconds&&a.files.length<=b.files.length?a:b);
  target.files.push(test.file);target.seconds+=test.seconds;
 }
 return partitions;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const count=Number(process.argv[2]),index=Number(process.argv[3]);
 if(!Number.isInteger(index)||index<1||index>count)throw new Error('Invalid unit partition index');
 const files=globSync('tests/*.test.ts');
 const history=JSON.parse(readFileSync('ci/unit-durations.json','utf8'));
 const partitions=partitionUnitFiles(files,history.seconds,count),selected=partitions[index-1];
 console.log(`Unit partition ${index}/${count}: ${selected.files.length}/${files.length} files, ${selected.seconds.toFixed(1)} estimated seconds; history run ${history.run}`);
 for(const file of selected.files)console.log(`${file}: ${history.seconds[file]??1}s`);
 const result=spawnSync(process.execPath,['--import','tsx','--test','--test-concurrency=4',...selected.files],{stdio:'inherit'});
 if(result.error)throw result.error;
 process.exitCode=result.status??1;
}
