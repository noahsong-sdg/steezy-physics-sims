import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRustCoulombKernel } from '../src/rust-coulomb.js';
import { createResidentParticles } from '../src/rust-resident.js';
export async function loadRustParticles(resident = false) {
  const root = new URL('../scientific/rust-particles/', import.meta.url);
  const bytes = readFileSync(
    new URL('target/wasm32-unknown-unknown/release/mass_particles.wasm', root),
  );
  const source = [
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
  ]
    .map((p) => readFileSync(new URL(p, root), 'utf8'))
    .join('');
  return (resident ? createResidentParticles : createRustCoulombKernel)(
    bytes,
    source,
    createHash('sha256').update(bytes).digest('hex'),
  );
}
