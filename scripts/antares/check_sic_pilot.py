"""Check raw pilot records independently of the simulation summary."""

import argparse
import json
from pathlib import Path

import numpy as np


def check(run: Path):
    summary = json.loads((run / "summary.json").read_text())
    samples = np.loadtxt(run / summary.get("analysis_record", "nve.dat"))
    lines = (run / "trajectory.lammpstrj").read_text().splitlines()
    count = int(lines[3])
    box = np.array([[float(v) for v in line.split()] for line in lines[5:8]])
    atoms = np.array([[float(v) for v in line.split()] for line in lines[9:9 + count]])
    lengths = box[:, 1] - box[:, 0]
    delta = atoms[:, None, 2:5] - atoms[None, :, 2:5]
    delta -= lengths * np.rint(delta / lengths)
    distances = np.linalg.norm(delta, axis=2)
    opposite = atoms[:, None, 1] != atoms[None, :, 1]
    coordination = ((distances < 2.4) & opposite).sum(axis=1)
    drift = np.polyfit(samples[:, 0] * summary["timestep_fs"] / 1000,
                       samples[:, 2] / count, 1)[0] * 1000
    variation = np.ptp(samples[:, 2]) / count * 1000
    temperature = samples[:, 1].mean()
    # Older cubic records contain only the cells field.
    shape = summary.get("cell_shape", [summary["cells"]] * 3)
    checks = {
        "finite_samples": bool(np.isfinite(samples).all()),
        "expected_atom_count": count == 8 * int(np.prod(shape)) == summary["atoms"],
        "equal_species_counts": bool((atoms[:, 1] == 1).sum() == (atoms[:, 1] == 2).sum() == count // 2),
        "unique_atom_ids": len(np.unique(atoms[:, 0])) == count,
        "complete_time_record": bool(samples[-1, 0] == summary["production_steps"]),
        "temperature_screen": bool(abs(temperature / 1500 - 1) <= 0.05),
        "energy_drift_screen": bool(abs(drift) < 0.001),
        "energy_variation_screen": bool(variation < 0.1),
        "tetrahedral_structure_screen": bool((coordination == 4).mean() >= 0.99),
        "summary_drift_matches_raw": bool(np.isclose(drift, summary["energy_drift_meV_per_atom_ps"], atol=1e-12)),
    }
    report = {
        "checks": checks,
        "mean_temperature_K": float(temperature),
        "energy_drift_meV_per_atom_ps": float(drift),
        "energy_range_meV_per_atom": float(variation),
        "four_opposite_neighbors_fraction_at_first_frame": float((coordination == 4).mean()),
        "neighbor_cutoff_A": 2.4,
        "scope": "stability screen only; not conductivity validation",
    }
    (run / "verification.json").write_text(json.dumps(report, indent=2) + "\n")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    args = parser.parse_args()
    result = check(args.run)
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if all(result["checks"].values()) else 1)
