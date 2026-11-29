"""Compare completed time-step runs and verify their common initial state."""

import argparse
import json
from pathlib import Path

import numpy as np


def compare(runs):
    records = []
    results = []
    for run in runs:
        summary = json.loads((run / "summary.json").read_text())
        with (run / "trajectory.lammpstrj").open() as stream:
            header = [next(stream) for _ in range(9)]
            count = int(header[3])
            atoms = np.array([[float(v) for v in next(stream).split()] for _ in range(count)])
        records.append((header, atoms))
        samples = np.loadtxt(run / summary.get("analysis_record", "nve.dat"))
        verification = json.loads((run / "verification.json").read_text())
        results.append({"run": run.name, "timestep_fs": summary["timestep_fs"],
                        "duration_ps": samples[-1, 0] * summary["timestep_fs"] / 1000,
                        "initial_energy_eV": float(samples[0, 2]),
                        "energy_range_meV_per_atom": summary["energy_range_meV_per_atom"],
                        "energy_drift_meV_per_atom_ps": summary["energy_drift_meV_per_atom_ps"],
                        "all_stability_screens_passed": all(verification["checks"].values())})
    invariants = {
        "identical_box_and_headers": all(h == records[0][0] for h, _ in records),
        "identical_initial_atoms": all(np.array_equal(a, records[0][1]) for _, a in records),
        "identical_initial_energy": bool(np.ptp([r["initial_energy_eV"] for r in results]) < 1e-8),
        "identical_duration": bool(np.ptp([r["duration_ps"] for r in results]) < 1e-10),
    }
    return {"invariants": invariants, "runs": results,
            "scope": "integration stability at one fixed density; not conductivity validation"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", type=Path, nargs="+")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if len(args.runs) < 2:
        parser.error("Compare at least two completed runs.")
    report = compare(args.runs)
    args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if all(report["invariants"].values()) else 1)
