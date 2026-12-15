# Public study bundles

Atom consumes reviewed public editions from `web-assets/smes/` and
`web-assets/xlight/`. Builds and deployed-file checks verify their bytes locally;
no sibling research checkout, Python environment, retained campaign, or private
learner data is needed.

`manifest.json` schema 1 identifies the study, edition, producer base revision and
hashed source inputs, asset byte counts and SHA-256 digests, units, and
`software-consistency-only` qualification. Working-tree source hashes identify
producer changes beyond the recorded base commit. Atom separately pins each
reviewed manifest digest and edition in `public-study-editions.json`. Updating
assets and their manifest together does not bypass that independent pin.

To admit a new edition:

1. Run the owning project's exporter into a fresh directory. Keep the producer's
   scientific checks and review evidence with that project.
2. Review numerical changes, source identities, units, and scope. Update Atom's
   edition and manifest digest only after that review; the importer never updates
   approval pins automatically.
3. Run `npm run import:study -- smes /absolute/bundle` or use `xlight`.
4. Run `npm run check:studies`, the model/admission tests, and the normal Atom
   release checks. A bundle passing these gates establishes software consistency,
   not experimental or commercial validation.

The importer reads and validates all selected public JSON before replacement,
then stages each file and publishes the manifest last. Interrupted multi-file
publication is not a filesystem transaction; the next build rejects mixed bytes.
Unlisted source files are never imported. Public study directories must contain
exactly the approved JSON plus SMES's three existing gallery JPGs; extra files,
directories, and symlinks stop the build.

## Current editions

SMES `legacy-atom-v1` preserves the historical public figures and synthetic load
that Atom already used. The source publication date is unknown and remains null;
the admission date is not a new study date. These historical prices do not claim
to reproduce today's private working model. `smes-data.ts` is now a typed adapter
for this edition rather than a second hand-maintained table collection.

xLight's original three datasets retain their bytes. `presentation_results.json`
adds canonical beamline geometry and recorded X1–X8 check states/evidence. Atom
looks up geometry and displays exported check states. The mirror reduction metric
is the recorded equal-power **100 W** comparison; the BBU range comes from the
admitted sweep rather than a fixed favorable caption. Downtime-cost arithmetic
remains a small interactive projection of exported rows.

The documentation readers share table accessibility and escaping rules in
`src/platform/readers/markdown.mjs`. Their topic navigation, equation interactions, and
source-link policies remain owned by the corresponding reader.
