import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {simulateDoublewell,type DoublewellConfig} from '../src/doublewell-dynamics.js';
import {loadRustParticles} from './load-rust-particles.js';
const [input,output,backend='typescript-reference']=process.argv.slice(2);
if(!input||!output||!['rust','rust-resident','typescript-reference'].includes(backend))throw new Error('Supply input JSON, a fresh output path, and rust, rust-resident, or typescript-reference.');
const bytes=readFileSync(input),config=JSON.parse(bytes.toString()) as DoublewellConfig;
const kernel=backend!=='typescript-reference'?await loadRustParticles(backend==='rust-resident'):undefined;
try{
 const result=simulateDoublewell(config,'research',kernel);
 const paths=[...readdirSync('src').filter(p=>p.endsWith('.ts')).map(p=>'src/'+p),'scripts/run-rust-particles.ts','scripts/load-rust-particles.ts',
  'scientific/rust-particles/src/lib.rs','scientific/rust-particles/src/resident.rs','scientific/rust-particles/src/cell.rs','scientific/rust-particles/src/partition.rs','scientific/rust-particles/src/moments.rs','scientific/rust-particles/src/random.rs','scientific/rust-particles/src/regime.rs','scientific/rust-particles/src/contact.rs','scientific/rust-particles/src/contact_poly.rs','scientific/rust-particles/Cargo.toml','scientific/rust-particles/Cargo.lock','scientific/rust-particles/rust-toolchain.toml'];
 writeFileSync(output,JSON.stringify({qualified:false,collisionBackend:kernel?.provenance??{backend:'typescript-reference'},inputSHA256:createHash('sha256').update(bytes).digest('hex'),
  sourceSHA256:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),result})+'\n',{flag:'wx'});
}finally{kernel?.dispose();}
