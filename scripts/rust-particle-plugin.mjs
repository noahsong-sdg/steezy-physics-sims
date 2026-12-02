import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
export const particleSourceFiles = [
  'src/lib.rs',
  'src/axisymmetric_nanbu.rs',
  'src/coupled_target.rs',
  'src/fuel_transport.rs',
  'src/resident.rs',
  'src/cell.rs',
  'src/partition.rs',
  'src/moments.rs',
  'src/random.rs',
  'src/regime.rs',
  'src/contact.rs',
  'src/contact_poly.rs',
  'Cargo.toml',
  'rust-toolchain.toml',
].map((p) => 'scientific/rust-particles/' + p);
export const particleBinaryFile = 'scientific/rust-particles/browser/mass_particles.wasm';
/** Check the retained artifact before an offline browser build. @param {string} root */
export async function checkParticleBinary(root) {
  const source = particleSourceFiles.map((p) => readFileSync(resolve(root, p), 'utf8')).join('');
  const bytes = readFileSync(resolve(root, particleBinaryFile)),
    { instance } = await WebAssembly.instantiate(bytes, {});
  const e =
    /** @type {{memory:WebAssembly.Memory;mass_particles_sources_ptr:()=>number;mass_particles_sources_len:()=>number}} */ (
      instance.exports
    );
  const embedded = new TextDecoder().decode(
    new Uint8Array(e.memory.buffer, e.mass_particles_sources_ptr(), e.mass_particles_sources_len()),
  );
  if (embedded !== source)
    throw new Error('The browser particle module is stale. Run npm run build:particles.');
  return { source, binarySHA256: createHash('sha256').update(bytes).digest('hex') };
}
/** @param {string} root @returns {import('vite').Plugin} */
export function rustParticlePlugin(root) {
  const id = '\0virtual:rust-particles';
  return {
    name: 'rust-particles',
    async buildStart() {
      for (const p of [...particleSourceFiles, particleBinaryFile])
        this.addWatchFile(resolve(root, p));
      await checkParticleBinary(root);
    },
    resolveId(name) {
      if (name === 'virtual:rust-particles') return id;
    },
    async load(name) {
      if (name === id) {
        const manifest = await checkParticleBinary(root);
        return `export const source=${JSON.stringify(manifest.source)};export const binarySHA256=${JSON.stringify(manifest.binarySHA256)};`;
      }
    },
  };
}
