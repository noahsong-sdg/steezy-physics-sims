# Native structural kernel

Use Rust for substantial new numerical kernels. Retain Python where solver interfaces, Blender, or independent checks require it. Retain TypeScript for the browser interface.

This crate computes the J2 material response and Q4 element assembly. J2 describes isotropic plastic flow. Q4 is a four-node quadrilateral element. The sparse equilibrium solve remains in SciPy. The Python implementation remains an independent reference.

## Build and check

Install Rust with rustup. Use the pinned toolchain. Docker is not required.

From the repository root, run:

```sh
~/.cargo/bin/cargo +1.100.1 test --locked --manifest-path scientific/rust-engineering/Cargo.toml
~/.cargo/bin/cargo +1.100.1 build --release --locked --manifest-path scientific/rust-engineering/Cargo.toml
python -m unittest discover -s scientific/reactor-engineering -p 'test_rust_assembly.py'
OMP_NUM_THREADS=1 python scripts/benchmark-rust-engineering.py output/fresh-rust-benchmark
```

Use Python with NumPy and SciPy. The complete engineering test set also requires OpenMC.

`PlasticStructure` uses Rust by default. Set `backend='python-reference'` to run the independent comparison. A missing or stale native library stops execution. Rebuild the library after source changes. The adapter compares embedded source bytes before execution. Each result records source and binary hashes.

## Memory boundary

The C interface requires aligned, valid, non-overlapping buffers. Python owns these buffers. The kernel rejects invalid material data and temperatures outside the yield table. It does not extrapolate.

The adapter reuses assembly buffers. Matrix and force views remain valid until the next call. Stress and plastic strain use separate copies. A failed solve preserves the accepted state.

## Migration boundary

This change preserves the existing material model. It does not add device validation or close the physical convergence gates. Retain the reference implementation until independent verification supports its removal.

Profile the thermal assembly and particle loops before the next migration. Move a complete numerical operation across the language boundary. Avoid one foreign-function call for each particle or quadrature point.
