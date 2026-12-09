use plasma_kinetic::{cylinder::Cylinder, finite::{Config, Vessel}};

fn config() -> Config {
    Config {
        geometry: Cylinder { radius: 1.0, length: 2.0, product_radius: 0.4,
            temperature: 1.0, omega: 1.0, accommodation: 1.0 },
        masses: vec![6.0, 7.0], cross_sections: vec![vec![0.2; 2]; 2],
        feed_fractions: vec![0.5, 0.5], feed_temperature: 1.0,
        arrival_rate: 128.0, weight: 1.0/128.0, dt: 0.01, cells: [3, 8, 4],
    }
}

fn check_balances(v: &Vessel) {
    let (counts, energy, angular) = v.residuals();
    assert_eq!(counts, vec![0, 0]);
    let l = v.ledger();
    let energy_scale = l.feed.energy.abs() + l.wall_energy.abs();
    let angular_scale = l.feed.angular.abs() + l.wall_angular.abs()
        + l.collision_angular_defect.abs();
    assert!(energy.abs() <= 1e-10*energy_scale.max(1.0), "energy residual {energy}");
    assert!(angular.abs() <= 1e-10*angular_scale.max(1.0), "angular residual {angular}");
    let heat = l.wall_energy - v.config().geometry.omega*l.wall_angular;
    assert!((l.wall_heat-heat).abs() <= 1e-10*heat.abs().max(1.0));
    assert!(v.is_accepted());
}

#[test]
fn rotating_collisional_vessel_closes_whole_system_ledgers() {
    let mut v = Vessel::new(config(), 11).unwrap();
    for step in 1..=1000 {
        v.step().unwrap();
        if step % 100 == 0 { check_balances(&v); }
    }
    let l = v.ledger();
    assert!(l.collisions > 0);
    assert!(l.collision_angular_defect.abs() > 1e-12,
        "finite-cell collision angular defect must remain visible in the ledger");
    assert!(l.wall_hits > 0);
    assert!(l.product.count() > 0 && l.backflow.count() > 0);
    let purity = l.product.counts[0] as f64/l.product.count() as f64;
    assert!(purity > 0.0 && purity < 1.0);
    assert!(l.product.count() as f64/v.time() > 0.0);
    assert!(l.backflow.count() as f64/v.time() > 0.0);
    assert!(l.product.residence > 0.0 && l.backflow.residence > 0.0);
}

#[test]
fn specular_collisionless_control_has_no_wall_energy_or_torque() {
    let mut c = config();
    c.geometry.accommodation = 0.0;
    c.cross_sections = vec![vec![0.0; 2]; 2];
    let mut v = Vessel::new(c, 11).unwrap();
    for _ in 0..1000 { v.step().unwrap(); }
    check_balances(&v);
    let l = v.ledger();
    assert_eq!(l.collisions, 0);
    assert!(l.wall_hits > 0);
    assert!(l.wall_energy.abs() < 1e-10);
    assert!(l.wall_angular.abs() < 1e-10);
    assert_eq!(l.collision_angular_defect, 0.0);
    assert!(l.product.count() > 0 && l.waste.count() > 0);
    assert_eq!(l.backflow.count(), 0);
}

#[test]
fn poisson_feed_has_flux_energy_and_species_moments() {
    let mut c = config();
    c.arrival_rate = 20_000.0;
    c.geometry.accommodation = 0.0;
    c.cross_sections = vec![vec![0.0; 2]; 2];
    let mut v = Vessel::new(c, 92).unwrap();
    for _ in 0..100 { v.step().unwrap(); }
    check_balances(&v);
    let feed = &v.ledger().feed;
    let n = feed.count() as f64;
    let expected = v.config().arrival_rate*v.time();
    assert!((n-expected).abs() < 5.0*expected.sqrt());
    assert!((feed.counts[0] as f64/n - 0.5).abs() < 0.02);
    // Two Gaussian transverse components and a Rayleigh incoming normal give 2T.
    let mean_energy = feed.energy/(n*v.config().weight);
    assert!((mean_energy-2.0*v.config().feed_temperature).abs() < 0.06);
}

#[test]
fn malformed_and_stale_empty_feed_configs_are_rejected() {
    let valid = config();
    let invalid = [
        Config { feed_fractions: vec![], ..valid.clone() },
        Config { masses: vec![], cross_sections: vec![], feed_fractions: vec![], ..valid.clone() },
        Config { feed_fractions: vec![1.0], ..valid.clone() },
        Config { feed_fractions: vec![0.2, 0.2], ..valid.clone() },
        Config { feed_fractions: vec![-0.1, 1.1], ..valid.clone() },
        Config { feed_fractions: vec![f64::NAN, 0.5], ..valid.clone() },
        Config { cells: [0, 8, 4], ..valid.clone() },
        Config { dt: 0.0, ..valid.clone() },
        Config { arrival_rate: f64::INFINITY, ..valid.clone() },
        Config { feed_temperature: 0.0, ..valid.clone() },
        Config { cross_sections: vec![vec![0.2]], ..valid },
    ];
    for c in invalid { assert!(Vessel::new(c, 11).is_err()); }
}

#[test]
fn feed_stream_is_invariant_under_timestep_partitioning() {
    let mut coarse = config();
    coarse.geometry.accommodation = 0.0;
    coarse.cross_sections = vec![vec![0.0; 2]; 2];
    let mut fine = coarse.clone();
    fine.dt = 0.005;
    let mut coarse = Vessel::new(coarse, 11).unwrap();
    let mut fine = Vessel::new(fine, 11).unwrap();
    for _ in 0..1000 { coarse.step().unwrap(); }
    for _ in 0..2000 { fine.step().unwrap(); }
    check_balances(&coarse);
    check_balances(&fine);
    let a = &coarse.ledger().feed;
    let b = &fine.ledger().feed;
    assert_eq!(a.counts, b.counts);
    // Every feed draw occurs in the same order on its dedicated random stream.
    assert_eq!(a.energy, b.energy);
    assert_eq!(a.angular, b.angular);
    assert_eq!(a.residence, b.residence);
}
