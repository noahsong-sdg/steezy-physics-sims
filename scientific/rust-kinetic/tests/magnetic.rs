use plasma_kinetic::{Config, Particle, Simulation, Species, magnetic};

fn simulation(dt: f64, e: [f64;3], b: [f64;3], v: [f64;3]) -> Simulation {
    Simulation::new(vec![Particle{x:5.0,v,species:0}], Config {
        length:100.0,cells:4,weight:2.0,dt,species:vec![Species{mass:1.0,charge:1.0}],
        cross_sections:vec![vec![0.0]],self_consistent_field:false,external_e:e,external_b:b,
    }, 1).unwrap()
}

#[test]
fn uniform_b_preserves_speed_and_converges_in_phase_and_orbit() {
    let mut errors=Vec::new();
    for steps in [20,40,80] {
        let mut sim=simulation(1.0/steps as f64,[0.0;3],[0.0,0.0,1.0],[1.0,0.0,0.0]);
        for _ in 0..steps {sim.step().unwrap();}
        let p=&sim.particles()[0];
        assert!((sim.kinetic_energy()-1.0).abs()<1e-13);
        assert_eq!(sim.external_work(),0.0);
        let phase=(p.v[0]-1.0_f64.cos()).hypot(p.v[1]+1.0_f64.sin());
        let orbit=(p.x-5.0-1.0_f64.sin()).abs();
        errors.push((phase,orbit));
    }
    for pair in errors.windows(2) {
        assert!(pair[0].0/pair[1].0>3.9);
        assert!(pair[0].1/pair[1].1>3.9);
    }
}

#[test]
fn parallel_e_accelerates_and_external_work_closes() {
    let mut sim=simulation(0.02,[0.0,0.0,0.3],[0.0,0.0,2.0],[1.0,0.0,0.5]);
    let initial=sim.kinetic_energy();
    for _ in 0..100 {sim.step().unwrap();}
    assert!((sim.particles()[0].v[2]-1.1).abs()<1e-13);
    assert!((sim.kinetic_energy()-initial-sim.external_work()).abs()<1e-12);
}

#[test]
fn crossed_fields_follow_analytic_drift() {
    let mut sim=simulation(0.001,[0.2,0.0,0.0],[0.0,0.0,1.0],[0.0;3]);
    let initial=sim.kinetic_energy();
    for _ in 0..1000 {sim.step().unwrap();}
    let p=&sim.particles()[0];
    assert!((p.v[0]-0.2*1.0_f64.sin()).abs()<1e-8);
    assert!((p.v[1]-0.2*(1.0_f64.cos()-1.0)).abs()<1e-8);
    assert!((p.x-5.0-0.2*(1.0-1.0_f64.cos())).abs()<1e-8);
    assert!((sim.kinetic_energy()-initial-sim.external_work()).abs()<1e-13);
    // The force-free E cross B velocity is an exact fixed point.
    let mut drift=simulation(0.1,[0.2,0.0,0.0],[0.0,0.0,1.0],[0.0,-0.2,0.0]);
    for _ in 0..100 {drift.step().unwrap();}
    assert!(drift.particles()[0].v[0].abs()<1e-14);
    assert!((drift.particles()[0].v[1]+0.2).abs()<1e-14);
}

#[test]
fn electric_work_partition_and_neutral_response() {
    let species=Species{mass:2.0,charge:-1.0};
    let mut p=Particle{x:0.0,v:[0.7,-0.3,0.1],species:0};
    let before=p.v.iter().map(|v|v*v).sum::<f64>();
    let (external,internal)=magnetic::boris(&mut p,&species,[0.4,0.1,0.0],[0.0,0.0,1.0],0.2,0.1,1.0);
    let after=p.v.iter().map(|v|v*v).sum::<f64>();
    assert!((after-before-external-internal).abs()<1e-14);
    let old=p.v;
    magnetic::boris(&mut p,&Species{mass:2.0,charge:0.0},[0.4,0.1,0.0],[0.0,0.0,1.0],0.2,0.1,1.0);
    assert_eq!(old,p.v);
}

#[test]
fn rejects_nonfinite_prescribed_fields() {
    let config=simulation(0.1,[0.0;3],[0.0;3],[0.0;3]).config().clone();
    for electric in [true,false] {
        let mut invalid=config.clone();
        if electric {invalid.external_e[1]=f64::NAN;} else {invalid.external_b[2]=f64::INFINITY;}
        assert!(Simulation::new(vec![],invalid,1).is_err());
    }
}

#[test]
fn both_charge_signs_and_ion_mass_follow_lorentz_force() {
    for (mass,charge) in [(1.0,-1.0),(25.0,1.0)] {
        let species=Species{mass,charge};
        let mut p=Particle{x:0.0,v:[1.0,0.0,0.0],species:0};
        magnetic::boris(&mut p,&species,[0.0;3],[0.0,0.0,1.0],0.0,0.01,1.0);
        let phase=2.0*(0.005*charge/mass).atan();
        assert!((p.v[0]-phase.cos()).abs()<1e-14);
        assert!((p.v[1]+phase.sin()).abs()<1e-14);
    }
}

#[test]
fn magnetized_reference_couples_all_three_species() {
    let mut sim=plasma_kinetic::studies::reference("magnetized",32,16,0.01,7).unwrap();
    assert_eq!(sim.particles().len(),96);
    assert!(sim.config().cross_sections[1][2]>0.0);
    for _ in 0..20 {sim.step().unwrap();}
    assert!(sim.is_accepted());
    assert!(sim.external_work().is_finite());
    assert!(sim.self_electric_work().is_finite());
}

#[test]
fn prescribed_impulse_closes_momentum_for_magnetic_crossed_and_coupled_cases() {
    let mut cases=vec![
        simulation(0.01,[0.0;3],[0.0,0.0,1.0],[1.0,0.3,0.0]),
        simulation(0.01,[0.2,0.1,0.0],[0.0,0.0,1.0],[1.0,0.3,0.0]),
        plasma_kinetic::studies::reference("magnetized",64,16,0.01,11).unwrap(),
    ];
    for sim in &mut cases {
        let initial=sim.momentum();
        for _ in 0..100 {sim.step().unwrap();}
        let momentum=sim.momentum();let impulse=sim.external_impulse();
        for d in 0..3 {assert!((momentum[d]-initial[d]-impulse[d]).abs()<1e-11);}
    }
}

#[test]
fn work_overflow_is_terminal_and_does_not_advance_accepted_time() {
    let mut sim=simulation(0.1,[1e308,0.0,0.0],[0.0;3],[0.0;3]);
    assert!(sim.step().is_err());
    assert!(!sim.is_accepted());assert_eq!(sim.time(),0.0);
    assert!(sim.step().is_err());
}
