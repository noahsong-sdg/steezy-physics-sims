import {mkdirSync,rmSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
/** The release destination has one writer or snapshot reader at a time. */
export function acquireRelease(){
 const lock=resolve('.release-lock');
 try{mkdirSync(lock);}catch(error){throw new Error('Release output is in use. Retry after its owner exits.',{cause:error});}
 return ()=>rmSync(lock,{recursive:true});
}
/** @param {string} kind */
export function pageDirectory(kind){mkdirSync('.site',{recursive:true});return mkdtempSync(resolve('.site',kind+'-'));}
