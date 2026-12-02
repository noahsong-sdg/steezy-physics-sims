import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, chmodSync } from 'node:fs';
import { checkParticleBinary, particleBinaryFile } from './rust-particle-plugin.mjs';
const run = spawnSync(
  'cargo',
  [
    '+1.100.1',
    'build',
    '--release',
    '--locked',
    '--target',
    'wasm32-unknown-unknown',
    '--manifest-path',
    'scientific/rust-particles/Cargo.toml',
  ],
  { stdio: 'inherit' },
);
if (run.status !== 0)
  throw new Error(
    'The particle build failed. Install Rust 1.100.1 and its wasm32-unknown-unknown target.',
  );
mkdirSync('scientific/rust-particles/browser', { recursive: true });
copyFileSync(
  'scientific/rust-particles/target/wasm32-unknown-unknown/release/mass_particles.wasm',
  particleBinaryFile,
);
chmodSync(particleBinaryFile, 0o644);
await checkParticleBinary(process.cwd());
