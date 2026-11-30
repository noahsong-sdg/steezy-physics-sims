# Qualification of the larger GMRES iteration budget

Declared before qualification calls on 30 November 2026.

The [budget experiment](GMRES-BUDGET-RESULT.md) completes the failed 2048-cell input at unchanged accuracy limits.
Prepare a separate candidate without diagnostic printing.
Keep the sole computational change: increase the preconditioned maximum from 256 to 512.
Keep restart length 32 and relative tolerance 1e-10.
Do not change the default dense solver or the unpreconditioned call.

## Required comparisons

First replay all 244 balanced inputs from the original four qualification baselines.
Use the existing complete replay runner and independent verifier.
Require all original balance checks, population differences at or below 1e-6, and relative escaped-power differences at or below 1e-5.
Retain failures and complete all input comparisons.

Then replay all seventeen balanced calls from the extended campaign against their retained outputs.
Use their exact archived inputs and the same comparison criteria.
Also replay the original failed input as a regression case.
Require status zero, original balance checks, and agreement with the successful diagnostic-budget experiment.
This adds eighteen qualification calls; it does not replace the original 244-call requirement.

Run candidate unit tests with the existing analytic and preconditioned build flags.
Require default-solver compatibility checks before adopting the source change.
Record source, executable, helper, baseline, input, and output identities.
Use fresh raw directories and preserve the previous failed campaign.
Run scientific calls sequentially and keep each executable fixed until its calls are terminal.
Do not claim an isolated performance comparison from these qualification timings.

## Acceptance limits

Passing compatibility establishes retained-input agreement, not new spatial convergence.
Recompute the unresolved path against its balanced 1024-cell state after qualification.
Run angular and frequency refinements from the qualified 2048-cell state before accepting that path.
The separate local population convergence failure remains open.
Physical validation and quantitative app radiation-loss admission remain closed.

## Extended replay preparation

`check_three_level_budget_extended.py` checks the full 244-call qualification before creating a fresh result directory.
It invokes the existing independent replay verifier and checks both extended-reference raw manifests.
It requires the exact eighteen input identities and their declared reference outputs.
The original failed input uses the successful budget experiment as its regression reference.
Two admission tests pass, including stale counters that conceal a failed call.
A completed extended replay and independent output verification remain required.
The [244-call qualification is complete and independently verified](GMRES-BUDGET-REPLAY-RESULT.md).
The user has deferred the eighteen-call follow-up while the end-to-end studies take priority.
This priority change does not waive the follow-up requirement before candidate adoption.
