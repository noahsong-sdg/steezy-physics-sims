use plasma_kinetic::{pic, studies, Config, Particle, Simulation, Species};
use std::f64::consts::TAU;

fn diagnostics(sim: &Simulation) -> (f64, f64) {
    let c = sim.config();
    let field = pic::field(sim.particles(), &c.species, c.length, c.cells, c.weight).unwrap();
    let mode = field
        .electric
        .iter()
        .enumerate()
        .map(|(i, e)| e * (TAU * i as f64 / c.cells as f64).sin())
        .sum::<f64>()
        * 2.0
        / c.cells as f64;
    (mode, field.energy + sim.kinetic_energy())
}

#[test]
fn cold_plasma_frequency_energy_and_momentum() {
    for cells in [32, 64] {
        let mut sim = studies::reference("oscillation", 512, cells, 0.02, 7).unwrap();
        let (initial, energy) = diagnostics(&sim);
        let mut previous = initial;
        let mut crossing = None;
        let mut max_energy_error: f64 = 0.0;
        for _ in 0..500 {
            sim.step().unwrap();
            let (mode, total) = diagnostics(&sim);
            max_energy_error = max_energy_error.max((total / energy - 1.0).abs());
            if crossing.is_none() && mode * initial <= 0.0 {
                crossing = Some(
                    sim.time() - sim.config().dt + sim.config().dt * previous / (previous - mode),
                );
            }
            previous = mode;
            assert!(sim.momentum().iter().all(|p| p.abs() < 1e-12));
        }
        let measured = std::f64::consts::FRAC_PI_2 / crossing.unwrap();
        let continuum = (1.0_f64 + 1.0 / 25.0).sqrt();
        println!("cells={cells}: omega={measured}, continuum={continuum}, max energy drift={max_energy_error}");
        assert!(
            (measured / continuum - 1.0).abs() < 0.02,
            "cells={cells}, omega={measured}"
        );
        assert!(
            max_energy_error < 0.02,
            "cells={cells}, energy drift={max_energy_error}"
        );
    }
}

fn endpoint(dt: f64) -> f64 {
    let mut sim = studies::reference("oscillation", 512, 32, dt, 7).unwrap();
    for _ in 0..(10.0 / dt).round() as usize {
        sim.step().unwrap();
    }
    // A particle displacement moment, independent of the field diagnostic.
    sim.particles()
        .iter()
        .take(512)
        .enumerate()
        .map(|(i, p)| {
            let base = TAU * (i as f64 + 0.5) / 512.0;
            (p.x - base) * base.sin()
        })
        .sum::<f64>()
        / 512.0
}

#[test]
fn time_refinement_is_second_order_at_fixed_grid() {
    let fine = endpoint(0.005);
    let coarse_error = (endpoint(0.04) - fine).abs();
    let medium_error = (endpoint(0.02) - fine).abs();
    println!("endpoint errors: dt=.04 {coarse_error}, dt=.02 {medium_error}");
    assert!(
        coarse_error > 3.0 * medium_error,
        "errors: {coarse_error}, {medium_error}"
    );
    assert!(medium_error < 1e-7, "error={medium_error}");
}

#[test]
fn cold_counterstreaming_beams_follow_linear_dispersion_growth() {
    let count = 1024;
    let mut particles = Vec::new();
    for beam in [-0.5, 0.5] {
        for i in 0..count {
            let x = TAU * (i as f64 + 0.5) / count as f64;
            particles.push(Particle {
                x: x + 1e-7 * x.sin(),
                v: [beam, 0.0, 0.0],
                species: 0,
            });
        }
    }
    for i in 0..2 * count {
        particles.push(Particle {
            x: TAU * (i as f64 + 0.5) / (2 * count) as f64,
            v: [0.0; 3],
            species: 1,
        });
    }
    let config = Config { external_e: [0.0;3], external_b: [0.0;3],
        length: TAU,
        cells: 64,
        weight: TAU / (2 * count) as f64,
        dt: 0.04,
        species: vec![
            Species {
                mass: 1.0,
                charge: -1.0,
            },
            Species {
                mass: 1e12,
                charge: 1.0,
            },
        ],
        cross_sections: vec![vec![0.0; 2]; 2],
        self_consistent_field: true,
    };
    let mut sim = Simulation::new(particles, config, 9).unwrap();
    // Initial displacement also excites stable modes. Measure after 16 time
    // units, when the unstable mode dominates, and before nonlinear trapping.
    let mut early = 0.0;
    for step in 1..=600 {
        sim.step().unwrap();
        if step == 400 {
            early = diagnostics(&sim).0.abs();
        }
    }
    let growth = (diagnostics(&sim).0.abs() / early).ln() / 8.0;
    // Equal cold beams: 1 - [1/(omega-kv)^2 + 1/(omega+kv)^2]/2 = 0.
    let a = 0.25_f64;
    let expected = ((1.0 + 8.0 * a).sqrt() - 1.0 - 2.0 * a).sqrt() / 2.0_f64.sqrt();
    println!("two-stream growth={growth}, cold theory={expected}");
    assert!(
        (growth / expected - 1.0).abs() < 0.08,
        "growth={growth}, cold theory={expected}"
    );
}
