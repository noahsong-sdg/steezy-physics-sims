use plasma_kinetic::{Rng, cylinder::{Cylinder, Exit, Molecule, fly}};

fn geometry() -> Cylinder {
    Cylinder { radius: 1.0, length: 10.0, product_radius: 0.5,
        temperature: 2.0, omega: 0.0, accommodation: 0.0 }
}
fn molecule(position: [f64; 3], velocity: [f64; 3]) -> Molecule {
    Molecule { position, velocity, species: 0 }
}
fn close(a: f64, b: f64) { assert!((a-b).abs() < 1e-10, "{a} != {b}"); }

#[test]
fn exact_ballistic_exits_and_aperture_boundary() {
    let g = geometry();
    for (r, z, vz, expected) in [(0.2, 0.0, 2.0, Exit::Product),
        (0.5, 0.0, 2.0, Exit::Waste), (0.1, 4.0, -2.0, Exit::Backflow)] {
        let mut p = molecule([r, 0.0, z], [0.0, 0.0, vz]);
        let f = fly(&mut p, &g, 1.0, 5.0, &mut Rng::new(1)).unwrap();
        assert_eq!(f.exit, Some(expected));
        assert_eq!(f.wall_hits, 0);
        close(p.position[2], if vz < 0.0 {0.0} else {10.0});
    }
}

#[test]
fn repeated_specular_hits_preserve_energy_and_angular_momentum() {
    let g = geometry();
    let mut p = molecule([0.0, 0.0, 5.0], [1.0, 0.0, 0.0]);
    let f = fly(&mut p, &g, 3.0, 10.0, &mut Rng::new(2)).unwrap();
    assert_eq!(f.wall_hits, 5);
    assert_eq!(f.exit, None);
    close(p.position[0], 0.0);
    close(p.velocity[0], -1.0);
    close(f.wall_energy, 0.0);
    close(f.wall_angular_momentum, 0.0);
    close(f.wall_heat, 0.0);
    let mut oblique = molecule([0.3, 0.0, 5.0], [1.0, 0.4, 0.0]);
    let f = fly(&mut oblique, &g, 3.0, 20.0, &mut Rng::new(3)).unwrap();
    assert!(f.wall_hits > 5);
    close(f.wall_energy, 0.0);
    close(f.wall_angular_momentum, 0.0);
}

#[test]
fn wall_inward_start_and_corner_exit() {
    let g = geometry();
    let mut p = molecule([1.0, 0.0, 5.0], [-1.0, 0.0, 0.0]);
    let f = fly(&mut p, &g, 1.0, 1.0, &mut Rng::new(1)).unwrap();
    assert_eq!(f.wall_hits, 0);
    close(p.position[0], 0.0);
    let mut corner = molecule([0.0, 0.0, 9.0], [1.0, 0.0, 1.0]);
    let f = fly(&mut corner, &g, 1.0, 1.0, &mut Rng::new(1)).unwrap();
    assert_eq!(f.exit, Some(Exit::Waste));
    assert_eq!(f.wall_hits, 0);
}

#[test]
fn diffuse_flux_moments_rotation_and_heat_work() {
    let mut g = geometry();
    g.accommodation = 1.0;
    g.omega = 3.0;
    let mut rng = Rng::new(812);
    let mut sum = [0.0; 5];
    let samples = 50_000;
    for _ in 0..samples {
        let mut p = molecule([1.0, 0.0, 5.0], [1.0, 0.0, 0.0]);
        let f = fly(&mut p, &g, 2.0, 0.0, &mut rng).unwrap();
        assert_eq!(f.wall_hits, 1);
        assert!(p.velocity[0] <= 0.0);
        close(f.wall_heat, f.wall_energy - g.omega*f.wall_angular_momentum);
        sum[0] -= p.velocity[0];
        sum[1] += p.velocity[0].powi(2);
        sum[2] += p.velocity[1];
        sum[3] += (p.velocity[1]-3.0).powi(2);
        sum[4] += p.velocity[2].powi(2);
    }
    let means = sum.map(|x| x/samples as f64);
    for (actual, expected) in means.into_iter().zip([
        (std::f64::consts::PI/2.0).sqrt(), 2.0, 3.0, 1.0, 1.0]) {
        assert!((actual-expected).abs() < 0.03, "{actual} != {expected}");
    }
}

#[test]
fn invalid_states_and_grazing_without_progress_are_rejected() {
    let g = geometry();
    for p in [molecule([1.01, 0.0, 1.0], [0.0; 3]),
        molecule([0.0, 0.0, -0.01], [0.0; 3]),
        molecule([0.0, 0.0, 1.0], [f64::NAN, 0.0, 0.0]),
        molecule([1.0, 0.0, 1.0], [0.0, 1.0, 0.0])] {
        assert!(fly(&mut p.clone(), &g, 1.0, 1.0, &mut Rng::new(0)).is_err());
    }
    for mass in [0.0, -1.0, f64::NAN] {
        assert!(fly(&mut molecule([0.0, 0.0, 1.0], [0.0; 3]),
            &g, mass, 1.0, &mut Rng::new(0)).is_err());
    }
    for invalid in [Cylinder { radius: 0.0, ..g.clone() },
        Cylinder { temperature: -1.0, ..g.clone() },
        Cylinder { product_radius: 2.0, ..g.clone() },
        Cylinder { accommodation: 1.1, ..g.clone() }] {
        assert!(fly(&mut molecule([0.0, 0.0, 1.0], [0.0; 3]),
            &invalid, 1.0, 1.0, &mut Rng::new(0)).is_err());
    }
}

#[test]
fn near_wall_root_and_many_collisions_have_no_event_cap() {
    let g = geometry();
    let mut p = molecule([1.0 - 1e-12, 0.0, 5.0], [1.0, 0.0, 0.0]);
    let f = fly(&mut p, &g, 1.0, 1e-9, &mut Rng::new(5)).unwrap();
    assert_eq!(f.wall_hits, 1);
    assert!(p.position[0] < 1.0);
    let mut p = molecule([0.0, 0.0, 5.0], [1.0, 0.0, 0.0]);
    let f = fly(&mut p, &g, 1.0, 20_002.0, &mut Rng::new(5)).unwrap();
    assert_eq!(f.wall_hits, 10_001);
    close(p.position[0], 0.0);
}

#[test]
fn oblique_wall_roundoff_remains_valid_across_calls() {
    let g = Cylinder { radius: 0.37, product_radius: 0.1, ..geometry() };
    let angle: f64 = 0.017554915878794115;
    let mut p = molecule([0.0, 0.0, 5.0], [angle.cos(), angle.sin(), 0.0]);
    let mut rng = Rng::new(2);
    let first = fly(&mut p, &g, 1.0, g.radius, &mut rng).unwrap();
    assert_eq!(first.wall_hits, 1);
    close(first.elapsed, g.radius);
    let next = fly(&mut p, &g, 1.0, 0.1, &mut rng).unwrap();
    assert_eq!(next.wall_hits, 0);
    assert!(p.position[0].hypot(p.position[1]) < g.radius);
    // The tolerance must not admit an actually displaced particle.
    p.position = [g.radius * (1.0 + 1e-12), 0.0, 5.0];
    assert!(fly(&mut p, &g, 1.0, 0.1, &mut rng).is_err());
}

#[test]
fn elapsed_time_stops_at_exit_after_reflections() {
    let g = geometry();
    let mut p = molecule([0.0, 0.0, 5.0], [1.0, 0.0, 2.0]);
    let f = fly(&mut p, &g, 1.0, 8.0, &mut Rng::new(0)).unwrap();
    assert_eq!(f.wall_hits, 1);
    assert_eq!(f.exit, Some(Exit::Waste));
    close(f.elapsed, 2.5);
    let mut p = molecule([0.0, 0.0, 5.0], [1.0, 0.0, 0.0]);
    let f = fly(&mut p, &g, 1.0, 8.0, &mut Rng::new(0)).unwrap();
    close(f.elapsed, 8.0);
}
