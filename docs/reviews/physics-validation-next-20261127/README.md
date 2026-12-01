# Benchmark discrepancies, plasticity and delayed heating

Historical report. The photon ratios below use the superseded bin alignment.
See [the corrected follow-up](../physics-validation-followup-20261127/README.md).

Date: 2026-11-27. Status: offline numerical work. No new app integration or physical qualification.
Machine records and logs: `output/physics-validation-next/`.

## What changed and why

**OKTAVIAN cutoff.** The MCNP decks specify `cut:n j 1e-3 0.01`; the translation omitted the 1 keV neutron cutoff. In simple terms, it followed slow neutrons that the reference calculation stopped. `published.py` now reads the energy cutoff from each deck. This preserves the published problem rather than fitting a correction to measured spectra. A regression test checks the exported setting. The MCNP weight cutoff and OpenMC roulette controls are not asserted equivalent.

Paired 400,000-history, seed-202 runs isolate the energy-cutoff change:

| Element | Median neutron C/E, before → after | Median photon C/E, before → after |
| --- | --- | --- |
| Cu | 1.11609 → 1.11609 | 1.47621 → 1.46669 |
| Cr | 1.09703 → 1.09703 | 1.08870 → 1.08836 |

The cutoff is a real translation defect, but it does **not** explain the discrepancy. Material compositions, source normalization, and scoring units were checked in the prior campaign. Remaining investigations include response/resolution treatment and evaluated-data differences. Neither is established as the cause. Experimental CSV error semantics remain unresolved; these ratios are descriptive, not acceptance statistics. Records: `cutoff-comparison-{cu,cr}.json`.

One chromium run completed transport but failed during MPI finalization. A fresh run with `FI_PROVIDER=tcp` completed. Do not reinterpret the failed process as a successful run because it left a statepoint.

**Direct stainless steel.** Chromium alone cannot validate an alloy containing iron, nickel and other constituents. The new `fng_steel.py` uses the measured AISI316 composition, density, block dimensions, correlated source law, detector depths and Al27(n,alpha)/Fe56(n,p) measurements from [IAEA INDC(NDS)-315](https://nds.iaea.org/records/bwg80-1rc86), DOI 10.61092/iaea.4n5b-0mb1. The PDF is archived locally as `indc-nds-0315.pdf`; its published MD5 is `b09e2cea5e0556a7f9103f6f1d09c30c`. Printed source-interpolation and measurement pages were rendered and visually checked.

The pilot is a direct alloy comparison, **not completed validation**. Full target plumbing, accelerator structures, supports and room are omitted. Virtual detector responses omit foil perturbation. ENDF/B-VII.1 responses replace the original IRDF90 responses. Capture benchmarks are excluded because room return matters. The printed source has a reversed interpolation distance and an upper sampling interval extending beyond the stated beam energy; literal and intended interpretations must be compared, not silently conflated.

The first 100,000-history analog run produced empty deep-detector bins. A million-history weight-window run produces nonzero scores throughout, but deep-detector relative standard errors remain about 14–28%. It is not converged to experimental precision. A separate 100,000-history source-bank run checks sampling sensitivity. The threshold-only variance-reduction pilot stops neutrons below 1 MeV; code verifies that neither response is nonzero there. This cutoff is unsuitable for a capture benchmark. See `fng-steel-comparison.png` and the per-run manifests.

A geometry overlap was caused by in-place modification of an OpenMC intersection shared by the block and detector-excluded steel region. The outer void then included detector volumes. Constructing a new intersection keeps the block boundary intact. This fixes ownership at its source; a regression test checks unique cell membership inside and outside the detectors.

The library represents natural carbon as `C0`; generic element expansion initially requested unavailable `C12`. The model now explicitly uses the supplied natural-carbon evaluation, preserving the report's natural-carbon composition. The alloy regression checks that representation.

Paired 100,000-history literal/intended source runs are recorded in `fng-source-sensitivity.json`. At the front Al detector, C/E changes from about 0.706 to 0.755; deeper values remain noisy. This does not establish either source interpretation as correct or converged. `native-provenance.json` records generated XML, evaluated neutron/photon data and native executable hashes.

**Material failure mechanics.** Linear elasticity cannot redistribute stress after yielding. Merely capping an elastic stress would violate equilibrium. `plasticity.py` implements backward-Euler J2 radial return with isotropic hardening and a consistent tangent. `plastic_structure.py` uses that tangent in the existing Q4 axisymmetric equilibrium path. Failed iterations leave the accepted state unchanged. Yield curves have explicit temperature limits; no extrapolation is allowed. Hardening energy and plastic dissipation remain separate and are not automatically added to thermal power.

Verification covers elastic/free thermal expansion, hydrostatic loading, analytic shear return, unloading, tangent finite differences, equilibrium, and residual stress after a restrained thermal cycle. The convergence campaign uses a **synthetic homogeneous coupon**, not measured copper, steel or LiT properties. At 16 load steps, integrated plastic dissipation changes from 0.021753 J to 0.021085 J to 0.020601 J on 2, 4 and 8 cells per direction. At the finest mesh, 4/8/16 load steps give 0.020611/0.020604/0.020601 J. Peak plastic strain grows with mesh refinement near the ideal clamp corner. Its local failure gate remains open. Use applicable material data and a resolved support geometry before interpreting that peak as failure. Creep, fatigue, fracture, delamination and irradiation degradation remain absent.

**Delayed activation energy.** Mean recoverable decay energy is not nuclear excitation energy. The new `excitation_inventory.py` reads MF1/MT451 ELIS and records known-state stored excitation independently. All populated known isomers in the current four inventories have matching evaluated energies. Maximum stocks are about 0.755 microjoule for copper and 0.572 microjoule for steel; 8→16 source-mesh changes are about 0.07% and 0.13%. Missing-state arrival counters still have no energy bound. A small known stock does not close unknown branches or the reaction/cutoff ledger.

Four fresh SALAMANDER delayed-photon runs use the current v6-r2 inventories at 10 s, with both backing cases and 8/16 source cells per layer. All four photon deposition-plus-leakage balances pass their conservative five-SE test.

`delayed_thermal.py` checks the frozen 10 s snapshot held to steady state. It combines transported photon deposition with **assumed local charged stopping**. It removes prompt beam power and the prompt shutdown pulse. This is a conditional diagnostic, not transient shutdown prediction or charged-particle transport.

The first mapping attempt correctly stopped when 32 inventory regions met 16 inherited photon scoring bins. Inventory refinement does not refine that scoring mesh. The fix reads actual photon mesh edges from the statepoint and independently conservatively remaps photon and charged power. It checks the statepoint against persisted photon values and hashes its dependencies. Tests cover mismatched grids and changed persisted sources. This preserves the distinct discretizations instead of inventing a shared mesh or rescaling power.

| Backing | Frozen delayed steady rise | Deposited photon power | Assumed local charged power |
| --- | --- | --- | --- |
| Copper | about 0.3504 microkelvin | 16.24–16.25 nW | 16.67 microwatt |
| AISI316 scenario | about 0.3433 microkelvin | 4.037–4.045 nW | 16.34 microwatt |

These tiny rises include the known tritium decay contribution. Each source mesh was independently mapped to 8, 16 and 32 thermal cells per layer: 12 native steady solves. All agree with the independent analytical two-layer solution to below 1.1e-17 K absolute. This numerical agreement does not reduce material, branch or stopping uncertainty. No thermal time-convergence claim follows from a steady solve.

## Checks and remaining gates

- Native Python: `-m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: **31 passed**.
- Native Python: `-m unittest discover -s scripts/salamander -p 'test_*.py'`: **65 passed**.
- `npm run typecheck`: passed.
- `npm run build`: passed; bundle-size advisory remains.
- `git diff --check`: passed.
- Native histories, manifests, statepoints and failed-run logs are preserved. Runs use one native thread, without Docker.

Before app integration:

1. Complete the stainless facility and detector/source definition; resolve source interpretation and obtain useful deep-detector precision with independent source-bank/history checks.
2. Resolve the OKTAVIAN discrepancy without fitting normalization or assigning unverified measurement errors.
3. Converge relevant mechanical observables on a physical support geometry and supply applicable yield/failure properties. Coupon verification is not target validation.
4. Close missing activation branches, stored-energy production/decay accounting and transport cutoff losses.
5. Refine delayed photon scoring, emission/source sampling and thermal time history independently; bound charged stopping or transport it explicitly.

`validation-summary.json` keeps all these qualification gates false. The app reference is unchanged.
