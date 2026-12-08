"""Midplane probe comparison for the ion-neutral heat-split and timestep studies.

Run from the repository root:  python3 runs-new/heatsplit-probes/probes.py
Reads only existing outputs; writes probes.json and changed-cells.csv here.
"""
import argparse
import csv
import json
import math
from pathlib import Path

argparse.ArgumentParser(description=__doc__).parse_args()

out = Path(__file__).resolve().parent
split = Path("runs-new/ion-neutral-split")
ref = Path("runs-ref")
KB, EV = 1.380649e-23, 1.602176634e-19
AMU = 1.66053906892e-27
MH, MD = 1.00782503223 * AMU, 2.01410177812 * AMU
DM = MD - MH
DR, DZ = 0.18 / 72, 0.425 / 34
Z_MID = 0.425  # paper: end plate at z=0, symmetry midplane at z=42.5 cm
PROBES = (0.08, 0.17)

RUNS = {
    "checkpoint": ref / "discharge-outer-domain/finer-profile.csv",
    "equal": split / "equal/profile.csv",
    "mass": split / "mass/profile.csv",
    "adaptive_middle": ref / "discharge-adaptive/middle/profile.csv",
    "adaptive_fine": ref / "discharge-adaptive/fine/profile.csv",
    "uniform_15.6ns": ref / "discharge-shared/accepted/time-4-profile.csv",
    "uniform_7.8ns": ref / "discharge-shared/accepted/time-5-profile.csv",
}


def rows(path):
    with open(path) as f:
        return [{k: float(v) for k, v in r.items()} for r in csv.DictReader(f)]


data = {k: rows(p) for k, p in RUNS.items()}
z_last = max(r["z_m"] for r in data["equal"])  # 0.41875, 6.25 mm from the midplane


def gas(r):
    """Paper uses one gas T_n and u_theta: number-weighted T, mass-weighted u."""
    nh, nd = r["nH_m3"], r["nD_m3"]
    T = (nh * r["TH_eV"] + nd * r["TD_eV"]) / (nh + nd)
    u = (nh * MH * r["uH_theta"] + nd * MD * r["uD_theta"]) / (nh * MH + nd * MD)
    return T, u


def midplane(run):
    row = sorted((r for r in data[run] if abs(r["z_m"] - z_last) < 1e-9), key=lambda r: r["r_m"])
    assert len(row) == 72 and abs(row[0]["r_m"] - DR / 2) < 1e-12
    return row


def interp(row, key, r0):
    rs = [r["r_m"] for r in row]
    i = max(j for j in range(len(rs) - 1) if rs[j] <= r0)
    w = (r0 - rs[i]) / (rs[i + 1] - rs[i])
    f = (lambda r: r[key]) if isinstance(key, str) else key
    return (1 - w) * f(row[i]) + w * f(row[i + 1]), (i, i + 1)


def ln_alpha(row, r_end, which="gas"):
    """Eq. 48: ln alpha(r) = (dm/kB) int_0^r u^2/(T r') dr', trapezoid on cell centres.
    Integrand vanishes at the axis (u ~ r). which: gas | D (T_D, u_D) | H."""
    def integrand(r):
        if which == "gas":
            T, u = gas(r)
        else:
            T, u = r[f"T{which}_eV"], r[f"u{which}_theta"]
        return u * u / (T * EV * r["r_m"])
    pts = [(0.0, 0.0)] + [(r["r_m"], integrand(r)) for r in row]
    total = 0.0
    for (r0, f0), (r1, f1) in zip(pts, pts[1:]):
        if r1 <= r_end:
            total += 0.5 * (f0 + f1) * (r1 - r0)
        elif r0 < r_end:
            fe = f0 + (f1 - f0) * (r_end - r0) / (r1 - r0)
            total += 0.5 * (f0 + fe) * (r_end - r0)
    return DM * total


def probe_table(run):
    row = midplane(run)
    res = {}
    for p in PROBES:
        d = {}
        for k in ("TH_eV", "TD_eV", "uH_theta", "uD_theta", "nH_m3", "nD_m3", "ne_m3", "uH_r", "uH_z", "uD_r", "uD_z"):
            d[k], cells = interp(row, k, p)
        d["Tgas_eV"], _ = interp(row, lambda r: gas(r)[0], p)
        d["ugas_theta"], _ = interp(row, lambda r: gas(r)[1], p)
        d["neighbour_cells_r_m"] = [row[c]["r_m"] for c in cells]
        d["ln_alpha_solid_body_formula"] = DM * d["ugas_theta"] ** 2 / (2 * d["Tgas_eV"] * EV)
        d["ln_alpha_axis_to_r_eq48"] = ln_alpha(row, p)
        res[f"r={p*100:.0f}cm"] = d
    res["alpha_8_to_17_eq48_gas"] = math.exp(ln_alpha(row, .17) - ln_alpha(row, .08))
    res["alpha_8_to_17_eq48_Donly"] = math.exp(ln_alpha(row, .17, "D") - ln_alpha(row, .08, "D"))
    res["alpha_8_to_17_eq48_Honly"] = math.exp(ln_alpha(row, .17, "H") - ln_alpha(row, .08, "H"))
    return res


def rel(a, b):
    return 100 * (b - a) / a


tables = {k: probe_table(k) for k in RUNS}


def compare(a, b):
    ta, tb = tables[a], tables[b]
    c = {}
    for p in ("r=8cm", "r=17cm"):
        c[p] = {k: rel(ta[p][k], tb[p][k]) for k in ("TH_eV", "TD_eV", "Tgas_eV", "uH_theta", "uD_theta", "ugas_theta", "nH_m3", "nD_m3")}
        c[p]["ln_alpha_axis_to_r_eq48"] = rel(ta[p]["ln_alpha_axis_to_r_eq48"], tb[p]["ln_alpha_axis_to_r_eq48"])
    for k in ("alpha_8_to_17_eq48_gas", "alpha_8_to_17_eq48_Donly", "alpha_8_to_17_eq48_Honly"):
        c[k] = rel(ta[k], tb[k])
        c[k + "_ln"] = rel(math.log(ta[k]), math.log(tb[k]))
    return c


comparisons = {
    "mass_vs_equal": compare("equal", "mass"),
    "uniform7.8ns_vs_adaptive_fine": compare("adaptive_fine", "uniform_7.8ns"),
    "uniform15.6ns_vs_uniform7.8ns": compare("uniform_7.8ns", "uniform_15.6ns"),
    "adaptive_middle_vs_fine": compare("adaptive_fine", "adaptive_middle"),
    "equal_endpoint_vs_checkpoint": compare("checkpoint", "equal"),
}

# Where does the heat split move T_D by more than 1%?
eq, ms = data["equal"], data["mass"]
peak = max(r["TD_eV"] for r in eq)
changed = []
for i, (a, b) in enumerate(zip(eq, ms)):
    local = 100 * (b["TD_eV"] - a["TD_eV"]) / a["TD_eV"]
    vs_peak = 100 * (b["TD_eV"] - a["TD_eV"]) / peak
    changed.append((i, a["r_m"], a["z_m"], a["TD_eV"], b["TD_eV"], local, vs_peak))
with (out / "changed-cells.csv").open("w") as f:
    w = csv.writer(f)
    w.writerow(["cell", "r_m", "z_m", "TD_equal_eV", "TD_mass_eV", "dTD_pct_local", "dTD_pct_of_peak"])
    w.writerows(changed)


def extent(sel):
    s = [c for c in changed if sel(c)]
    if not s:
        return {"count": 0}
    return {"count": len(s), "r_cm": [min(c[1] for c in s) * 100, max(c[1] for c in s) * 100],
            "z_cm": [min(c[2] for c in s) * 100, max(c[2] for c in s) * 100],
            "max_z_cm": max(c[2] for c in s) * 100}


mid = [c for c in changed if abs(c[2] - z_last) < 1e-9]
regions = {
    "cells_total": len(changed),
    "local_gt_1pct": extent(lambda c: abs(c[5]) > 1),
    "local_gt_5pct": extent(lambda c: abs(c[5]) > 5),
    "of_peak_gt_1pct": extent(lambda c: abs(c[6]) > 1),
    "midplane_row_max_abs_local_pct": max(abs(c[5]) for c in mid),
    "midplane_row_max_at_r_cm": 100 * max(mid, key=lambda c: abs(c[5]))[1],
    "domain_median_abs_local_pct": sorted(abs(c[5]) for c in changed)[len(changed) // 2],
}
# Radial bands of the >1% set, to show whether it is confined to the axis.
bands = {}
for lo, hi in ((0, 2.75), (2.75, 8), (8, 13), (13, 18)):
    s = [c for c in changed if lo <= c[1] * 100 < hi]
    bands[f"{lo}-{hi}cm"] = {"cells": len(s), "gt1pct": sum(abs(c[5]) > 1 for c in s),
                              "max_abs_pct": max(abs(c[5]) for c in s)}
regions["radial_bands"] = bands

# Transport-time estimate with the replay crate's own Bruno/Wilke coefficients
# (kappa-tool output; the replay itself has no neutral heat transport).
kap = {int(r["cell"]): r for r in rows(out / "kappa-checkpoint.csv")}
ck = data["checkpoint"]


def chi(i):
    k = kap[i]["kappa_H_W_mK"] + kap[i]["kappa_D_W_mK"]
    n = ck[i]["nH_m3"] + ck[i]["nD_m3"]
    return k / (1.5 * n * KB), k, n


src = 1020
diff = {"source_cell": src, "source_r_cm": ck[src]["r_m"] * 100, "source_z_cm": ck[src]["z_m"] * 100}
s_chi, s_k, s_n = chi(src)
diff["source"] = {"kappa_W_mK": s_k, "n_m3": s_n, "chi_m2_s": s_chi}
row_idx = [i for i, r in enumerate(ck) if abs(r["z_m"] - z_last) < 1e-9]
for p in PROBES:
    i = min(row_idx, key=lambda j: abs(ck[j]["r_m"] - p))
    c, k, n = chi(i)
    L = math.hypot(ck[i]["r_m"] - ck[src]["r_m"], Z_MID - ck[src]["z_m"])
    # Nearest edge of the >1% (local) region to this probe.
    near = min((c_ for c_ in changed if abs(c_[5]) > 1),
               key=lambda c_: math.hypot(c_[1] - p, c_[2] - Z_MID))
    Ln = math.hypot(near[1] - p, near[2] - Z_MID)
    speeds = [math.hypot(r[f"u{s}_r"], r[f"u{s}_z"]) for r in ck for s in "HD"]
    probe_speed = math.hypot(ck[i]["uD_r"], ck[i]["uD_z"])
    diff[f"r={p*100:.0f}cm"] = {
        "probe_cell": i, "kappa_W_mK": k, "n_m3": n, "chi_m2_s": c,
        "distance_from_peak_cell_m": L,
        "t_diff_from_peak_using_probe_chi_s": L * L / c,
        "t_diff_from_peak_using_source_chi_s": L * L / s_chi,
        "nearest_gt1pct_cell": near[0], "nearest_gt1pct_r_cm": near[1] * 100, "nearest_gt1pct_z_cm": near[2] * 100,
        "distance_from_nearest_gt1pct_m": Ln,
        "t_diff_from_nearest_gt1pct_s": Ln * Ln / c,
        "probe_meridional_speed_D_m_s": probe_speed,
        "t_adv_from_peak_at_domain_median_speed_s": L / sorted(speeds)[len(speeds) // 2],
        "domain_median_meridional_speed_m_s": sorted(speeds)[len(speeds) // 2],
        "domain_max_meridional_speed_m_s": max(speeds),
        "t_adv_from_peak_at_domain_max_speed_s": L / max(speeds),
    }
diff["replay_duration_s"] = 1e-5
diff["time_D_peak_cell_gets_90pct_heat_s"] = 16.78e-9

result = {"z_probe_row_m": z_last, "probes": tables, "comparisons": comparisons,
          "TD_change_regions": regions, "transport_time": diff}
(out / "probes.json").write_text(json.dumps(result, indent=2))


def show(name):
    c = comparisons[name]
    print(f"\n{name} (% change, second minus first, relative to first)")
    for p in ("r=8cm", "r=17cm"):
        print(f"  {p}: " + ", ".join(f"{k}={v:+.4g}" for k, v in c[p].items()))
    print("  alpha(8->17) gas {:+.4g}%  D-only {:+.4g}%  H-only {:+.4g}%; ln alpha gas {:+.4g}%".format(
        c["alpha_8_to_17_eq48_gas"], c["alpha_8_to_17_eq48_Donly"], c["alpha_8_to_17_eq48_Honly"],
        c["alpha_8_to_17_eq48_gas_ln"]))


for k in ("checkpoint", "equal", "mass", "adaptive_fine", "uniform_7.8ns"):
    t = tables[k]
    print(k, {p: {q: round(t[p][q], 5) for q in ("TH_eV", "TD_eV", "Tgas_eV", "uH_theta", "uD_theta", "ln_alpha_axis_to_r_eq48")}
              for p in ("r=8cm", "r=17cm")}, "alpha8-17 gas", round(t["alpha_8_to_17_eq48_gas"], 6))
for k in comparisons:
    show(k)
print("\nregions", json.dumps(regions, indent=1))
print("\ntransport", json.dumps(diff, indent=1))
