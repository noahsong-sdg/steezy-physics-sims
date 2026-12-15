import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {producingIdentity} from './worker-identity-plugin.mjs';
/** @param {string} [root] */
export function releaseSource(root=process.cwd()){
 /** @param {string[]} args */
 const git=args=>execFileSync('git',['-c','core.fsmonitor=false',...args],{cwd:root,encoding:'utf8'});
 const sourceRevision=git(['rev-parse','HEAD']).trim();
 const clean=git(['status','--porcelain','--untracked-files=all']).trim()==='';
 const files=git(['ls-files','-co','--exclude-standard','-z']).split('\0').filter(Boolean).map(file=>resolve(root,file)).filter(existsSync);
 return {sourceRevision,clean,producingCode:producingIdentity(root,files)};
}
/** @param {ReturnType<typeof releaseSource>} recorded @param {string} revision @param {string} [root] */
export function assertReleaseSource(recorded,revision,root=process.cwd()){
 const current=releaseSource(root);
 if(!current.clean||!recorded.clean||current.sourceRevision!==revision||recorded.sourceRevision!==revision||recorded.producingCode.sourceHash!==current.producingCode.sourceHash)throw new Error('Official release requires a clean, unchanged source tree matching its build receipt.');
}
