/** Export an existing accepted UI run, or calculate the retained source scenario. */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {DEFAULT_COUPLED_TARGET,simulateCoupledTarget} from '../src/coupled-target.js';
import {renderedRun} from '../src/rendered-run.js';
import {producingCode} from '../src/producing-code.js';

const [input,output]=process.argv.slice(2);
if(!input||!output||existsSync(output))throw new Error('Supply an input JSON and a fresh output JSON.');
const bytes=readFileSync(input),data=JSON.parse(bytes.toString());
const source=data.source??data.beam;
if(!source)throw new Error('Supply an exported target run or a frozen beam/target source.');
const result=data.history?data:simulateCoupledTarget(source,{...DEFAULT_COUPLED_TARGET,...data.target,backingCells:64,samples:160});
const exportData={...renderedRun(source,result),producingCode:producingCode(result.producingCode),calculationMode:data.history?'retained completed run':'new app scenario',inputSHA256:createHash('sha256').update(bytes).digest('hex'),
 conversionCodeSHA256:Object.fromEntries(['src/coupled-target.ts','src/reactor-motion.ts','src/rendered-run.ts','src/run-playback.ts'].map(path=>[path,createHash('sha256').update(readFileSync(path)).digest('hex')]))};
mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(exportData,null,2)+'\n');
console.log(`Exported ${exportData.frames.length} frames; ${exportData.physicalDurationS} physical seconds.`);
