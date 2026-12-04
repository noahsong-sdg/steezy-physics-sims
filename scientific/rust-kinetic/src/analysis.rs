//! Strict loader for the fixed reference matrix; existing output is never accepted
//! solely because a directory is present. Intervals describe seed scatter only.
use std::{error::Error, fmt::Write, fs, path::Path};
type Result<T> = std::result::Result<T, Box<dyn Error>>;

/// Final species velocities, maximum relative energy drift, and momentum error.
pub fn read_run(path: &Path, fingerprint: &str) -> Result<[f64; 4]> {
    let manifest = fs::read_to_string(path.join("manifest.txt"))?;
    let value = |key: &str| {
        manifest
            .lines()
            .filter_map(|line| line.strip_prefix(key))
            .last()
    };
    if value("status=") != Some("complete") {
        return Err("run is incomplete or failed".into());
    }
    if value("source_fnv1a64=") != Some(fingerprint) {
        return Err("stale source fingerprint".into());
    }
    let history = fs::read_to_string(path.join("history.csv"))?;
    let mut lines = history.lines();
    let header: Vec<_> = lines
        .next()
        .ok_or("missing history header")?
        .split(',')
        .collect();
    let names = [
        "time",
        "total",
        "px",
        "py",
        "pz",
        "species1_vy",
        "species2_vy",
        "species0_temperature",
        "species1_temperature",
        "external_work",
        "external_px",
        "external_py",
        "external_pz",
    ];
    let indices: Vec<_> = names
        .iter()
        .map(|name| {
            let matches: Vec<_> = header
                .iter()
                .enumerate()
                .filter(|(_, h)| *h == name)
                .collect();
            if matches.len() == 1 {
                Ok(matches[0].0)
            } else {
                Err(format!("missing or duplicate column {name}"))
            }
        })
        .collect::<std::result::Result<_, _>>()?;
    let mut first: Option<Vec<f64>> = None;
    let mut final_values = Vec::new();
    let mut energy_error: f64 = 0.0;
    let mut momentum_error: f64 = 0.0;
    for line in lines {
        let row: Vec<f64> = line
            .split(',')
            .map(str::parse)
            .collect::<std::result::Result<_, _>>()?;
        if row.len() != header.len() {
            return Err("history row length mismatch".into());
        }
        let values: Vec<_> = indices.iter().map(|&i| row[i]).collect();
        if values.iter().enumerate().any(|(i, v)| {
            if i == 6 {
                v.is_infinite()
            } else {
                !v.is_finite()
            }
        }) {
            return Err("nonfinite history diagnostic".into());
        }
        if values[1] <= 0.0 {
            return Err("total energy must stay positive".into());
        }
        if first.is_none() {
            if values[0].abs() > 1e-10 || values[1] - values[9] <= 0.0 {
                return Err("invalid initial time or energy".into());
            }
            first = Some(values.clone());
        } else if values[0] <= final_values[0] {
            return Err("history time must increase".into());
        }
        let initial = first.as_ref().unwrap();
        let budget = values[1] - values[9];
        let relative_error = budget / (initial[1] - initial[9]) - 1.0;
        if !relative_error.is_finite() {
            return Err("nonfinite work-corrected energy budget".into());
        }
        energy_error = energy_error.max(relative_error.abs());
        for i in 2..5 {
            let difference = (values[i] - values[i + 8])
                - (initial[i] - initial[i + 8]);
            if !difference.is_finite() {
                return Err("nonfinite impulse-corrected momentum budget".into());
            }
            momentum_error = momentum_error.max(difference.abs());
        }
        final_values = values;
    }
    if final_values.is_empty() || (final_values[0] - 20.0).abs() > 1e-8 {
        return Err("run must reach physical time 20".into());
    }
    Ok([
        final_values[5],
        final_values[6],
        energy_error,
        momentum_error,
    ])
}

fn validate_identity(path: &Path, case: &str, refinement: &str, seed: u64) -> Result<()> {
    let manifest = fs::read_to_string(path.join("manifest.txt"))?;
    let value = |key: &str| -> Result<&str> {
        let prefix = format!("{key}=");
        let matches: Vec<_> = manifest
            .lines()
            .filter_map(|line| line.strip_prefix(&prefix))
            .collect();
        if matches.len() != 1 {
            return Err(format!("missing or duplicate manifest key {key}").into());
        }
        Ok(matches[0])
    };
    if value("case")? != case {
        return Err("manifest case differs from matrix identity".into());
    }
    let (steps, dt, cells, particles) = match refinement {
        "dt" => (2000, 0.01, 32, 2048),
        "grid" => (1000, 0.02, 64, 2048),
        "particles" => (1000, 0.02, 32, 4096),
        _ => (1000, 0.02, 32, 2048),
    };
    for (key, expected) in [
        ("seed", seed),
        ("steps", steps),
        ("cells", cells),
        ("particles_per_species", particles),
    ] {
        if value(key)?.parse::<u64>()? != expected {
            return Err(format!("manifest {key} differs from matrix identity").into());
        }
    }
    if value("dt")?.parse::<f64>()? != dt {
        return Err("manifest dt differs from matrix identity".into());
    }
    Ok(())
}

pub fn summarize(root: &Path, expected_fingerprint: &str) -> Result<String> {
    let mut csv = String::from("case,refinement,mean_species1_vy,mean_species2_vy,species2_vy_ci95_halfwidth,max_relative_energy_drift,max_abs_momentum_error\n");
    for case in ["relaxation", "oscillation", "two-stream", "coupled", "magnetized"] {
        for refinement in ["base", "dt", "grid", "particles"] {
            let runs: Vec<_> = [11, 29, 47]
                .iter()
                .map(|seed| {
                    let path = root.join(format!("{case}-{refinement}-{seed}"));
                    validate_identity(&path, case, refinement, *seed)?;
                    read_run(&path, expected_fingerprint)
                })
                .collect::<Result<_>>()?;
            if matches!(case, "coupled" | "magnetized") && runs.iter().any(|r| !r[1].is_finite()) {
                return Err(format!("{case} run requires species2 velocity").into());
            }
            let mean1 = runs.iter().map(|r| r[0]).sum::<f64>() / 3.0;
            let mean2 = runs.iter().map(|r| r[1]).sum::<f64>() / 3.0;
            let ci = if case == "oscillation" {
                f64::NAN
            } else {
                4.30265 * (runs.iter().map(|r| (r[1] - mean2).powi(2)).sum::<f64>() / 2.0).sqrt()
                    / 3.0_f64.sqrt()
            };
            let energy = runs.iter().map(|r| r[2]).fold(0.0, f64::max);
            let momentum = runs.iter().map(|r| r[3]).fold(0.0, f64::max);
            writeln!(csv,"{case},{refinement},{mean1:.12e},{mean2:.12e},{ci:.12e},{energy:.12e},{momentum:.12e}")?;
        }
    }
    Ok(csv)
}
