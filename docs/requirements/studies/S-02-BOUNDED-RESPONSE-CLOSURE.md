# S-02: Birth-normalized sampling follow-up

Keep the failed resource pilot and its original protocol unchanged.
The installed solver scales weight bounds by birth weight divided by the birth-window midpoint.
The original high-energy midpoint was about 5e9, which made moderated bounds extremely small.
Use high-energy lower/upper bounds 0.5/1.5, with midpoint one.
The bounds then scale with each source particle's actual birth weight.
Keep low-energy bounds 0.02/0.1, split limit 8, and the 1 MeV transition.
Set maximum history splits to 64. Reaching the cap stops further splitting; it does not discard particle weight.
The primary birth weight remains inside the high-energy window.

Repeat the same copper pilot in a new folder before running the full campaign.
Require sampled native memory below 1 GiB and completion without an artificial track cutoff.
Keep all scientific thresholds, full-campaign cases, seeds, and staged particle counts from the original protocol.
Record the installed birth-normalization and split-limit implementation identities.
A resource failure is not a numerical physics result.
