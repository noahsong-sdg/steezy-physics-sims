"""Run after both replay statuses are completed. Inputs are rooted at the repo."""
import csv
import hashlib
import json
import math
from pathlib import Path

out = Path(__file__).resolve().parent
ref = Path("runs-ref/discharge-adaptive")
checkpoint = Path("runs-ref/discharge-outer-domain/finer-profile.csv")
table = Path("runs-ref/discharge-atomic-data/morgan-H-elastic-current.txt")


def rows(path):
    with path.open() as f:
        return [{k: float(v) for k, v in row.items()} for row in csv.DictReader(f)]


manifest = json.loads((ref / "manifest.json").read_text())["sha256"]
for path in (checkpoint, table):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == manifest[str(path).replace("runs-ref/", "runs/")]

initial = rows(checkpoint)
profiles = {}
results = {}
for mode in ("equal", "mass"):
    run = out / mode
    assert (run / "status.txt").read_text().strip() == "completed"
    profile = profiles[mode] = rows(run / "profile.csv")
    assert len(initial) == len(profile)
    summary, = rows(run / "summary.csv")
    # Isolated source, fixed populations. Neutral internal energy is 3/2 n kT V.
    energies = []
    for a, b in zip(initial, profile):
        for key in ("r_m", "z_m", "nH_m3", "nD_m3"):
            assert a[key] == b[key]
        volume = 2 * math.pi * a["r_m"] * (.18 / 72) * (.425 / 34)
        energies.append(1.5 * a["nD_m3"] * 1.602176634e-19 * volume * (b["TD_eV"] - a["TD_eV"]))
    a = initial[1020]
    amu = 1.66053906892e-27
    mh, md = 1.00782503223 * amu, 2.01410177812 * amu
    n = a["nH_m3"] + a["nD_m3"]
    mi = a["nH_m3"]/n * mh + a["nD_m3"]/n * md
    ion_share = .5 if mode == "equal" else md / (mi + md)
    electron_share = md / (9.1093837139e-31 + md)
    trace = rows(run / "trace.csv")
    assert all(r["cell"] == 1020 and r["r_m"] == a["r_m"] and r["z_m"] == a["z_m"] for r in trace)
    probe_energy = math.fsum((1-ion_share)*(r["perp_iD_J"] + r["parallel_iD_J"]) +
                             (1-electron_share)*(r["perp_eD_J"] + r["parallel_eD_J"]) for r in trace)
    results[mode] = dict(heat_J=summary["heat_J"], D_J=math.fsum(energies), cell_D_trace_J=probe_energy,
                         cell_D_storage_J=energies[1020], cell_TH_eV=profile[1020]["TH_eV"],
                         cell_TD_eV=profile[1020]["TD_eV"], cell_iD_neutral_fraction=1-ion_share,
                         accepted=summary["accepted"], rejected=summary["rejected"])
with (out / "profiles.csv").open("w") as f:
    writer = csv.writer(f)
    writer.writerow(["cell", "r_m", "z_m", "TH_equal_eV", "TH_mass_eV", "delta_TH_eV",
                     "TD_equal_eV", "TD_mass_eV", "delta_TD_eV"])
    for i, (a, b) in enumerate(zip(profiles["equal"], profiles["mass"])):
        writer.writerow([i, a["r_m"], a["z_m"], a["TH_eV"], b["TH_eV"], b["TH_eV"]-a["TH_eV"],
                         a["TD_eV"], b["TD_eV"], b["TD_eV"]-a["TD_eV"]])
for k in ("TH_eV", "TD_eV"):
    base = profiles["equal"]
    delta = [m[k]-b[k] for m,b in zip(profiles["mass"],base)]
    idx = max(range(len(delta)), key=lambda i: abs(delta[i]))
    peak = max(r[k] for r in base)
    results[k] = dict(cell=idx, delta_eV=delta[idx], baseline_peak_eV=peak, shift_percent=100*abs(delta[idx])/peak)
results["all_heat_shift_percent"] = 100*(results["mass"]["heat_J"]/results["equal"]["heat_J"]-1)
results["D_heat_shift_percent"] = 100*(results["mass"]["D_J"]/results["equal"]["D_J"]-1)
results["default_profile_byte_identical"] = (out/"equal/profile.csv").read_bytes() == (ref/"fine/profile.csv").read_bytes()
results["archived_heat_J"] = rows(ref/"fine/summary.csv")[0]["heat_J"]
print(json.dumps(results, indent=2))
