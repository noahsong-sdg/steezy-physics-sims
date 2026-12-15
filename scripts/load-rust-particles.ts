import {readFileSync} from 'node:fs';
import {checkParticleBinary} from './rust-particle-plugin.mjs';
import {createRustCoulombKernel} from '../src/studies/marathon/worker/wasm/rust-coulomb.js';
import {createResidentParticles} from '../src/studies/marathon/worker/wasm/rust-resident.js';
export async function loadRustParticles(resident=false){
 const root=new URL('../scientific/rust-particles/',import.meta.url);
 const bytes=readFileSync(new URL('target/wasm32-unknown-unknown/release/mass_particles.wasm',root));
 const {source,binarySHA256}=await checkParticleBinary(new URL('..',import.meta.url).pathname,'scientific/rust-particles/target/wasm32-unknown-unknown/release/mass_particles.wasm');
 return (resident?createResidentParticles:createRustCoulombKernel)(bytes,source,binarySHA256);
}
