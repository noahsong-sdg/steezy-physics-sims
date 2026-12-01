"""Export recorded MD snapshots and temperatures for the learning view."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np


def export(run: Path, target: Path, snapshot_stride: int = 1):
    if snapshot_stride < 1:
        raise ValueError('Use a positive snapshot stride.')
    summary = json.loads((run / "summary.json").read_text())
    verification = json.loads((run / "verification.json").read_text())
    raw = run / "trajectory.lammpstrj"
    lines = raw.read_text().splitlines()
    frames = []
    identities = None
    cursor = 0
    while cursor < len(lines):
        assert lines[cursor] == "ITEM: TIMESTEP"
        step = int(lines[cursor + 1])
        count = int(lines[cursor + 3])
        bounds = [[float(v) for v in line.split()] for line in lines[cursor + 5:cursor + 8]]
        assert lines[cursor + 8] == "ITEM: ATOMS id type x y z vx vy vz"
        atoms = [[float(v) for v in line.split()] for line in lines[cursor + 9:cursor + 9 + count]]
        current = [[int(a[0]), int(a[1])] for a in atoms]
        if identities is None:
            identities = current
        assert current == identities
        assert count == summary["atoms"]
        frames.append({"timePs": step * summary["timestep_fs"] / 1000,
                       "positions": [[round(v, 5) for v in a[2:5]] for a in atoms]})
        cursor += 9 + count
    assert frames[-1]["timePs"] == summary["production_steps"] * summary["timestep_fs"] / 1000
    source_count = len(frames)
    selected = frames[::snapshot_stride]
    if selected[-1] is not frames[-1]:
        selected.append(frames[-1])
    samples = np.loadtxt(run / summary.get("analysis_record", "nve.dat"))
    result = {
        "kind": "sic-stability-pilot-v1",
        "summary": summary,
        "verification": verification,
        "trajectorySha256": hashlib.sha256(raw.read_bytes()).hexdigest(),
        "boundsA": bounds,
        "species": [identity[1] for identity in identities],
        "frames": selected,
        "sourceSnapshotCount": source_count,
        "snapshotStride": snapshot_stride,
        "temperature": [[step * summary["timestep_fs"] / 1000, temp] for step, temp, *_ in samples],
        "notice": "Recorded classical MD snapshots. This stability pilot does not calculate thermal conductivity.",
    }
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n")
    print(f"Exported {len(selected)} of {source_count} frames and {len(samples)} temperature samples to {target}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("--snapshot-stride", type=int, default=1)
    args = parser.parse_args()
    export(args.run, args.target, args.snapshot_stride)
