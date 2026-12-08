//! Local periodic H/D composition-mode transport challenge, in SI units.
//! Run from repository root: cargo run --release --manifest-path
//! scientific/rust-kinetic/Cargo.toml --example hd_core -- runs/hd-core
use plasma_kinetic::{Config, Particle, Rng, Simulation, Species};
use std::{fs::{self, File}, io::{BufWriter, Write}, path::Path};

const MASS: [f64; 2] = [1.673_557_5e-27, 3.344_494_7e-27]; // neutral atoms, kg
const KT: f64 = 1.602_176_634e-19; // 1 eV expressed as joules; k_B T
const LG: f64 = 0.01; // gradient length 1/k, m
const LENGTH: f64 = std::f64::consts::TAU * LG;
const EPS: f64 = 0.35;
const SIGMA: f64 = 1e-19; // hard-sphere proxy, m^2; not Bruno collision integrals

#[derive(Clone, Copy)]
struct Resolution { name: &'static str, cells: usize, particles: usize, dt_factor: f64 }
const RESOLUTIONS: [Resolution; 4] = [
    Resolution { name: "base", cells: 8, particles: 1024, dt_factor: 1.0 },
    Resolution { name: "dt", cells: 8, particles: 1024, dt_factor: 0.5 },
    Resolution { name: "cell", cells: 16, particles: 1024, dt_factor: 1.0 },
    Resolution { name: "particle", cells: 8, particles: 2048, dt_factor: 1.0 },
];

// Quiet positions invert the exact CDF of n_s = n/2 [1 +/- EPS cos(kx)].
// H and D have opposite perturbations; ensemble total density is uniform.
fn initial(n: usize, seed: u64) -> Vec<Particle> {
    let mut rng = Rng::new(seed);
    (0..n).map(|i| {
        let species = i % 2;
        let sign = if species == 0 { 1.0 } else { -1.0 };
        let target = std::f64::consts::TAU * ((i / 2) as f64 + 0.5) / (n / 2) as f64;
        let mut theta = target;
        for _ in 0..12 { theta -= (theta + sign * EPS * theta.sin() - target) / (1.0 + sign * EPS * theta.cos()); }
        Particle { x: theta * LG, v: std::array::from_fn(|_| rng.normal() * (KT / MASS[species]).sqrt()), species }
    }).collect()
}

// Antithetic thermal velocities remove initial streaming noise while preserving
// a Maxwellian velocity marginal. Each same-species pair shares one position.
fn quiet_initial(n: usize, seed: u64) -> Vec<Particle> {
    assert!(n.is_multiple_of(4));
    let mut rng=Rng::new(seed);
    let mut particles=Vec::with_capacity(n);
    for i in 0..n/4 { for species in 0..2 {
        let sign=if species==0 {1.0} else {-1.0};
        let target=std::f64::consts::TAU*(i as f64+0.5)/(n/4) as f64;
        let mut theta=target;
        for _ in 0..12 {theta-=(theta+sign*EPS*theta.sin()-target)/(1.0+sign*EPS*theta.cos());}
        let velocity:[f64;3]=std::array::from_fn(|_|rng.normal()*(KT/MASS[species]).sqrt());
        for direction in [1.0,-1.0] { particles.push(Particle{x:theta*LG,v:velocity.map(|v|direction*v),species}); }
    }}
    particles
}

fn configuration(kn: f64, sigma: f64, r: Resolution, dt: f64) -> Config {
    let density = 1.0 / (2.0_f64.sqrt() * SIGMA * kn * LG);
    Config {
        length: LENGTH, cells: r.cells, weight: density * LENGTH / r.particles as f64, dt,
        species: MASS.iter().map(|&mass| Species { mass, charge: 0.0 }).collect(),
        cross_sections: vec![vec![sigma; 2]; 2], self_consistent_field: false,
        external_e: [0.0; 3], external_b: [0.0; 3],
    }
}

enum Study {
    Hard(Simulation),
    Atomic { particles: Vec<Particle>, config: Config, law: plasma_kinetic::hydrogen::Maxwell, rng: Rng, time: f64 },
}
impl Study {
    fn particles(&self) -> &[Particle] { match self { Self::Hard(s)=>s.particles(), Self::Atomic{particles,..}=>particles } }
    fn config(&self) -> &Config { match self { Self::Hard(s)=>s.config(), Self::Atomic{config,..}=>config } }
    fn time(&self) -> f64 { match self { Self::Hard(s)=>s.time(), Self::Atomic{time,..}=>*time } }
    fn kinetic_energy(&self) -> f64 { self.config().weight*self.particles().iter().map(|p| 0.5*MASS[p.species]*p.v.iter().map(|v|v*v).sum::<f64>()).sum::<f64>() }
    fn momentum(&self) -> [f64;3] { std::array::from_fn(|d| self.config().weight*self.particles().iter().map(|p| MASS[p.species]*p.v[d]).sum::<f64>()) }
    fn step(&mut self) -> Result<usize,String> {
        match self {
            Self::Hard(s)=>s.step(),
            Self::Atomic{particles,config,law,rng,time}=>{
                let first=law.collide(particles,config.length,config.cells,config.weight,0.5*config.dt,rng)?;
                for p in particles.iter_mut() { p.x=(p.x+config.dt*p.v[0]).rem_euclid(config.length); }
                let last=law.collide(particles,config.length,config.cells,config.weight,0.5*config.dt,rng)?;
                *time+=config.dt;
                Ok(first.accepted+last.accepted)
            }
        }
    }
}
#[cfg(test)]
fn setup(kn: f64, sigma: f64, r: Resolution, seed: u64, dt: f64) -> Study {
    Study::Hard(Simulation::new(initial(r.particles,seed), configuration(kn,sigma,r,dt),seed+10000).unwrap())
}
fn atomic_setup(kn: f64, r: Resolution, seed: u64, dt: f64, particles: Vec<Particle>) -> Result<Study,String> {
    Ok(Study::Atomic { particles, config:configuration(kn,SIGMA,r,dt),
        law:plasma_kinetic::hydrogen::Maxwell::new(KT/1.380649e-23,MASS.to_vec())?,rng:Rng::new(seed+10000),time:0.0 })
}

#[derive(Debug)]
struct Moments { mode: [f64; 2], flux: [f64; 2], heat: f64, stress: f64, composition: f64, density_mode: f64 }
fn moments(sim: &Study) -> Moments {
    let ps = sim.particles();
    let mut out = Moments { mode: [0.0; 2], flux: [0.0; 2], heat: 0.0, stress: 0.0, composition:0.0, density_mode:0.0 };
    let mut mass = 0.0;
    let mut bulk = [0.0; 3];
    for p in ps { mass += MASS[p.species]; for d in 0..3 { bulk[d] += MASS[p.species] * p.v[d]; } }
    for v in &mut bulk { *v /= mass; }
    let factor = sim.config().weight / LENGTH;
    for p in ps {
        let theta = p.x / LG;
        out.mode[p.species] += 4.0 * theta.cos() / ps.len() as f64;
        // Fourier sine coefficient of number flux, m^-2 s^-1.
        out.flux[p.species] += 2.0 * factor * p.v[0] * theta.sin();
        let c = std::array::from_fn::<_, 3, _>(|d| p.v[d] - bulk[d]);
        let c2 = c.iter().map(|v| v*v).sum::<f64>();
        // Fourier sine heat flux W/m^2; cosine deviatoric stress Pa.
        out.heat += factor * MASS[p.species] * c2 * c[0] * theta.sin();
        out.stress += 2.0 * factor * MASS[p.species] * (c[0]*c[0] - c2/3.0) * theta.cos();
    }
    // A fixed observation mesh separates the sampling operator from collision cells.
    let mut counts=[[0usize;2];64];
    for p in ps { counts[((p.x/LENGTH*64.0) as usize).min(63)][p.species]+=1; }
    out.composition=counts.iter().enumerate().map(|(i,n)| {
        let total=n[0]+n[1];
        if total==0 { return f64::NAN; }
        2.0/64.0*(n[0] as f64-n[1] as f64)/total as f64
            *(std::f64::consts::TAU*(i as f64+0.5)/64.0).cos()
    }).sum();
    out.density_mode=0.5*(out.mode[0]+out.mode[1]);
    out
}
fn free_mode(t: f64, species: usize) -> f64 {
    EPS * if species == 0 { 1.0 } else { -1.0 } * (-0.5 * KT/MASS[species] * (t/LG).powi(2)).exp()
}
fn diffusivity(a: f64, b: f64, dt: f64) -> f64 {
    if a*b > 0.0 { -(b/a).ln() * LG*LG / dt } else { f64::NAN }
}

fn convergence_resolutions() -> Vec<Resolution> {
    vec![
        Resolution { name: "cell256", cells: 256, particles: 16384, dt_factor: 1.0 },
        Resolution { name: "cell128", cells: 128, particles: 16384, dt_factor: 1.0 },
        Resolution { name: "cell512", cells: 512, particles: 16384, dt_factor: 1.0 },
        Resolution { name: "dt", cells: 256, particles: 16384, dt_factor: 0.5 },
        Resolution { name: "particle", cells: 256, particles: 32768, dt_factor: 1.0 },
    ]
}

// Fit log amplitude rather than a noisy pair of endpoints; never hide a sign crossing.
fn mode_slope(samples: &[(f64, [f64; 2])], species: usize) -> f64 {
    let sign = if species == 0 { 1.0 } else { -1.0 };
    if samples.len() < 2 || samples.iter().any(|(_, m)| !m[species].is_finite() || sign*m[species] <= 0.0) {
        return f64::NAN;
    }
    let n = samples.len() as f64;
    let mean_t = samples.iter().map(|s| s.0).sum::<f64>() / n;
    let mean_log = samples.iter().map(|s| s.1[species].abs().ln()).sum::<f64>() / n;
    let variance = samples.iter().map(|s| (s.0-mean_t).powi(2)).sum::<f64>();
    if variance == 0.0 { return f64::NAN; }
    -LG*LG*samples.iter().map(|s| (s.0-mean_t)*(s.1[species].abs().ln()-mean_log)).sum::<f64>() / variance
}

fn campaign(out: &Path, resolved: bool, convergence: bool, atomic: bool, quiet: bool, precision: bool, seed_count: usize) -> Result<(), Box<dyn std::error::Error>> {
    if out.exists() { return Err("refusing to overwrite existing output directory".into()); }
    fs::create_dir_all(out)?;
    fs::write(out.join("example-source.rs"), include_str!("hd_core.rs"))?;
    fs::write(out.join("status.txt"), "running\n")?;
    for (name, source) in [("hydrogen.rs", include_str!("../src/hydrogen.rs")), ("Cargo.toml", include_str!("../Cargo.toml")), ("Cargo.lock", include_str!("../Cargo.lock")), ("analysis.rs", include_str!("../src/analysis.rs")), ("cylinder.rs", include_str!("../src/cylinder.rs")), ("finite.rs", include_str!("../src/finite.rs")), ("studies.rs", include_str!("../src/studies.rs")), ("main.rs", include_str!("../src/main.rs")), ("vessel_runner.rs", include_str!("../src/vessel_runner.rs")), ("lib.rs", include_str!("../src/lib.rs")), ("dsmc.rs", include_str!("../src/dsmc.rs")), ("pic.rs", include_str!("../src/pic.rs")), ("magnetic.rs", include_str!("../src/magnetic.rs"))] { fs::write(out.join(name), source)?; }
    fs::write(out.join("metadata.txt"), format!(
        "Local periodic 1D3V neutral H/D DSMC composition-mode challenge\n\
        radii_m=0.08,0.17 are public-reference motivation labels only; identical local parameters at both\n\
        assumed_kBT_J={KT}; assumed_gradient_length_m={LG}; periodic_length_m={LENGTH}\n\
        neutral_masses_kg={MASS:?}; perturbation={EPS}; transverse_area_m2=1\n\
        nominal_sigma_m2={SIGMA}; lambda=1/(sqrt(2)*n*sigma); Kn=lambda/Lg\n\
        density fixed by nominal sigma; sigma factors 0.5,1,2 change actual Kn accordingly\n\
        collision-model.txt identifies atomic moment matching when present; otherwise constant isotropic hard-sphere proxy\n\
        neutral-only unforced periodic patch; no plasma chemistry, electric fields, walls or discharge reproduction\n\
        early/late D are mode-log slopes, not independently validated transport coefficients\n\
        heat/stress are global-bulk-frame Fourier moments, not local constitutive fluxes; sampling noise retained\n\
        EPS=.35 finite amplitude; inspect dx/lambda and refinement contrasts; no converged fluid-limit claim\n\
        refinement contrasts and convergence seeds are declared in campaign.txt; legacy seeds=11,22,33\n"))?;
    if atomic {
        let data=plasma_kinetic::hydrogen::Transport::at_temperature(KT/1.380649e-23)?;
        fs::write(out.join("collision-model.txt"),format!("Bruno2010 Q11/Q22 calibrated Maxwell collision kernel; fixed temperature {} K\n{:?}\nClassical isotope scaling; angular law VSS; not measured differential scattering.\nnominal_kn retains the old hard-sphere density label; atomic actual_kn uses the smaller initial species mean flight length divided by Lg, where lambda_s=mean_Maxwell_speed_s/(n*sum_j x_j*C_sj), x_j=0.5. cell_width_over_lambda uses that same initial reference, not evolving local density.\n",KT/1.380649e-23,data))?;
    }
    fs::write(out.join("initialization.txt"),format!("quiet_velocities={quiet}\ncomposition observable: local H mole fraction on fixed64 uniform sampling bins; amplitude normalized to EPS, empty bins produceNaN\nGlobal species density modes are separate observables; local density need not remain constant.\n"))?;
    let resolutions = if precision { vec![
        Resolution{name:"cell512",cells:512,particles:65536,dt_factor:1.0},
        Resolution{name:"cell256",cells:256,particles:65536,dt_factor:1.0},
        Resolution{name:"cell1024",cells:1024,particles:65536,dt_factor:1.0},
        Resolution{name:"dt",cells:512,particles:65536,dt_factor:0.5},
        Resolution{name:"particle",cells:512,particles:131072,dt_factor:1.0},
    ] } else if convergence { convergence_resolutions() } else if resolved { vec![
        Resolution{name:"base",cells:64,particles:8192,dt_factor:1.0},
        Resolution{name:"cell",cells:128,particles:8192,dt_factor:1.0},
        Resolution{name:"dt",cells:128,particles:8192,dt_factor:0.5},
        Resolution{name:"particle",cells:128,particles:16384,dt_factor:1.0},
    ] } else { RESOLUTIONS.to_vec() };
    let horizon = if resolved || convergence || precision {3.0} else {0.5};
    fs::write(out.join("campaign.txt"), format!("resolved={resolved}\nhorizon_Lg_over_vthH={horizon}\nresolved contrasts: cell/base changes64to128 cells; dt/cell halves dt at128; particle/cell doubles particles at128\n"))?;
    let kns: &[f64] = if precision { &[0.1] } else if resolved || convergence { &[0.1,1.0] } else { &[0.01,0.1,1.0] };
    let factors: &[f64] = if atomic || resolved || convergence || precision { &[1.0] } else { &[0.5,1.0,2.0] };
    let precision_seeds: Vec<u64> = (1..=seed_count).map(|i| 11*i as u64).collect();
    let seeds: &[u64] = if precision { &precision_seeds } else if convergence { &[11,22,33,44,55] } else { &[11,22,33] };
    let seed_list = seeds.iter().map(u64::to_string).collect::<Vec<_>>().join(",");
    if convergence {
        fs::write(out.join("campaign.txt"), format!("convergence=true\nhorizon_Lg_over_vthH=3\nquiet_thermal_velocities={quiet}; quiet spatial CDF\nseeds=11,22,33,44,55\ncell128/cell256/cell512: fixed particles16384 and timestep\ndt/cell256: half timestep; particle/cell256: double particles\n21 observations per run; mode-log OLS slopes use 0..1.5 and 1.5..3 thermal times\nSlopes require all observations in each window to retain initial mode sign; otherwise NaN.\n"))?;
    }
    if precision {
        fs::write(out.join("campaign.txt"),format!("precision=true\nnominal_kn=0.1\nquiet={quiet};atomic={atomic}\nseeds={seed_list}\nhorizon_Lg_over_vthH=3\ncell256/cell512/cell1024: fixed65536 particles and timestep\ndt/cell512: half timestep; particle/cell512: double particles131072\nDeclared primary observable: late local composition log-mode slope; numerical target: paired95% contrast intervals within +/-10% of reference cell512 mean. This does not bound physical model error.\n"))?;
    }
    let mut slopes = BufWriter::new(File::create(out.join("mode-slopes.csv"))?);
    writeln!(slopes,"kn_nominal,sigma_factor,resolution,seed,H_early_m2_s,H_late_m2_s,D_early_m2_s,D_late_m2_s,X_early_m2_s,X_late_m2_s")?;
    let mut csv = BufWriter::new(File::create(out.join("history.csv"))?);
    writeln!(csv,"kn_nominal,sigma_factor,resolution,seed,time_s,H_mode,D_mode,H_flux_m-2_s-1,D_flux_m-2_s-1,heat_W_m-2,stress_Pa,H_free_mode,D_free_mode,collisions,energy_relative_error,momentum_error_scaled,mole_fraction_mode,total_density_mode")?;
    let mut summary = BufWriter::new(File::create(out.join("closure.csv"))?);
    writeln!(summary,"kn_nominal,sigma_factor,resolution,seed,density_m-3,actual_kn,dt_s,cell_width_over_lambda,steps,mean_particles_per_cell,H_D_early_m2_s,H_D_late_m2_s,D_D_early_m2_s,D_D_late_m2_s")?;
    for &kn in kns { for &sf in factors { for &r in &resolutions { for &seed in seeds {
        let speed = (KT/MASS[0]).sqrt();
        // Fixed observation time permits Kn comparison; energy majorant guard remains authoritative.
        let end = horizon * LG / speed;
        let trial_dt = r.dt_factor * 0.005 * kn.min(0.1) * LG / speed;
        let steps = (end/trial_dt).ceil() as usize;
        let dt = end/steps as f64;
        let particles=if quiet {quiet_initial(r.particles,seed)} else {initial(r.particles,seed)};
        let mut sim = if atomic { atomic_setup(kn,r,seed,dt,particles)? } else {
            Study::Hard(Simulation::new(particles,configuration(kn,SIGMA*sf,r,dt),seed+10000)?)
        };
        let e0 = sim.kinetic_energy();
        let p0 = sim.momentum();
        let pscale = sim.config().weight*r.particles as f64 * (MASS[0]*KT).sqrt();
        let reference_lambda=if let Study::Atomic{law,..}=&sim {
            let density=sim.config().weight*r.particles as f64/LENGTH;
            (0..2).map(|a| (8.0*KT/(std::f64::consts::PI*MASS[a])).sqrt()
                /(density*0.5*(law.pair_kernel(a,0)+law.pair_kernel(a,1)))).fold(f64::INFINITY,f64::min)
        } else {kn*LG/sf};
        let mut snapshots = Vec::new();
        let mut composition_snapshots=Vec::new();
        let mut collisions = 0;
        for step in 0..=steps {
            if (0..=20).any(|i| step == i * steps / 20) {
                let m = moments(&sim);
                let t = sim.time();
                let pe = sim.momentum().iter().zip(p0).map(|(a,b)| (a-b).abs()).fold(0.0, f64::max)/pscale;
                writeln!(csv,"{kn},{sf},{},{seed},{t},{},{},{},{},{},{},{},{},{collisions},{},{},{},{}",r.name,m.mode[0],m.mode[1],m.flux[0],m.flux[1],m.heat,m.stress,free_mode(t,0),free_mode(t,1),(sim.kinetic_energy()/e0-1.0).abs(),pe,m.composition,m.density_mode)?;
                snapshots.push((t,m.mode));
                composition_snapshots.push((t,[m.composition,-m.composition]));
            }
            if step < steps { collisions += sim.step().map_err(|e| format!("Kn={kn} sigma={sf} {} seed={seed} step={step}: {e}",r.name))?; }
        }
        writeln!(slopes,"{kn},{sf},{},{seed},{},{},{},{},{},{}",r.name,
            mode_slope(&snapshots[..=10],0),mode_slope(&snapshots[10..],0),
            mode_slope(&snapshots[..=10],1),mode_slope(&snapshots[10..],1),
            mode_slope(&composition_snapshots[..=10],0),mode_slope(&composition_snapshots[10..],0))?;
        csv.flush()?; slopes.flush()?;
        let a=snapshots[0];
        let b=*snapshots.iter().min_by(|a,b| (a.0-end*0.5).abs().total_cmp(&(b.0-end*0.5).abs())).unwrap();
        let c=*snapshots.last().unwrap();
        writeln!(summary,"{kn},{sf},{},{seed},{},{},{dt},{},{steps},{},{},{},{},{}",r.name,sim.config().weight*r.particles as f64/LENGTH,reference_lambda/LG,LENGTH/r.cells as f64/reference_lambda,r.particles as f64/r.cells as f64,diffusivity(a.1[0],b.1[0],b.0-a.0),diffusivity(b.1[0],c.1[0],c.0-b.0),diffusivity(a.1[1],b.1[1],b.0-a.0),diffusivity(b.1[1],c.1[1],c.0-b.0))?;
        summary.flush()?;
    }}}}
    csv.flush()?; summary.flush()?; slopes.flush()?;
    fs::write(out.join("status.txt"), "complete\n")?;
    Ok(())
}
fn precision_seed_count(args: &[String]) -> Result<usize, String> {
    let declarations: Vec<_> = args.iter().enumerate().filter(|(_,a)| a.as_str()=="--seeds").collect();
    if declarations.is_empty() { return Ok(5); }
    if declarations.len()!=1 || !args.iter().any(|a| a=="--precision") { return Err("--seeds requires --precision and must occur once".into()); }
    let count = args.get(declarations[0].0+1).ok_or("missing --seeds count")?.parse::<usize>().map_err(|_| "invalid --seeds count")?;
    if !(5..=100).contains(&count) { return Err("--seeds count must be between 5 and 100".into()); }
    Ok(count)
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let seed_count = precision_seed_count(&std::env::args().skip(1).collect::<Vec<_>>())?;
    let path = std::env::args().nth(1).unwrap_or_else(|| "runs/hd-core".into());
    if !Path::new(&path).components().any(|p| p.as_os_str()=="runs") { return Err("output must be inside a runs/ directory".into()); }
    if Path::new(&path).exists() { return Err("refusing to overwrite existing output directory".into()); }
    if let Err(e) = campaign(Path::new(&path), std::env::args().any(|a| a=="--resolved"), std::env::args().any(|a| a=="--convergence"), std::env::args().any(|a| a=="--atomic"), std::env::args().any(|a| a=="--quiet"), std::env::args().any(|a| a=="--precision"), seed_count) {
        if Path::new(&path).join("status.txt").exists() { fs::write(Path::new(&path).join("status.txt"), format!("failed: {e}\n"))?; }
        return Err(e);
    }
    println!("Wrote {path}/history.csv and closure.csv (see closure.csv for completed independent runs)");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn precision_seed_count_is_bounded_and_explicit() {
        let args = |s: &str| s.split_whitespace().map(str::to_owned).collect::<Vec<_>>();
        assert_eq!(precision_seed_count(&args("--precision")).unwrap(),5);
        assert_eq!(precision_seed_count(&args("--precision --seeds 20")).unwrap(),20);
        for bad in ["--seeds 20", "--precision --seeds", "--precision --seeds x", "--precision --seeds 4", "--precision --seeds 101", "--precision --seeds 20 --seeds 20"] { assert!(precision_seed_count(&args(bad)).is_err()); }
    }
    #[test]
    fn quiet_start_removes_initial_streaming_without_changing_composition() {
        let r=RESOLUTIONS[0];
        let s=Study::Hard(Simulation::new(quiet_initial(r.particles,7),configuration(0.1,SIGMA,r,1e-10),1).unwrap());
        assert_eq!(s.momentum(),[0.0;3]);
        let m=moments(&s);
        assert_eq!(m.flux,[0.0;2]);
        assert!((m.mode[0]-EPS).abs()<1e-10);
        assert!((m.mode[1]+EPS).abs()<1e-10);
        assert!((m.composition-EPS).abs()<0.01);
    }
    #[test]
    fn atomic_split_step_conserves_energy_and_advances_time() {
        let r=RESOLUTIONS[0]; let dt=1e-10;
        let mut s=atomic_setup(0.1,r,17,dt,quiet_initial(r.particles,17)).unwrap();
        let energy=s.kinetic_energy();let momentum=s.momentum();
        let mut collisions=0;
        for _ in 0..100 {collisions+=s.step().unwrap();}
        assert!(collisions>30);
        assert!((s.kinetic_energy()/energy-1.0).abs()<1e-12);
        let scale=s.config().weight*r.particles as f64*(MASS[0]*KT).sqrt();
        assert!(s.momentum().iter().zip(momentum).all(|(a,b)|(a-b).abs()/scale<1e-12));
        assert!((s.time()-100.0*dt).abs()<1e-20);
    }
    #[test]
    fn convergence_contrasts_are_independent() {
        let r = convergence_resolutions();
        assert_eq!(r.iter().take(3).map(|x| x.cells).collect::<Vec<_>>(), vec![256,128,512]);
        assert!(r.iter().take(3).all(|x| x.particles == r[0].particles && x.dt_factor == r[0].dt_factor));
        assert_eq!((r[3].cells,r[3].particles,r[3].dt_factor),(256,16384,0.5));
        assert_eq!((r[4].cells,r[4].particles,r[4].dt_factor),(256,32768,1.0));
    }
    #[test]
    fn mode_fit_recovers_decay_and_rejects_crossings() {
        let mut samples: Vec<_> = (0..21).map(|i| { let t=i as f64*0.1; (t,[EPS*(-0.7*t).exp(),-EPS*(-0.4*t).exp()]) }).collect();
        assert!((mode_slope(&samples,0)-0.7*LG*LG).abs()<1e-15);
        assert!((mode_slope(&samples,1)-0.4*LG*LG).abs()<1e-15);
        samples[8].1[0] = -0.01;
        assert!(mode_slope(&samples,0).is_nan());
    }
    #[test]
    fn existing_output_is_never_modified() {
        let path = std::env::temp_dir().join(format!("hd-core-protection-{}",std::process::id()));
        fs::create_dir_all(&path).unwrap();
        fs::write(path.join("sentinel"),"preserve").unwrap();
        assert!(campaign(&path,false,true,false,false,false,5).is_err());
        assert_eq!(fs::read_to_string(path.join("sentinel")).unwrap(),"preserve");
        fs::remove_dir_all(path).unwrap();
    }
    #[test]
    fn collisionless_maxwellian_mode_and_unchanged_velocities() {
        let r=Resolution {name:"test",cells:8,particles:100_000,dt_factor:1.0};
        let t=0.7*LG/(KT/MASS[0]).sqrt();
        let mut s=setup(1.0,0.0,r,41,t);
        let before=s.particles().to_vec();
        assert_eq!(s.step().unwrap(),0);
        for (a,b) in before.iter().zip(s.particles()) { assert_eq!(a.v,b.v); }
        let m=moments(&s);
        for sp in 0..2 { assert!((m.mode[sp]-free_mode(t,sp)).abs()<0.015,"{:?}",m); }
    }
    #[test]
    fn measured_flux_satisfies_mode_continuity() {
        let mut s=setup(1.0,0.0,RESOLUTIONS[0],17,1e-12);
        let before=moments(&s);
        let density=s.config().weight*s.particles().len() as f64/LENGTH;
        s.step().unwrap();
        let after=moments(&s);
        for sp in 0..2 {
            let derivative=(after.mode[sp]-before.mode[sp])/s.config().dt;
            let expected=-2.0*before.flux[sp]/density/LG;
            assert!((derivative-expected).abs() < 1e-4*(KT/MASS[0]).sqrt()/LG);
        }
    }
    #[test]
    fn unequal_mass_elastic_conservation_and_mode_initialization() {
        let mut s=setup(0.1,SIGMA,RESOLUTIONS[0],12,1e-10);
        let m=moments(&s); assert!((m.mode[0]-EPS).abs()<1e-10); assert!((m.mode[1]+EPS).abs()<1e-10);
        let e=s.kinetic_energy(); let p=s.momentum();
        let scale=s.config().weight*1024.0*(MASS[0]*KT).sqrt();
        let mut n=0; for _ in 0..300 { n+=s.step().unwrap(); }
        assert!(n>100); assert!((s.kinetic_energy()/e-1.0).abs()<1e-12);
        for (a,b) in s.momentum().iter().zip(p) { assert!((a-b).abs()/scale<1e-12); }
    }
}
