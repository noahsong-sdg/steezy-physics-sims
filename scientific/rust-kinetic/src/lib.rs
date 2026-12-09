pub mod magnetic;
pub mod dsmc;
pub mod hydrogen;
pub mod potential;
pub mod quantum;
pub mod pic;
pub mod studies;
pub mod analysis;
pub mod cylinder;
pub mod finite;

#[derive(Clone, Debug)]
pub struct Particle {
    pub x: f64,
    pub v: [f64; 3],
    pub species: usize,
}

#[derive(Clone, Debug)]
pub struct Species {
    pub mass: f64,
    pub charge: f64,
}

/// SplitMix64: reproducible streams, never used for cryptography.
pub struct Rng(u64);
impl Rng {
    pub fn new(seed: u64) -> Self { Self(seed) }
    pub fn uniform(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9e3779b97f4a7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        ((z ^ (z >> 31)) >> 11) as f64 / 9007199254740992.0
    }
    pub fn index(&mut self, n: usize) -> usize { (self.uniform() * n as f64) as usize }
    pub fn normal(&mut self) -> f64 {
        (-2.0 * (1.0 - self.uniform()).ln()).sqrt()
            * (std::f64::consts::TAU * self.uniform()).cos()
    }
}

#[derive(Clone, Debug)]
pub struct Config {
    pub length: f64,
    pub cells: usize,
    pub weight: f64,
    pub dt: f64,
    pub species: Vec<Species>,
    pub cross_sections: Vec<Vec<f64>>,
    pub self_consistent_field: bool,
    pub external_e: [f64; 3],
    pub external_b: [f64; 3],
}

pub struct Simulation {
    particles: Vec<Particle>,
    config: Config,
    time: f64,
    rng: Rng,
    failed: bool,
    external_work: f64,
    self_electric_work: f64,
    external_impulse: [f64;3],
}

impl Simulation {
    pub fn new(particles: Vec<Particle>, config: Config, seed: u64) -> Result<Self, String> {
        if config.cells < 4 || !config.length.is_finite() || config.length <= 0.0
            || !config.dt.is_finite() || config.dt <= 0.0
            || !config.weight.is_finite() || config.weight <= 0.0 || config.species.is_empty()
            || config.species.iter().any(|s| !s.mass.is_finite() || s.mass <= 0.0 || !s.charge.is_finite())
            || config.external_e.iter().chain(config.external_b.iter()).any(|v| !v.is_finite())
            || particles.iter().any(|p| p.species >= config.species.len() || !p.x.is_finite()
                || p.x < 0.0 || p.x >= config.length || p.v.iter().any(|v| !v.is_finite())) {
            return Err("Invalid kinetic domain, species, timestep, weight or particle".into());
        }
        dsmc::validate(&particles, &config.species, config.length, config.cells,
            config.weight, &config.cross_sections, config.dt)?;
        if config.self_consistent_field {
            pic::field(&particles, &config.species, config.length, config.cells, config.weight)?;
        }
        Ok(Self { particles, config, time: 0.0, rng: Rng::new(seed), failed: false, external_work: 0.0, self_electric_work: 0.0, external_impulse: [0.0;3] })
    }

    pub fn particles(&self) -> &[Particle] { &self.particles }
    pub fn config(&self) -> &Config { &self.config }
    pub fn time(&self) -> f64 { self.time }
    pub fn is_accepted(&self) -> bool { !self.failed }

    pub fn external_work(&self) -> f64 { self.external_work }
    pub fn external_impulse(&self) -> [f64;3] { self.external_impulse }
    pub fn self_electric_work(&self) -> f64 { self.self_electric_work }

    /// Symmetric collision/field splitting; fields are recomputed from transported charge.
    pub fn step(&mut self) -> Result<usize, String> {
        if self.failed { return Err("Failed state: restart with a refined configuration".into()); }
        let result = self.advance();
        self.failed = result.is_err();
        result
    }

    fn advance(&mut self) -> Result<usize, String> {
        let c = &self.config;
        let end = self.time+c.dt;
        if !end.is_finite() || end<=self.time {return Err("Unrepresentable kinetic time advance".into());}
        let first = dsmc::collide(&mut self.particles, &c.species, c.length, c.cells,
            c.weight, &c.cross_sections, 0.5*c.dt, &mut self.rng)?;
        // C/2 - Boris(dt/2, old x) - drift(dt) - Boris(dt/2, new x) - C/2.
        // Two Cayley half rotations give a symmetric second-order advance.
        // With B=0 this reduces to the original two electric half kicks.
        for stage in 0..2 {
            let field = if c.self_consistent_field {
                Some(pic::field(&self.particles, &c.species, c.length, c.cells, c.weight)?)
            } else { None };
            for p in &mut self.particles {
                let self_ex = field.as_ref().map_or(0.0, |f| pic::gather(f,p.x));
                let before = p.v;
                let species = &c.species[p.species];
                let (external, internal) = magnetic::boris(p, &c.species[p.species],
                    c.external_e, c.external_b, self_ex, 0.5*c.dt, c.weight);
                for d in 0..3 {
                    self.external_impulse[d] += c.weight*species.mass*(p.v[d]-before[d]);
                }
                // Remove the exact self-E impulse, leaving prescribed Lorentz forcing.
                self.external_impulse[0] -= 0.5*c.dt*c.weight*species.charge*self_ex;
                self.external_work += external;
                self.self_electric_work += internal;
            }
            if stage==0 {pic::drift(&mut self.particles, c.length, c.dt);}
        }
        let last = dsmc::collide(&mut self.particles, &c.species, c.length, c.cells,
            c.weight, &c.cross_sections, 0.5*c.dt, &mut self.rng)?;
        if !self.external_work.is_finite() || !self.self_electric_work.is_finite()
            || self.external_impulse.iter().any(|v|!v.is_finite()) {
            return Err("Nonfinite electromagnetic work or impulse".into());
        }
        self.time = end;
        Ok(first.accepted + last.accepted)
    }

    pub fn kinetic_energy(&self) -> f64 {
        self.particles.iter().map(|p| 0.5*self.config.weight*self.config.species[p.species].mass
            * p.v.iter().map(|v| v*v).sum::<f64>()).sum()
    }
    pub fn momentum(&self) -> [f64; 3] {
        let mut total = [0.0; 3];
        for p in &self.particles { for (d, v) in total.iter_mut().enumerate() {
            *v += self.config.weight*self.config.species[p.species].mass*p.v[d];
        }}
        total
    }
}

pub mod discharge;
pub mod discharge_material;
pub mod discharge_rates;

pub mod discharge_electrons;
pub mod discharge_exchange;
pub mod discharge_coefficients;

pub mod discharge_state;

pub mod discharge_transport;

pub mod discharge_sources;

pub mod discharge_neutral;

pub mod discharge_plasma;

pub mod discharge_lookup;
pub mod discharge_transient;

pub mod discharge_deposition;

pub mod discharge_neutral_diffusion;

pub mod discharge_ion_heat;
pub mod discharge_ion_viscosity;

pub mod discharge_dynamic;

pub mod discharge_dynamic_grid;

pub mod discharge_adaptive;

pub mod discharge_evolving;

pub mod discharge_coupled_thermal;

pub mod discharge_coupled_momentum;

pub mod discharge_population_transport;

pub mod discharge_coupled;

pub mod discharge_collection;

pub mod discharge_spatial;

pub mod discharge_extrapolated;
