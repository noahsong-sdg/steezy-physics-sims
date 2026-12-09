use plasma_kinetic::{pic, studies, Config, Particle, Simulation, Species};

fn field_energy(sim: &Simulation) -> f64 {
    let c = sim.config();
    pic::field(sim.particles(), &c.species, c.length, c.cells, c.weight).unwrap().energy
}

#[test]
fn coupled_field_and_collision_path_transfers_transverse_momentum() {
    let mut sim = studies::reference("coupled", 512, 16, 0.02, 11).unwrap();
    let mut control_config = sim.config().clone();
    for row in &mut control_config.cross_sections { row.fill(0.0); }
    let mut control = Simulation::new(sim.particles().to_vec(), control_config, 11).unwrap();
    let initial_ion = studies::moments(&sim, 1).0[1];
    let initial_neutral = studies::moments(&sim, 2).0[1];
    assert!(initial_neutral.abs() < 0.01);
    let initial_momentum = sim.momentum();
    let initial_energy = sim.kinetic_energy() + field_energy(&sim);
    let mut maximum_energy_error: f64 = 0.0;
    let mut maximum_field_energy: f64 = 0.0;
    let mut collisions = 0;
    for _ in 0..500 {
        collisions += sim.step().unwrap();
        control.step().unwrap();
        let field = field_energy(&sim);
        maximum_field_energy = maximum_field_energy.max(field);
        maximum_energy_error = maximum_energy_error.max(
            (sim.kinetic_energy() + field - initial_energy).abs() / initial_energy);
        for (p, initial) in sim.momentum().iter().zip(initial_momentum) {
            assert!((p - initial).abs() < 1e-10 * initial.abs().max(1.0));
        }
    }
    let ion = studies::moments(&sim, 1).0[1];
    let neutral = studies::moments(&sim, 2).0[1];
    // Resolve at least 5% of the unit initial drift; control has no transverse force.
    assert!(collisions > 0);
    assert!(neutral - initial_neutral > 0.05);
    assert!(initial_ion - ion > 0.05);
    assert!((studies::moments(&control, 1).0[1] - initial_ion).abs() < 1e-12);
    assert!((studies::moments(&control, 2).0[1] - initial_neutral).abs() < 1e-12);
    assert!(maximum_field_energy > 1e-6);
    // This finite-grid PIC check bounds total energy error to 0.1%; it is not exact conservation.
    assert!(maximum_energy_error < 1e-3, "relative energy error {maximum_energy_error}");
    eprintln!("collisions={collisions}, ion_vy={ion}, neutral_vy={neutral}, peak_field={maximum_field_energy}, max_relative_energy_error={maximum_energy_error}");
}

#[test]
fn failed_second_collision_half_step_is_terminal() {
    // Drift brings particles from separate collision cells into the same cell.
    let particles = vec![
        Particle { x: 0.05, v: [2.0, 0.0, 0.0], species: 0 },
        Particle { x: 0.45, v: [-2.0, 0.0, 0.0], species: 0 },
    ];
    let config = Config { external_e: [0.0;3], external_b: [0.0;3], length: 1.0, cells: 4, dt: 0.1, weight: 1.0,
        species: vec![Species { mass: 1.0, charge: 0.0 }],
        cross_sections: vec![vec![0.3]], self_consistent_field: false };
    let mut sim = Simulation::new(particles, config, 1).unwrap();
    assert!(sim.is_accepted());
    assert!(sim.step().unwrap_err().contains("refine timestep"));
    assert!(!sim.is_accepted());
    let failed_particles = sim.particles().to_vec();
    let failed_time = sim.time();
    assert!(sim.step().is_err());
    assert!(!sim.is_accepted());
    assert_eq!(sim.time(), failed_time);
    for (p, old) in sim.particles().iter().zip(failed_particles) {
        assert_eq!(p.x, old.x);
        assert_eq!(p.v, old.v);
    }
}
