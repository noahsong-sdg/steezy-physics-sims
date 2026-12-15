import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,existsSync,lstatSync,mkdirSync,renameSync,writeFileSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateStudyData} from './study-data.js';

export type Study='smes'|'xlight';
export interface Edition {edition:string;manifestSha256:string}
export interface StudyManifest {
 schema:1;study:Study;edition:string;kind:'model-export'|'historical-public-edition';
 qualification:'software-consistency-only';
 producer:{revision:string;sources:Record<string,string>};
 files:Record<string,{sha256:string;bytes:number}>;units:Record<string,string>;
}
const names:Record<Study,readonly string[]>={smes:['public-study.json'],xlight:['explorer_results.json','optics_results.json','presentation_results.json','xlight_results.json']};
const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const sha=/^[a-f0-9]{64}$/;
/** Reviewed manifest identity is supplied separately; a self-consistent bundle is not approval. */
export function admitStudy(directory:string,study:Study,approved:Edition){
 if(!lstatSync(join(directory,'manifest.json')).isFile())throw new Error('Public study manifest must be a regular file');
 const manifestBytes=readFileSync(join(directory,'manifest.json'));
 if(!approved||typeof approved.edition!=='string'||!sha.test(approved.manifestSha256)||digest(manifestBytes)!==approved.manifestSha256)throw new Error('Unapproved public study manifest');
 const manifest=JSON.parse(manifestBytes.toString()) as StudyManifest;
 if(manifest.schema!==1||manifest.study!==study||manifest.edition!==approved.edition||manifest.qualification!=='software-consistency-only'||
  manifest.kind!==(study==='smes'?'historical-public-edition':'model-export'))throw new Error('Invalid public study edition');
 if(!/^[a-f0-9]{40}$/.test(manifest.producer?.revision)||!manifest.producer.sources||!Object.keys(manifest.producer.sources).length||
  Object.entries(manifest.producer.sources).some(([name,hash])=>!safeName(name)||!sha.test(hash)))throw new Error('Invalid public producer identity');
 if(!manifest.units||!Object.keys(manifest.units).length||Object.values(manifest.units).some(unit=>typeof unit!=='string'||!unit))throw new Error('Missing public study units');
 if(Object.keys(manifest.files??{}).sort().join()!==[...names[study]].sort().join())throw new Error('Unexpected public study file inventory');
 const files=new Map<string,Buffer>();
 for(const name of names[study]){
  const path=join(directory,name),expected=manifest.files[name];
  if(!lstatSync(path).isFile())throw new Error(`Public study asset must be a regular file: ${name}`);
  const bytes=readFileSync(path);
  if(!expected||!sha.test(expected.sha256)||expected.bytes!==bytes.length||digest(bytes)!==expected.sha256)throw new Error(`Changed public study asset: ${name}`);
  JSON.parse(bytes.toString());
  files.set(name,bytes);
 }
 validateStudyData(study,files,manifest);
 return {manifest,manifestBytes,files};
}
function safeName(name:string){return /^[A-Za-z0-9._/-]+$/.test(name)&&!name.startsWith('/')&&!name.includes('\\')&&!name.split('/').some(part=>!part||part==='.'||part==='..');}
export function checkPublicStudies(root:string,assetRoot=join(root,'web-assets')){
 const approved=JSON.parse(readFileSync(join(root,'public-study-editions.json'),'utf8')) as Record<Study,Edition>;
 if(!lstatSync(assetRoot).isDirectory())throw new Error('Public asset root must be source-owned');
 for(const study of ['smes','xlight'] as const){
  const directory=join(assetRoot,study);
  if(!lstatSync(directory).isDirectory())throw new Error(`Public study directory must be source-owned: ${study}`);
  const allowed=[...names[study],'manifest.json',...(study==='smes'?['hero_top.jpg','still_10.jpg','still_25.jpg']:[])].sort();
  if(readdirSync(directory).sort().join()!==allowed.join()||allowed.some(name=>!lstatSync(join(directory,name)).isFile()))throw new Error(`Unexpected public directory contents: ${study}`);
  admitStudy(directory,study,approved[study]);
 }
}
/** All source bytes are admitted before replacing fixed public assets; manifest publishes last. */
export function importPublicStudy(root:string,directory:string,study:Study){
 const approved=JSON.parse(readFileSync(join(root,'public-study-editions.json'),'utf8')) as Record<Study,Edition>;
 const admitted=admitStudy(directory,study,approved[study]);
 const target=join(root,'web-assets',study);
 if(lstatSync(join(root,'web-assets')).isSymbolicLink()||(existsSync(target)&&lstatSync(target).isSymbolicLink()))throw new Error('Public study destination must be source-owned');
 mkdirSync(target,{recursive:true});
 const staged:string[]=[];
 try{
  for(const [name,bytes]of [...admitted.files,['manifest.json',admitted.manifestBytes] as const]){
   const temporary=join(target,`.${name}.${process.pid}.tmp`);
   writeFileSync(temporary,bytes,{flag:'wx'});staged.push(temporary);
  }
  let index=0;
  for(const name of [...admitted.files.keys(),'manifest.json'])renameSync(staged[index++]!,join(target,name));
 }finally{for(const path of staged)rmSync(path,{force:true});}
}
const invoked=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(invoked){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 if(process.argv[2]==='check')checkPublicStudies(root);
 else if(process.argv[2]==='import'&&(process.argv[3]==='smes'||process.argv[3]==='xlight')&&process.argv[4])importPublicStudy(root,resolve(process.argv[4]),process.argv[3]);
 else throw new Error('Usage: node --import tsx scripts/public-study.ts check | import <smes|xlight> <bundle-directory>');
}
