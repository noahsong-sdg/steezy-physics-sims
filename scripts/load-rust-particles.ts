import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRustCoulombKernel} from '../src/rust-coulomb.js';
export async function loadRustParticles(){
 const root=new URL('../scientific/rust-particles/',import.meta.url);
 const bytes=readFileSync(new URL('target/wasm32-unknown-unknown/release/mass_particles.wasm',root));
 const source=['src/lib.rs','Cargo.toml','rust-toolchain.toml'].map(p=>readFileSync(new URL(p,root),'utf8')).join('');
 return createRustCoulombKernel(bytes,source,createHash('sha256').update(bytes).digest('hex'));
}
