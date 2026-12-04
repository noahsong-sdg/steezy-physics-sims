#[path = "../src/analysis.rs"]
mod analysis;
use std::{
    fs,
    path::PathBuf,
    sync::atomic::{AtomicUsize, Ordering},
};
static NEXT: AtomicUsize = AtomicUsize::new(0);
struct Fixture(PathBuf);
impl Fixture {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!(
            "kinetic-analysis-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&path).unwrap();
        Self(path)
    }
    fn run(&self, name: &str, vy: f64) -> PathBuf {
        let path = self.0.join(name);
        fs::create_dir_all(&path).unwrap();
        let parts: Vec<_> = name.rsplitn(3, '-').collect();
        let identity = if parts.len() == 3 {
            let (steps, dt, cells, count) = match parts[1] {
                "dt" => (2000, 0.01, 32, 2048),
                "grid" => (1000, 0.02, 64, 2048),
                "particles" => (1000, 0.02, 32, 4096),
                _ => (1000, 0.02, 32, 2048),
            };
            format!("case={}\nseed={}\nsteps={steps}\ndt={dt}\ncells={cells}\nparticles_per_species={count}\n", parts[2], parts[0])
        } else {
            String::new()
        };
        fs::write(
            path.join("manifest.txt"),
            format!("status=running\nsource_fnv1a64=current\n{identity}status=complete\n"),
        )
        .unwrap();
        fs::write(path.join("history.csv"), format!("time,total,px,py,pz,species1_vy,species2_vy,species0_temperature,species1_temperature\n0,10,1,2,3,1,{vy},0,0\n20,10.1,1.01,2,3,2,{vy},0,0\n")).unwrap();
        path
    }
}
impl Drop for Fixture {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}

#[test]
fn rejects_stale_preexisting_and_incomplete_runs() {
    let f = Fixture::new();
    let p = f.run("run", 1.0);
    assert!(analysis::read_run(&p, "new-source").is_err());
    fs::write(
        p.join("manifest.txt"),
        "status=running\nsource_fnv1a64=current\n",
    )
    .unwrap();
    assert!(analysis::read_run(&p, "current").is_err());
    fs::write(
        p.join("manifest.txt"),
        "status=complete\nsource_fnv1a64=current\nstatus=failed\n",
    )
    .unwrap();
    assert!(analysis::read_run(&p, "current").is_err());
}

#[test]
fn validates_headers_rows_finite_diagnostics_and_physical_time() {
    let f = Fixture::new();
    let p = f.run("run", f64::NAN);
    assert!(analysis::read_run(&p, "current").is_ok());
    let valid = fs::read_to_string(p.join("history.csv")).unwrap();
    for broken in [
        valid.replace("species0_temperature", "unknown"),
        valid.replace("20,10.1", "20"),
        valid.replace("20,10.1", "20,NaN"),
        valid.replace("20,10.1", "20,-1"),
        valid.replace("20,10.1", "19,10.1"),
        valid.replace("20,10.1,1.01", "20,10.1,inf"),
        valid.replace("20,10.1", "0,10.1"),
    ] {
        fs::write(p.join("history.csv"), broken).unwrap();
        assert!(analysis::read_run(&p, "current").is_err());
    }
}

#[test]
fn summarizes_all_seeds_with_student_t_and_deterministic_nan() {
    let f = Fixture::new();
    for case in ["relaxation", "oscillation", "two-stream", "coupled"] {
        for label in ["base", "dt", "grid", "particles"] {
            for (seed, vy) in [(11, 1.0), (29, 2.0), (47, 3.0)] {
                f.run(
                    &format!("{case}-{label}-{seed}"),
                    if case == "coupled" {
                        vy
                    } else if case == "oscillation" {
                        1.0
                    } else {
                        f64::NAN
                    },
                );
            }
        }
    }
    let csv = analysis::summarize(&f.0, "current").unwrap();
    assert_eq!(csv.lines().count(), 17);
    let coupled: Vec<_> = csv
        .lines()
        .find(|l| l.starts_with("coupled,base,"))
        .unwrap()
        .split(',')
        .collect();
    assert_eq!(coupled[2].parse::<f64>().unwrap(), 2.0);
    assert_eq!(coupled[3].parse::<f64>().unwrap(), 2.0);
    assert!((coupled[4].parse::<f64>().unwrap() - 4.30265 / 3.0_f64.sqrt()).abs() < 1e-11);
    assert!((coupled[5].parse::<f64>().unwrap() - 0.01).abs() < 1e-12);
    assert!((coupled[6].parse::<f64>().unwrap() - 0.01).abs() < 1e-12);
    assert!(csv
        .lines()
        .filter(|l| l.starts_with("oscillation,"))
        .all(|l| l.split(',').nth(4) == Some("NaN")));
    let manifest_path = f.0.join("relaxation-base-11/manifest.txt");
    let valid = fs::read_to_string(&manifest_path).unwrap();
    for (key, replacement) in [
        ("case=relaxation", "case=coupled"),
        ("seed=11", "seed=29"),
        ("steps=1000", "steps=2000"),
        ("dt=0.02", "dt=0.01"),
        ("cells=32", "cells=64"),
        ("particles_per_species=2048", "particles_per_species=4096"),
    ] {
        fs::write(&manifest_path, valid.replace(key, replacement)).unwrap();
        assert!(
            analysis::summarize(&f.0, "current").is_err(),
            "accepted incorrect {key}"
        );
    }
    fs::write(&manifest_path, valid).unwrap();
    fs::remove_file(f.0.join("coupled-base-11/history.csv")).unwrap();
    assert!(analysis::summarize(&f.0, "current").is_err());
}
