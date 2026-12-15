import {rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(import.meta.dirname,'..');

/** Remove legacy browser-test reports; active owned .site directories are preserved; rmSync unlinks symlinks.
 * @param {string} [directory]
 */
export function clean(directory=root){
 for(const name of ['playwright-report','test-results']){
  rmSync(resolve(directory,name),{recursive:true,force:true});
 }
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)clean();
