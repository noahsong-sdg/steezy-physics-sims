# Resonance-excitation experimental source review

Date: 30 November 2026. Decision: three experimental leads identified; physical comparison remains open.

The ground-state acquisition already contains the following Li I 2s-to-2p records.
The [source inventory](experimental-source-inventory.json) identifies newly acquired NIFS information and reference pages.
No numerical comparison or physical acceptance decision is made here.

| Record | Attribution | NIFS method | Retained points | Nonzero supplied cross-section error columns |
| --- | --- | --- | --- | --- |
| 9821 | Leep and Gallagher, 1974 | Crossed beam method | 22 | No |
| 59923 | Vuskovic, Trajmar, and Register, 1982 | Beam method | 6 | Yes |
| 9023 | Aleksakhin and Zapesochnyi, 1967 | Crossed beam method | 45 | No |

The information pages mark each record with `Theory or Experiment = E` and give the methods above.
All three retained energy grids are strictly increasing.
The data header defines the final columns as positive and negative cross-section errors in cm².
It states that zero entries can mean that the original source supplied no error bars.
Thus, zero entries do not establish zero uncertainty.
Nonzero entries alone do not establish a confidence level, covariance, or complete systematic-error budget.

## Method and provenance limits

The [Leep and Gallagher publisher abstract](https://journals.aps.org/pra/abstract/10.1103/PhysRevA.10.1082) reports optical excitation and polarization measurements.
It gives approximately 0.25 eV electron-energy resolution and normalization to Born theory at 1404 eV.
The NIFS information page identifies its table as a corrected direct-excitation result with a cascade estimate from earlier measurements.
This record therefore requires normalization and cascade-provenance review before use as an independent absolute benchmark.
Do not treat energy resolution as a Gaussian beam distribution without further evidence.
The publisher reader exposes the abstract; full content requires authorization.
The normal local request returned HTTP 403, which remains recorded.

For [Vuskovic et al.](https://doi.org/10.1088/0022-3700/15/15/024), NIFS identifies Table 2.
The original article's uncertainty convention, angular integration, normalization, and correlations remain unverified.
The publisher reader did not expose the article in this check.
Do not turn the six supplied error pairs into an assumed Gaussian likelihood.

The Aleksakhin record requires original-paper method and uncertainty review.
It is also relevant to the earlier-measurement lineage noted for the Leep correction.
That possible dependence requires investigation; it is not a measured covariance estimate.

The public [Stone, Kim, and Desclaux calculation](https://pmc.ncbi.nlm.nih.gov/articles/PMC4859265/) identifies Leep and Vuskovic measurements in its lithium comparison.
It also compares the Schweinzer CCC results.
This supports a source lead, not independent validation of our retained values.
The article's HTML is archived; no figure values are digitized or admitted.

## Next bounded comparison

Declare a comparison protocol before calculating residuals.
Verify original observable definitions and distinguish direct excitation from optical emission with cascades.
Retain every experimental point and identify points outside each theoretical table's support.
Compare source predictions separately without extrapolation or fitting normalization to the same measurements.
Report interpolation effects separately from measurement uncertainty.
Keep unresolved beam-energy response, shared normalization, and missing error information explicit.
Use diagnostic residuals until the original uncertainty model supports an acceptance budget.
Do not label these records held-out data without checking their role in the theoretical source assessment.

These records concern resonance excitation, not the missing elastic momentum-transfer cross sections.
They cannot close full discharge, complete collision-set, or device-validation requirements.
No author contact, account registration, purchase, or app integration occurred.

## Checks

Both private source manifests pass direct hash verification.
All three retained point counts, energy-order flags, and error-column flags match the acquired parsed records.
Both repository typechecks, build, site check, and diff checks pass.
The existing bundle-size warning remains.
These checks establish source provenance and software consistency, not experimental agreement.
