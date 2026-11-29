// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- Include ambient virtual-module types in the isolated worker contract check.
/// <reference path="./rust-particles-env.d.ts" />
import binaryURL from '../scientific/rust-particles/browser/mass_particles.wasm?url';
import {source,binarySHA256} from 'virtual:rust-particles';
import {createResidentParticles} from './rust-resident.js';
/** Loading errors retain their error state. They do not select another solver. */
export async function loadBrowserParticles(){
 const response=await fetch(binaryURL);
 if(!response.ok)throw new Error(`The particle module could not load (HTTP ${response.status}).`);
 const bytes=await response.arrayBuffer(),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==binarySHA256)throw new Error('The particle module failed its binary integrity check.');
 return createResidentParticles(new Uint8Array(bytes),source,binarySHA256);
}
