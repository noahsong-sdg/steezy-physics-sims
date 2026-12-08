#!/bin/bash
set -e
d=runs-new/ion-neutral-split
ref=runs-ref/discharge-adaptive
export CARGO_TARGET_DIR="$PWD/$d/target"
for mode in equal mass; do
  flags=()
  if [[ $mode == mass ]]; then flags=(--features ion-neutral-mass-split); fi
  cargo build --offline --locked --release --example hd_adaptive --manifest-path "$d/replay-source/Cargo.toml" "${flags[@]}"
  cp "$CARGO_TARGET_DIR/release/examples/hd_adaptive" "$d/hd_$mode"
  "$d/hd_$mode" runs-ref/discharge-atomic-data/morgan-H-elastic-current.txt runs-ref/discharge-outer-domain/finer-profile.csv .0000625 .003125 .000625 1e-5 2.5e-7 "$d/$mode" > "$d/$mode.log" 2>&1 &
  if [[ $mode == equal ]]; then equal_pid=$!; else mass_pid=$!; fi
done
wait "$equal_pid"
wait "$mass_pid"
