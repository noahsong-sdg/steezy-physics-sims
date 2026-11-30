# Three-level 256/512-cell result

**Date:** 30 November 2026.
**Decision:** Four of nine cases pass; five spatial failures remain.

The declared campaign is complete. Its process exits with code 1 because the complete nine-case acceptance criterion is not met. All 36 native calls pass balance and all eighteen final-grid angular or frequency comparisons pass. The criteria in [the protocol](FINER-SPATIAL.md) are unchanged.

| Optical depth | Inverse temperature | Collision scale | Maximum mean change | Maximum local L1 change | Relative power change | Spatial result |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 1 | 0.001 | 0.0003577207 | 0.000785971553 | 0.000909296626 | fail |
| 100000 | 1 | 0.001 | 8.85501521e-05 | 0.000256519056 | 0.00475177018 | fail |
| 1 | 1 | 0.1 | 2.37584331e-08 | 3.507309e-05 | 4.2754328e-08 | pass |
| 1000 | 1 | 0.1 | 9.79506383e-07 | 0.000100487418 | 3.83055187e-05 | fail |
| 100000 | 1 | 0.1 | 5.18663996e-08 | 8.03565622e-06 | 0.000118370566 | pass |
| 1000 | 5 | 0.001 | 2.34717965e-05 | 5.2539628e-05 | 0.00332646124 | fail |
| 100000 | 5 | 0.001 | 7.88182236e-07 | 2.78575634e-06 | 0.00481778091 | fail |
| 1000 | 5 | 0.1 | 3.56518916e-08 | 2.52697256e-06 | 0.000156759707 | pass |
| 100000 | 5 | 0.1 | 1.04323694e-09 | 6.35045338e-08 | 0.000327116356 | pass |

Mean and local population limits are each 1e-4. The relative power limit is 1e-3. The local change of 0.00010048741833251 remains a failure; rounding does not change the decision. Three cases fail power refinement, three fail local population refinement, and one fails mean refinement. These failure sets overlap. Passing angular and frequency tests does not remove spatial error.

The seven cases that passed the original 16/32-cell study retain that bounded evidence. Together with these four new passes, eleven of the original sixteen cases have passing declared spatial evidence. These are different refinement ranges, not a common fine-grid qualification of all sixteen cases.

## Evidence checked

- The process handle returned terminal exit code 1.
- All 109 entries in the raw manifest match their SHA-256 values.
- All ten current and archived source identities match the summary and start record. The executable and four prerequisite summary identities match.
- Both spatial comparisons for every case were recomputed from retained CSV files. Conservative initialization vectors and inventory errors were checked against the actual inputs. All eighteen quadrature comparisons were recomputed.
- Maximum recorded native peak RSS is 23,461,888 bytes, about 22.4 MiB. This is a bounded local observation, not a general memory guarantee.

Raw files remain in `/Users/noahs/Developer/plasma-private-data/three-level-finer-spatial-20261130`. Frozen source copies remain in `/Users/noahs/Developer/plasma-private-data/three-level-finer-candidate-20261130`. The [summary](finer-spatial-summary.json) records their identities. The start record retains its historical running state.

## Next decision

Keep the five spatial failures open. Further refinement needs a declared protocol and a cost assessment. The directional field component is a possible basis for a solver with lower memory use, but it has not qualified a coupled iterative solver. Do not change the acceptance limits or infer continuum accuracy from solver balance.

These synthetic rates and plane-parallel geometry do not establish lithium discharge cooling. Applicable atomic data, device geometry, electron and charge feedback, physical observations, and independent review remain open. App radiation-loss admission remains closed.
