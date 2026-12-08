//! Live demo: does a rotating-wall vessel separate Li-6 from Li-7, and when?
//!
//! Edit the constants below, then run from scientific/rust-kinetic:
//!     cargo run --release --example vessel_live
//!
//! Model (src/finite.rs, src/cylinder.rs): DSMC neutral gas, normalized units (k_B = 1).
//! Feed enters at z = 0 (uniform over the radius, Maxwellian at FEED_TEMPERATURE). At z = LENGTH a
//! particle leaves as PRODUCT if r < PRODUCT_RADIUS, else as WASTE. Moving back through z = 0 is
//! BACKFLOW. The side wall rotates at OMEGA and reflects diffusely at TEMPERATURE.
//!
//! Hypothesis under test: separation needs collisions. With few collisions (Knudsen number Kn ≫ 1) the
//! gas never reaches the rotating Boltzmann profile n_s ∝ exp(m_s ω² r² / 2T), so the measured
//! separation stays near 1 whatever OMEGA is. Raising SIGMA lowers Kn.

use plasma_kinetic::{
    cylinder::Cylinder,
    finite::{Config, Vessel},
};

// ---------------------------------------------------------------- change these live
const RADIUS: f64 = 1.0;
const LENGTH: f64 = 2.0;
const PRODUCT_RADIUS: f64 = 0.4;
const TEMPERATURE: f64 = 1.0; // wall temperature
const FEED_TEMPERATURE: f64 = 1.0;
const OMEGA: f64 = 2.0; // wall angular velocity; wall speed = OMEGA * RADIUS
const ACCOMMODATION: f64 = 1.0; // fraction of wall hits that reflect diffusely
const MASSES: [f64; 2] = [6.0, 7.0]; // species 0 = light
/// Collision cross-section. The sweep below overrides it; set SWEEP_SIGMA to &[] to use this alone.
const SIGMA: f64 = 0.2;
const SWEEP_SIGMA: &[f64] = &[0.2, 2.0]; // add 20.0 for the collisional case (~60 s)
const ARRIVAL_RATE: f64 = 256.0; // macro-particles per unit time; each carries weight 1/ARRIVAL_RATE
/// Timestep at SIGMA = 0.2. Larger cross-sections collide more often, so the step shrinks as 0.2/sigma
/// (the collision routine refuses rate*dt > 0.2). Total simulated time stays DURATION.
const DT: f64 = 0.01;
const DURATION: f64 = 30.0;
const CELLS: [usize; 3] = [8, 8, 16]; // radial, azimuthal, axial collision cells
/// Exits are counted only after this time, so start-up transients don't count.
const WINDOW_START: f64 = 10.0;
const SEEDS: &[u64] = &[11, 29, 47];
// ----------------------------------------------------------------------------------

fn dt(sigma: f64) -> f64 {
    DT * (0.2 / sigma).min(1.0)
}

struct Outcome {
    alpha: f64,
    purity: f64,
    recovery: f64,
    knudsen: f64,
    /// Gas angular momentum / angular momentum if it rotated rigidly with the wall (1 = co-rotating).
    corotation: f64,
    /// Mean time an exiting particle spent inside (product + waste exits over the whole run).
    residence: f64,
    collisions_per_particle: f64,
    energy_residual: f64,
}

fn run(sigma: f64, seed: u64) -> Result<Outcome, String> {
    let config = Config {
        geometry: Cylinder {
            radius: RADIUS,
            length: LENGTH,
            product_radius: PRODUCT_RADIUS,
            temperature: TEMPERATURE,
            omega: OMEGA,
            accommodation: ACCOMMODATION,
        },
        masses: MASSES.to_vec(),
        cross_sections: vec![vec![sigma; 2]; 2],
        feed_fractions: vec![0.5, 0.5],
        feed_temperature: FEED_TEMPERATURE,
        arrival_rate: ARRIVAL_RATE,
        weight: 1.0 / ARRIVAL_RATE,
        dt: dt(sigma),
        cells: CELLS,
    };
    let mut vessel = Vessel::new(config, seed)?;
    let volume = std::f64::consts::PI * RADIUS * RADIUS * LENGTH;
    let (mut product0, mut waste0) = (vec![0u64; 2], vec![0u64; 2]);
    let (mut feed0, mut collisions0) = (vec![0u64; 2], 0usize);
    let (mut density_sum, mut samples) = (0.0, 0usize);
    let (mut angular, mut rigid) = (0.0, 0.0);
    let mut marked = false;
    let steps = (DURATION / dt(sigma)).round() as usize;
    for _ in 0..steps {
        vessel.step()?;
        if !marked && vessel.time() >= WINDOW_START {
            let l = vessel.ledger();
            product0 = l.product.counts.clone();
            waste0 = l.waste.counts.clone();
            feed0 = l.feed.counts.clone();
            collisions0 = l.collisions;
            marked = true;
        }
        if marked {
            density_sum += vessel.inventory().count() as f64 / ARRIVAL_RATE / volume;
            samples += 1;
            for resident in vessel.particles() {
                let m = &resident.molecule;
                let (x, y) = (m.position[0], m.position[1]);
                let mass = MASSES[m.species];
                angular += mass * (x * m.velocity[1] - y * m.velocity[0]);
                rigid += mass * OMEGA * (x * x + y * y);
            }
        }
    }
    if !marked {
        return Err("WINDOW_START is after the end of the run".into());
    }
    let l = vessel.ledger();
    let p: Vec<f64> = (0..2).map(|s| (l.product.counts[s] - product0[s]) as f64).collect();
    let w: Vec<f64> = (0..2).map(|s| (l.waste.counts[s] - waste0[s]) as f64).collect();
    let fed: f64 = (0..2).map(|s| (l.feed.counts[s] - feed0[s]) as f64).sum();
    let density = density_sum / samples as f64;
    // Hard-sphere mean free path λ = 1/(√2 n σ); Kn = λ / RADIUS. An estimate from the mean density.
    let knudsen = 1.0 / (2f64.sqrt() * density * sigma) / RADIUS;
    let (_, energy, _) = vessel.residuals();
    Ok(Outcome {
        // Measured separation factor between the two outlets: (light/heavy in product) / (light/heavy in waste).
        alpha: (p[0] / p[1]) / (w[0] / w[1]),
        purity: p[0] / (p[0] + p[1]),
        recovery: p[0] / (l.feed.counts[0] - feed0[0]) as f64,
        knudsen,
        corotation: angular / rigid,
        residence: (l.product.residence + l.waste.residence) / (l.product.count() + l.waste.count()) as f64,
        collisions_per_particle: 2.0 * (l.collisions - collisions0) as f64 / fed.max(1.0),
        energy_residual: energy,
    })
}

/// Ideal α if the gas were in rigid rotation at the wall speed and temperature: compare the mean of
/// n_light/n_heavy inside r < PRODUCT_RADIUS with outside, weighting by the radial profile.
fn ideal_alpha() -> f64 {
    let profile = |m: f64, r: f64| (m * OMEGA * OMEGA * r * r / (2.0 * TEMPERATURE)).exp();
    let (mut inner, mut outer) = ([0.0; 2], [0.0; 2]);
    let n = 2000;
    for i in 0..n {
        let r = RADIUS * (i as f64 + 0.5) / n as f64;
        for s in 0..2 {
            let flux = profile(MASSES[s], r) * r;
            if r < PRODUCT_RADIUS { inner[s] += flux } else { outer[s] += flux }
        }
    }
    (inner[0] / inner[1]) / (outer[0] / outer[1])
}

fn mean_and_spread(values: &[f64]) -> (f64, f64) {
    let mean = values.iter().sum::<f64>() / values.len() as f64;
    let var = values.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / (values.len() as f64 - 1.0).max(1.0);
    (mean, var.sqrt())
}

fn main() -> Result<(), String> {
    let sigmas: Vec<f64> = if SWEEP_SIGMA.is_empty() { vec![SIGMA] } else { SWEEP_SIGMA.to_vec() };
    println!("omega={OMEGA} wall speed={} T={TEMPERATURE} masses={MASSES:?} seeds={SEEDS:?} window t>={WINDOW_START}", OMEGA * RADIUS);
    println!("ideal rigid-rotation alpha (product vs waste) = {:.4}\n", ideal_alpha());
    println!("{:>7} {:>8} {:>10} {:>8} {:>16} {:>10} {:>10} {:>11}", "sigma", "Kn~", "corot", "resid t", "alpha ± sd", "purity", "recovery", "|E resid|");
    for sigma in sigmas {
        let started = std::time::Instant::now();
        let runs = SEEDS.iter().map(|&seed| run(sigma, seed)).collect::<Result<Vec<_>, _>>()?;
        let (alpha, spread) = mean_and_spread(&runs.iter().map(|o| o.alpha).collect::<Vec<_>>());
        let avg = |f: fn(&Outcome) -> f64| runs.iter().map(f).sum::<f64>() / runs.len() as f64;
        let resid = runs.iter().map(|o| o.energy_residual.abs()).fold(0.0, f64::max);
        println!(
            "{sigma:>7} {:>8.3} {:>10.2} {:>8.2} {:>9.4} ± {:<5.3} {:>10.4} {:>10.4} {:>11.1e}   ({:.1}s)",
            avg(|o| o.knudsen), avg(|o| o.corotation), avg(|o| o.residence), alpha, spread,
            avg(|o| o.purity), avg(|o| o.recovery), resid, started.elapsed().as_secs_f64()
        );
    }
    Ok(())
}
