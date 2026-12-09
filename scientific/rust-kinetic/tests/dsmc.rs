use plasma_kinetic::{dsmc::collide, Particle, Rng, Species};

fn species() -> Vec<Species> {
    vec![Species { mass: 1.0, charge: 0.0 }, Species { mass: 4.0, charge: 0.0 }]
}
fn pair() -> Vec<Particle> {
    vec![Particle { x: 0.2, v: [1.0, 0.0, 0.0], species: 0 },
         Particle { x: 0.7, v: [-1.0, 0.0, 0.0], species: 0 }]
}
fn invariants(particles: &[Particle], species: &[Species]) -> ([f64; 3], f64) {
    let mut momentum = [0.0; 3];
    let mut energy = 0.0;
    for p in particles {
        let mass = species[p.species].mass;
        for k in 0..3 {
            momentum[k] += mass * p.v[k];
            energy += 0.5 * mass * p.v[k] * p.v[k];
        }
    }
    (momentum, energy)
}

#[test]
fn elastic_scattering_conserves_multispecies_momentum_and_energy() {
    let species = species();
    let mut particles: Vec<_> = (0..100).map(|i| Particle {
        x: 0.5, v: [if i % 2 == 0 { 1.0 } else { -1.0 }, 0.3, -0.2], species: i % 2,
    }).collect();
    let before = invariants(&particles, &species);
    let mut rng = Rng::new(42);
    let mut accepted = 0;
    for _ in 0..1000 {
        accepted += collide(&mut particles, &species, 1.0, 1, 1.0,
            &[vec![1.0, 1.0], vec![1.0, 1.0]], 1e-5, &mut rng).unwrap().accepted;
    }
    assert!(accepted > 20);
    let after = invariants(&particles, &species);
    for k in 0..3 { assert!((before.0[k] - after.0[k]).abs() < 1e-10); }
    assert!((before.1 - after.1).abs() < 1e-10);
}

#[test]
fn zero_cross_sections_disable_collisions() {
    let mut particles = pair();
    let mut rng = Rng::new(7);
    let stats = collide(&mut particles, &species(), 1.0, 2, 1.0,
        &vec![vec![0.0; 2]; 2], 1e10, &mut rng).unwrap();
    assert_eq!(stats.accepted, 0);
    assert_eq!(stats.candidates, 0);
    assert_eq!(particles[0].v, [1.0, 0.0, 0.0]);
}

#[test]
fn collision_frequency_matches_pair_rate_and_timestep_refinement() {
    // One unordered pair: rate = weight/volume * sigma * relative speed = 0.2.
    // Elastic updates preserve relative speed, so this expectation stays exact.
    for (steps, dt, drift) in [(100_000, 0.1, 0.0), (200_000, 0.05, 0.0), (100_000, 0.1, 2.0)] {
        let mut particles = pair();
        // Common drift preserves both the peculiar-energy majorant and pair rate.
        for p in &mut particles { p.v[0] += drift; }
        let mut rng = Rng::new(123);
        let mut accepted = 0;
        for _ in 0..steps {
            accepted += collide(&mut particles, &species()[..1], 1.0, 1, 1.0,
                &[vec![0.1]], dt, &mut rng).unwrap().accepted;
        }
        assert!((accepted as f64 - 2000.0).abs() < 180.0, "{accepted}");
    }
}

#[test]
fn invalid_matrix_and_unsafe_timestep_are_rejected_before_updates() {
    let mut particles = pair();
    let mut rng = Rng::new(1);
    for matrix in [vec![vec![-1.0, 0.0], vec![0.0, 1.0]],
                   vec![vec![1.0, 0.5], vec![0.0, 1.0]]] {
        assert!(collide(&mut particles, &species(), 1.0, 1, 1.0,
            &matrix, 0.01, &mut rng).is_err());
    }
    assert!(collide(&mut particles, &species(), 1.0, 1, 1.0,
        &vec![vec![1.0; 2]; 2], 1.0, &mut rng).unwrap_err().contains("refine timestep"));
    assert_eq!(particles[0].v, [1.0, 0.0, 0.0]);
}

#[test]
fn inactive_light_species_does_not_set_heavy_collision_speed_bound() {
    let species = vec![Species { mass: 0.001, charge: -1.0 },
        Species { mass: 25.0, charge: 1.0 }];
    let mut particles = vec![
        Particle { x: 0.5, v: [0.0; 3], species: 0 },
        Particle { x: 0.5, v: [1.0, 0.0, 0.0], species: 1 },
        Particle { x: 0.5, v: [-1.0, 0.0, 0.0], species: 1 },
    ];
    // Only heavy-heavy scattering is enabled. The active bound is sigma*g=0.2,
    // yielding (N-1)*sigma*g*dt=0.04. A light-mass global bound would exceed 8.
    let old_rate_dt = 2.0 * 0.1 * 2.0 * (50.0_f64 / 0.001).sqrt() * 0.1;
    assert!(old_rate_dt > 0.2);
    let stats = collide(&mut particles, &species, 1.0, 1, 1.0,
        &[vec![0.0, 0.0], vec![0.0, 0.1]], 0.1, &mut Rng::new(3)).unwrap();
    assert!((stats.max_rate_dt - 0.04).abs() < 1e-14);
    assert_eq!(particles[0].v, [0.0; 3]);
}

#[test]
fn exact_pair_majorant_remains_safe_under_repeated_roundoff() {
    let mut particles = pair();
    let mut rng = Rng::new(99);
    let mut accepted = 0;
    for _ in 0..200_000 {
        accepted += collide(&mut particles, &species()[..1], 1.0, 1, 1.0,
            &[vec![1.0]], 0.09, &mut rng).unwrap().accepted;
    }
    // The two-particle energy bound equals actual relative speed analytically.
    // Repeated random rotations must not cause a probability-above-one failure.
    let expected = 200_000.0 * 2.0 * 0.09;
    assert!((accepted as f64 - expected).abs() < 5.0 * expected.sqrt());
    assert!((invariants(&particles, &species()).1 - 1.0).abs() < 1e-10);
}
