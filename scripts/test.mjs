import {globSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=resolve(import.meta.dirname,'..');
/** The product suite includes every study and shared test, independent of directory depth.
 * Native parity and network integration keep their existing separate workflow commands.
 * @param {string} [directory]
 */
export function testFiles(directory=root){
 return globSync('tests/**/*.test.ts',{cwd:directory,exclude:['tests/native/**','tests/integration/**','tests/fixtures/**','tests/helpers/**','tests/types/**']}).sort();
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--list')console.log(testFiles().join('\n'));
 else{
  const files=args.some(arg=>arg.endsWith('.test.ts'))?[]:testFiles();
  const result=spawnSync(process.execPath,['--import','tsx','--test',...args,...files],{cwd:root,stdio:'inherit'});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
 }
}
