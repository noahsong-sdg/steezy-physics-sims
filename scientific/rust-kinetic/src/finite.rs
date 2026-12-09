//! Open neutral-gas cylinder: exact flight, local DSMC and explicit boundary ledgers.
use crate::{cylinder::{self,Cylinder,Exit,Molecule},dsmc,Particle,Rng,Species};
use std::f64::consts::{PI,TAU};

#[derive(Clone,Debug)]
pub struct Config {
    pub geometry:Cylinder,
    pub masses:Vec<f64>,
    pub cross_sections:Vec<Vec<f64>>,
    /// Fractions of incoming number flux, not reservoir composition.
    pub feed_fractions:Vec<f64>,
    pub feed_temperature:f64,
    pub arrival_rate:f64,
    pub weight:f64,
    pub dt:f64,
    /// Radial, azimuthal and axial collision-cell counts.
    pub cells:[usize;3],
}

#[derive(Clone,Debug)]
pub struct Tally {pub counts:Vec<u64>,pub energy:f64,pub angular:f64,pub residence:f64}
impl Tally {
    fn empty(species:usize)->Self {Self{counts:vec![0;species],energy:0.0,angular:0.0,residence:0.0}}
    fn add(&mut self,p:&Molecule,mass:f64,weight:f64,age:f64) {
        self.counts[p.species]+=1;
        self.energy+=energy(p,mass)*weight; self.angular+=angular(p,mass)*weight;
        self.residence+=age;
    }
    pub fn count(&self)->u64 {self.counts.iter().sum()}
}
#[derive(Clone,Debug)]
pub struct Ledger {
    pub feed:Tally,pub product:Tally,pub waste:Tally,pub backflow:Tally,
    pub wall_energy:f64,pub wall_angular:f64,pub wall_heat:f64,
    pub collision_angular_defect:f64,pub collisions:usize,pub wall_hits:usize,
}
pub struct Resident {pub molecule:Molecule,pub born:f64}
pub struct Vessel {
    config:Config,ledger:Ledger,
    particles:Vec<Resident>,species:Vec<Species>,volumes:Vec<f64>,bins:Vec<Vec<usize>>,
    scratch:Vec<Particle>,feed_rng:Rng,wall_rng:Rng,collision_rng:Rng,
    time:f64,next_arrival:f64,failed:bool,
}
fn energy(p:&Molecule,m:f64)->f64 {0.5*m*p.velocity.iter().map(|v|v*v).sum::<f64>()}
fn angular(p:&Molecule,m:f64)->f64 {m*(p.position[0]*p.velocity[1]-p.position[1]*p.velocity[0])}

impl Vessel {
    pub fn new(config:Config,seed:u64)->Result<Self,String> {
        let species:Vec<_>=config.masses.iter().map(|&mass|Species{mass,charge:0.0}).collect();
        dsmc::validate(&[],&species,1.0,1,config.weight,&config.cross_sections,config.dt)?;
        let sum:f64=config.feed_fractions.iter().sum();
        if config.cells.contains(&0) || config.feed_fractions.len()!=species.len()
            || config.feed_fractions.iter().any(|v|!v.is_finite() || *v<0.0) || (sum-1.0).abs()>1e-12
            || !config.arrival_rate.is_finite() || config.arrival_rate<=0.0
            || !config.feed_temperature.is_finite() || config.feed_temperature<=0.0 || config.dt<=0.0 {
            return Err("Invalid finite-vessel feed, cells or timestep".into());
        }
        let g=&config.geometry;
        cylinder::fly(&mut Molecule{position:[0.0,0.0,g.length/2.0],velocity:[0.0;3],species:0},g,
            species[0].mass,0.0,&mut Rng::new(seed))?;
        let [nr,nt,nz]=config.cells;
        let total=nr.checked_mul(nt).and_then(|n|n.checked_mul(nz)).ok_or("Cell-count overflow")?;
        let mut volumes=Vec::with_capacity(total);
        for _z in 0..nz {for _theta in 0..nt {for r in 0..nr {
            let inner=g.radius*r as f64/nr as f64;let outer=g.radius*(r+1) as f64/nr as f64;
            volumes.push(PI*(outer-inner)*(outer+inner)/nt as f64*g.length/nz as f64);
        }}}
        if volumes.iter().any(|v|!v.is_finite() || *v<=0.0) {return Err("Unrepresentable collision volume".into());}
        let n=species.len();
        let ledger=Ledger{feed:Tally::empty(n),product:Tally::empty(n),waste:Tally::empty(n),backflow:Tally::empty(n),
            wall_energy:0.0,wall_angular:0.0,wall_heat:0.0,collision_angular_defect:0.0,collisions:0,wall_hits:0};
        let mut feed_rng=Rng::new(seed);
        let next_arrival=-(1.0-feed_rng.uniform()).ln()/config.arrival_rate;
        Ok(Self{config,ledger,particles:Vec::new(),species,volumes,bins:vec![Vec::new();total],scratch:Vec::new(),
            feed_rng,wall_rng:Rng::new(seed^0x243f6a8885a308d3),collision_rng:Rng::new(seed^0x13198a2e03707344),
            time:0.0,next_arrival,failed:false})
    }
    pub fn time(&self)->f64 {self.time}
    pub fn config(&self)->&Config {&self.config}
    pub fn ledger(&self)->&Ledger {&self.ledger}
    pub fn particles(&self)->&[Resident] {&self.particles}
    pub fn is_accepted(&self)->bool {!self.failed}
    /// Population of the last collision partition; empty inventory returns zeros.
    pub fn collision_population(&self)->(usize,f64,f64) {
        let occupied=self.bins.iter().filter(|b|!b.is_empty()).count();
        let total=self.particles.len();
        if total==0 {return (0,0.0,0.0);}
        (occupied,total as f64/occupied as f64,self.bins.iter().filter(|b|b.len()==1).count() as f64/total as f64)
    }
    pub fn inventory(&self)->Tally {
        let mut tally=Tally::empty(self.species.len());
        for p in &self.particles {tally.add(&p.molecule,self.species[p.molecule.species].mass,self.config.weight,self.time-p.born);}
        tally
    }
    /// Exact number balances and signed energy/angular-momentum residuals.
    pub fn residuals(&self)->(Vec<i128>,f64,f64) {
        let inventory=self.inventory();let l=&self.ledger;
        let counts=(0..self.species.len()).map(|s|inventory.counts[s] as i128-l.feed.counts[s] as i128
            +l.product.counts[s] as i128+l.waste.counts[s] as i128+l.backflow.counts[s] as i128).collect();
        (counts,inventory.energy-l.feed.energy+l.product.energy+l.waste.energy+l.backflow.energy-l.wall_energy,
            inventory.angular-l.feed.angular+l.product.angular+l.waste.angular+l.backflow.angular-l.wall_angular-l.collision_angular_defect)
    }
    fn flight(&mut self,mut p:Resident,duration:f64,start:f64)->Result<(),String> {
        let mass=self.species[p.molecule.species].mass;
        let f=cylinder::fly(&mut p.molecule,&self.config.geometry,mass,duration,&mut self.wall_rng)?;
        let w=self.config.weight;
        self.ledger.wall_energy+=w*f.wall_energy;self.ledger.wall_angular+=w*f.wall_angular_momentum;
        self.ledger.wall_heat+=w*f.wall_heat;self.ledger.wall_hits+=f.wall_hits;
        if let Some(exit)=f.exit {
            let tally=match exit {Exit::Product=>&mut self.ledger.product,Exit::Waste=>&mut self.ledger.waste,Exit::Backflow=>&mut self.ledger.backflow};
            tally.add(&p.molecule,mass,w,start+f.elapsed-p.born);
        } else {self.particles.push(p);}
        Ok(())
    }
    fn collide(&mut self)->Result<(),String> {
        self.scratch.clear();for bin in &mut self.bins {bin.clear();}
        let [nr,nt,nz]=self.config.cells;let g=&self.config.geometry;
        let mut before=0.0;
        for (i,p) in self.particles.iter().enumerate() {
            let m=&p.molecule;let r=m.position[0].hypot(m.position[1]);
            let ir=((r/g.radius*nr as f64) as usize).min(nr-1);
            let it=((m.position[1].atan2(m.position[0]).rem_euclid(TAU)/TAU*nt as f64) as usize).min(nt-1);
            let iz=((m.position[2]/g.length*nz as f64) as usize).min(nz-1);
            self.bins[(iz*nt+it)*nr+ir].push(i);
            self.scratch.push(Particle{x:0.0,v:m.velocity,species:m.species});
            before+=angular(m,self.species[m.species].mass);
        }
        let stats=dsmc::collide_partition(&mut self.scratch,&self.species,&self.bins,&self.volumes,
            self.config.weight,&self.config.cross_sections,self.config.dt/2.0,&mut self.collision_rng)?;
        let mut after=0.0;
        for (p,scratch) in self.particles.iter_mut().zip(&self.scratch) {
            p.molecule.velocity=scratch.v;after+=angular(&p.molecule,self.species[p.molecule.species].mass);
        }
        self.ledger.collision_angular_defect+=self.config.weight*(after-before);
        self.ledger.collisions+=stats.accepted;Ok(())
    }
    fn sample_feed(&mut self)->Molecule {
        let g=&self.config.geometry;
        let draw=self.feed_rng.uniform();let mut cumulative=0.0;let mut s=self.species.len()-1;
        for (i,f) in self.config.feed_fractions.iter().enumerate() {cumulative+=f;if draw<cumulative {s=i;break;}}
        let radius=g.radius*self.feed_rng.uniform().sqrt();let angle=TAU*self.feed_rng.uniform();
        let sigma=(self.config.feed_temperature/self.species[s].mass).sqrt();
        Molecule{position:[radius*angle.cos(),radius*angle.sin(),0.0],
            velocity:[sigma*self.feed_rng.normal(),sigma*self.feed_rng.normal(),sigma*(-2.0*(1.0-self.feed_rng.uniform()).ln()).sqrt()],species:s}
    }
    pub fn step(&mut self)->Result<(),String> {
        if self.failed {return Err("Failed finite-vessel state: restart with refined settings".into());}
        let result=self.advance();self.failed=result.is_err();result
    }
    fn advance(&mut self)->Result<(),String> {
        let end=self.time+self.config.dt;
        if !end.is_finite() || end<=self.time {return Err("Unrepresentable vessel time advance".into());}
        self.collide()?;
        let previous=std::mem::take(&mut self.particles);
        self.particles=Vec::with_capacity(previous.len());
        for p in previous {self.flight(p,self.config.dt,self.time)?;}
        while self.next_arrival<end {
            let born=self.next_arrival;let molecule=self.sample_feed();
            self.ledger.feed.add(&molecule,self.species[molecule.species].mass,self.config.weight,0.0);
            self.flight(Resident{molecule,born},end-born,born)?;
            let next=born-(1.0-self.feed_rng.uniform()).ln()/self.config.arrival_rate;
            if next<=born {return Err("Unrepresentable feed-arrival interval".into());}self.next_arrival=next;
        }
        self.collide()?;self.time=end;Ok(())
    }
}
