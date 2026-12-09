use plasma_kinetic::{pic, Particle, Species};
use std::f64::consts::TAU;

fn particle(x: f64, species: usize) -> Particle {
    Particle {
        x,
        v: [0.0; 3],
        species,
    }
}

#[test]
fn sinusoidal_charge_matches_discrete_poisson() {
    let cells = 32;
    let dx = 1.0 / cells as f64;
    let species: Vec<_> = (0..cells)
        .map(|i| Species {
            mass: 1.0,
            charge: (TAU * i as f64 / cells as f64).cos(),
        })
        .collect();
    let particles: Vec<_> = (0..cells).map(|i| particle(i as f64 * dx, i)).collect();
    let field = pic::field(&particles, &species, 1.0, cells, dx).unwrap();
    let angle = TAU / cells as f64;
    let eigenvalue = 4.0 * (angle / 2.0).sin().powi(2) / dx.powi(2);
    for (i, actual) in field.electric.iter().enumerate() {
        let expected = angle.sin() / (dx * eigenvalue) * (angle * i as f64).sin();
        assert!((actual - expected).abs() < 1e-13);
    }
    assert!((field.energy - 0.25 / eigenvalue).abs() < 1e-14);
    assert!(field.removed_charge_density.abs() < 1e-15);
}

#[test]
fn net_charge_is_rejected_instead_of_hidden_in_background() {
    let species = [Species {
        mass: 1.0,
        charge: 1.0,
    }];
    assert!(pic::field(&[particle(0.2, 0)], &species, 1.0, 16, 1.0).is_err());
}

#[test]
fn cic_and_gather_are_periodic_and_total_force_vanishes() {
    let species = [
        Species {
            mass: 1.0,
            charge: 1.0,
        },
        Species {
            mass: 2.0,
            charge: -1.0,
        },
    ];
    let particles = [
        particle(0.021, 0),
        particle(0.417, 0),
        particle(0.22, 1),
        particle(0.899, 1),
    ];
    let field = pic::field(&particles, &species, 1.0, 32, 0.5).unwrap();
    let force: f64 = particles
        .iter()
        .map(|p| species[p.species].charge * pic::gather(&field, p.x))
        .sum();
    assert!(force.abs() < 1e-13);
    let shifted: Vec<_> = particles
        .iter()
        .map(|p| particle(p.x + 1.0, p.species))
        .collect();
    let shifted_field = pic::field(&shifted, &species, 1.0, 32, 0.5).unwrap();
    for (a, b) in field.electric.iter().zip(&shifted_field.electric) {
        assert!((a - b).abs() < 1e-13);
    }
    assert!(field.removed_charge_density.abs() < 1e-14);
    assert!((pic::gather(&field, -0.12) - pic::gather(&field, 0.88)).abs() < 1e-14);
}

#[test]
fn collocated_opposite_charges_have_no_self_force_and_drift_wraps() {
    let species = [
        Species {
            mass: 1.0,
            charge: 1.0,
        },
        Species {
            mass: 1.0,
            charge: -1.0,
        },
    ];
    let mut particles = [particle(0.137, 0), particle(0.137, 1)];
    let field = pic::field(&particles, &species, 1.0, 16, 1.0).unwrap();
    pic::kick(&mut particles, &species, &field, 0.1);
    assert!(particles.iter().all(|p| p.v == [0.0; 3]));
    particles[0].v = [-3.0, 2.0, 1.0];
    pic::drift(&mut particles, 1.0, 1.0);
    assert!((particles[0].x - 0.137).abs() < 1e-14);
    assert_eq!(particles[0].v, [-3.0, 2.0, 1.0]);
}

#[test]
fn cic_fractional_charge_equals_weighted_neighbor_nodes() {
    let species = [
        Species {
            mass: 1.0,
            charge: 1.0,
        },
        Species {
            mass: 1.0,
            charge: -1.0,
        },
        Species {
            mass: 1.0,
            charge: 0.75,
        },
        Species {
            mass: 1.0,
            charge: 0.25,
        },
    ];
    let fractional = [particle(2.25 / 16.0, 0), particle(0.7, 1)];
    let split = [
        particle(2.0 / 16.0, 2),
        particle(3.0 / 16.0, 3),
        particle(0.7, 1),
    ];
    let a = pic::field(&fractional, &species, 1.0, 16, 1.0).unwrap();
    let b = pic::field(&split, &species, 1.0, 16, 1.0).unwrap();
    for (left, right) in a.electric.iter().zip(&b.electric) {
        assert!((left - right).abs() < 1e-14);
    }
}

#[test]
fn isolated_particle_has_no_self_force_against_uniform_mobile_charge() {
    let cells = 32;
    let species = [
        Species {
            mass: 1.0,
            charge: 1.0,
        },
        Species {
            mass: 1.0,
            charge: -1.0 / cells as f64,
        },
    ];
    let mut particles: Vec<_> = (0..cells)
        .map(|i| particle(i as f64 / cells as f64, 1))
        .collect();
    particles.push(particle(0.137, 0));
    let field = pic::field(&particles, &species, 1.0, cells, 1.0).unwrap();
    assert!(pic::gather(&field, 0.137).abs() < 1e-13);
}
