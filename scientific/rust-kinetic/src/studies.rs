//! Public reference cases in normalized units, not fitted device parameters.
use crate::{Config, Particle, Rng, Simulation, Species};
use std::f64::consts::TAU;

pub fn reference(case: &str, count: usize, cells: usize, dt: f64, seed: u64) -> Result<Simulation, String> {
    if count < 32 || count % 2 != 0 { return Err("Use an even particle count >=32 per species".into()); }
    if cells<9 {return Err("Use at least nine cells to distinguish four positive Fourier modes".into());}
    let charged = matches!(case, "oscillation" | "two-stream" | "coupled" | "magnetized");
    if !charged && case != "relaxation" { return Err("Cases: relaxation, oscillation, two-stream, coupled, magnetized".into()); }
    let species = if charged { vec![Species{mass:1.0,charge:-1.0}, Species{mass:25.0,charge:1.0}, Species{mass:25.0,charge:0.0}] }
        else { vec![Species{mass:1.0,charge:0.0}, Species{mass:4.0,charge:0.0}] };
    let mut cross_sections = vec![vec![0.0;species.len()];species.len()];
    if case == "relaxation" { cross_sections = vec![vec![0.05;2];2]; }
    if matches!(case, "coupled" | "magnetized") { cross_sections[1][2]=0.05; cross_sections[2][1]=0.05; }
    let active = if matches!(case, "coupled" | "magnetized") {3} else {2};
    let mut rng = Rng::new(seed);
    let mut particles = Vec::with_capacity(active*count);
    for (s, sp) in species.iter().enumerate().take(active) { for i in 0..count {
        let base = TAU*(i as f64+0.5)/count as f64;
        let x = (base + if charged && s==0 {0.001*base.sin()} else {0.0}).rem_euclid(TAU);
        let mut v = [0.0;3];
        if case != "oscillation" {
            let thermal=if case=="relaxation" {0.1} else {0.25};
            for value in &mut v { *value=thermal/sp.mass.sqrt()*rng.normal(); }
        }
        if case == "two-stream" && s==0 { v[0]+=if i%2==0 {0.5} else {-0.5}; }
        if case == "relaxation" { v[1]+=if s==0 {1.0} else {-0.25}; }
        if matches!(case, "coupled" | "magnetized") && s==1 { v[1]+=1.0; }
        particles.push(Particle{x,v,species:s});
    }}
    Simulation::new(particles, Config{length:TAU,cells,weight:TAU/count as f64,dt,
        species,cross_sections,self_consistent_field:charged,
        external_e: if case=="magnetized" {[0.05,0.0,0.0]} else {[0.0;3]},
        external_b: if case=="magnetized" {[0.0,0.0,1.0]} else {[0.0;3]}},seed ^ 0x6a09e667f3bcc909)
}

/// Number-weighted species mean velocity and temperature (kB=1).
pub fn moments(sim: &Simulation, species: usize) -> ([f64;3],f64) {
    let mut mean=[0.0;3];
    let mut count=0;
    for p in sim.particles().iter().filter(|p|p.species==species) {
        count+=1; for d in 0..3 {mean[d]+=p.v[d];}
    }
    if count==0 {return ([f64::NAN;3],f64::NAN);}
    for v in &mut mean {*v/=count as f64;}
    let temperature=sim.particles().iter().filter(|p|p.species==species)
        .map(|p| (0..3).map(|d| (p.v[d]-mean[d]).powi(2)).sum::<f64>()).sum::<f64>()
        * sim.config().species[species].mass/(3.0*count as f64);
    (mean,temperature)
}
