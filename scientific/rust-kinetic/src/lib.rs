pub mod dsmc;
pub mod pic;
pub mod studies;
pub mod analysis;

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
}

pub struct Simulation {
    particles: Vec<Particle>,
    config: Config,
    time: f64,
    rng: Rng,
    failed: bool,
}

impl Simulation {
    pub fn new(particles: Vec<Particle>, config: Config, seed: u64) -> Result<Self, String> {
        if config.cells < 4 || !config.length.is_finite() || config.length <= 0.0
            || !config.dt.is_finite() || config.dt <= 0.0
            || !config.weight.is_finite() || config.weight <= 0.0 || config.species.is_empty()
            || config.species.iter().any(|s| !s.mass.is_finite() || s.mass <= 0.0 || !s.charge.is_finite())
            || particles.iter().any(|p| p.species >= config.species.len() || !p.x.is_finite()
                || p.x < 0.0 || p.x >= config.length || p.v.iter().any(|v| !v.is_finite())) {
            return Err("Invalid kinetic domain, species, timestep, weight or particle".into());
        }
        dsmc::validate(&particles, &config.species, config.length, config.cells,
            config.weight, &config.cross_sections, config.dt)?;
        if config.self_consistent_field {
            pic::field(&particles, &config.species, config.length, config.cells, config.weight)?;
        }
        Ok(Self { particles, config, time: 0.0, rng: Rng::new(seed), failed: false })
    }

    pub fn particles(&self) -> &[Particle] { &self.particles }
    pub fn config(&self) -> &Config { &self.config }
    pub fn time(&self) -> f64 { self.time }
    pub fn is_accepted(&self) -> bool { !self.failed }

    /// Symmetric collision/field splitting; fields are recomputed from transported charge.
    pub fn step(&mut self) -> Result<usize, String> {
        if self.failed { return Err("Failed state: restart with a refined configuration".into()); }
        let result = self.advance();
        self.failed = result.is_err();
        result
    }

    fn advance(&mut self) -> Result<usize, String> {
        let c = &self.config;
        let first = dsmc::collide(&mut self.particles, &c.species, c.length, c.cells,
            c.weight, &c.cross_sections, 0.5*c.dt, &mut self.rng)?;
        if c.self_consistent_field {
            let f = pic::field(&self.particles, &c.species, c.length, c.cells, c.weight)?;
            pic::kick(&mut self.particles, &c.species, &f, 0.5*c.dt);
        }
        pic::drift(&mut self.particles, c.length, c.dt);
        if c.self_consistent_field {
            let f = pic::field(&self.particles, &c.species, c.length, c.cells, c.weight)?;
            pic::kick(&mut self.particles, &c.species, &f, 0.5*c.dt);
        }
        let last = dsmc::collide(&mut self.particles, &c.species, c.length, c.cells,
            c.weight, &c.cross_sections, 0.5*c.dt, &mut self.rng)?;
        self.time += c.dt;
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
