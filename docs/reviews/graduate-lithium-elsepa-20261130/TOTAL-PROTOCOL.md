# Native total arithmetic audit protocol

Date: 30 November 2026. Status: declared before the arithmetic audit.

The original printed-precision total screen remains unchanged.
This audit asks whether retained native arithmetic explains its residual.
It does not introduce a replacement physical acceptance criterion.

For each declared energy and absorption model, read the matching stdout energy block and differential-cross-section file.
Require one partial-wave elastic value, one tabulated elastic value, one absorption value, and one forward-amplitude total.
Require the native file's energy and absorption-model identity.
Reject missing, duplicate, nonpositive elastic, or malformed source entries.

Use decimal arithmetic on the original printed numeric tokens.
Each token has a rounding radius of half its final displayed decimal unit.
For a sum or difference, add the participating rounding radii.
Do not fit an error allowance to observed residuals.

Check these identities separately:

1. The forward-amplitude total equals partial-wave elastic plus absorption within their printed rounding.
2. The displayed differential-file elastic equals the logged tabulated elastic within their printed rounding.
3. The displayed differential-file total and absorption equal their logged counterparts within printed rounding.
4. The displayed total residual equals partial-wave elastic minus tabulated elastic within participating rounding.

Record partial-wave versus tabulated elastic relative differences.
Preserve the original failed total screens beside the new arithmetic checks.
A successful decomposition explains the retained arithmetic; it does not establish converged angular integration or physical cross-section accuracy.
Retain exact input/output identities and the source revision.
