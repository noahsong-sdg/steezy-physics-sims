//! H-H transport fit and fixed-temperature Maxwell/VSS moment surrogate.
//! Bruno et al. (2010), Eq. 11/Table I; Mutation++ CapitelliIntegrals applies
//! pi and angstrom-squared units. This matches Q11/Q22 at the declared T,
//! not the full physical differential cross section or its energy dependence.
use crate::{dsmc::{self, CollisionStats}, Particle, Rng, Species};
use std::f64::consts::{PI, TAU};
const KB: f64 = 1.380649e-23;
const Q11: [f64; 7] = [15.09506044,-1.25710008,9.57839369,-3.80371463,0.98646613,9.25705877,-0.93611707];
const Q12: [f64; 7] = [14.14566908,-1.17057105,9.02830724,-3.00779776,0.74653903,9.10299040,-0.68184353];
const Q13: [f64; 7] = [13.39722075,-1.09886403,8.50097335,-2.86025395,0.85345727,8.90666490,-0.67571329];
const Q22: [f64; 7] = [22.08948804,-1.85066626,8.50932055,-7.66943974,0.77454531,9.69545318,-0.62104466];

#[derive(Debug, Clone, Copy)]
pub struct Transport { pub q11: f64, pub q12: f64, pub q13: f64, pub q22: f64 }
impl Transport {
    /// Published Bruno collision-integral fit domain, without evaluating a fit.
    pub fn supports_temperature(temperature:f64)->bool {
        temperature.is_finite() && (50.0..=50000.0).contains(&temperature)
    }

    /// Reduced collision integrals in m²; the source fit covers 50–50000 K.
    pub fn at_temperature(temperature: f64) -> Result<Self, String> {
        if !Self::supports_temperature(temperature) {
            return Err("H-H transport temperature must be within 50..=50000 K".into());
        }
        let x = temperature.ln();
        let fit = |a: [f64;7]| PI*1e-20*((a[0]+a[1]*x)/(1.0+(-2.0*(x-a[2])/a[3]).exp())
            +a[4]/(1.0+(-2.0*(x-a[5])/a[6]).exp()));
        Ok(Self { q11: fit(Q11), q12: fit(Q12), q13: fit(Q13), q22: fit(Q22) })
    }
    /// First quasi-isotopic Chapman–Enskog thermal-diffusion factor (paper III.7).
    /// Positive values drive D toward cold gas. H/D's 2:1 mass ratio limits this approximation.
    pub fn thermal_diffusion_factor(&self, light_mass:f64, heavy_mass:f64)->Result<f64,String> {
        if !light_mass.is_finite() || !heavy_mass.is_finite() || light_mass<=0. || heavy_mass<=0. {
            return Err("finite positive isotope masses required".into());
        }
        let a=self.q22/self.q11;
        let b=(5.*self.q12-4.*self.q13)/self.q11;
        let c=self.q12/self.q11;
        let scale=heavy_mass.max(light_mass);
        let contrast=(heavy_mass/scale-light_mass/scale)/(heavy_mass/scale+light_mass/scale);
        let value=15.*(2.*a+5.)*(6.*c-5.)/(2.*a*(16.*a-12.*b+55.))*contrast;
        if !value.is_finite() {return Err("unrepresentable thermal diffusion factor".into());}
        Ok(value)
    }
}

pub struct Maxwell {
    pub transport: Transport,
    alpha: f64,
    species: Vec<Species>,
    kernels: Vec<Vec<f64>>,
}
impl Maxwell {
    /// Masses are kg. Each isotope pair shares the H-H transport fit.
    pub fn new(temperature: f64, masses: impl AsRef<[f64]>) -> Result<Self, String> {
        let masses = masses.as_ref();
        let transport = Transport::at_temperature(temperature)?;
        if masses.is_empty() || masses.iter().any(|m| !m.is_finite() || *m<=0.0) {
            return Err("Hydrogen masses must be finite and positive".into());
        }
        let ratio = transport.q22/transport.q11;
        let alpha = 2.0*ratio/(2.5-ratio);
        if !alpha.is_finite() || alpha<=0.0 { return Err("Unrepresentable VSS angular moment ratio".into()); }
        let mut kernels = vec![vec![0.0;masses.len()];masses.len()];
        for (i,&a) in masses.iter().enumerate() { for (j,&b) in masses.iter().enumerate() {
            let reduced = a.min(b)/(1.0+a.min(b)/a.max(b));
            let c = transport.q11*(alpha+1.0)*(2.0*KB*temperature/reduced).sqrt()/(3.0*PI.sqrt()/4.0);
            if !c.is_finite() || c<=0.0 { return Err("Unrepresentable hydrogen pair kernel".into()); }
            kernels[i][j]=c;
        }}
        Ok(Self { transport, alpha, species: masses.iter().map(|&mass| Species {mass,charge:0.0}).collect(), kernels })
    }
    pub fn alpha(&self) -> f64 { self.alpha }

    /// Constant sigma(g)*g in m³/s, including its finite g=0 limit.
    pub fn pair_kernel(&self, a: usize, b: usize) -> f64 { self.kernels[a][b] }

    pub fn collide(&self, particles: &mut [Particle], length: f64, cells: usize,
        weight: f64, dt: f64, rng: &mut Rng) -> Result<CollisionStats,String> {
        // The shared validator checks domain, masses and particle state; this
        // symmetric finite matrix is used only for validation, not as sigma.
        dsmc::validate(particles,&self.species,length,cells,weight,&self.kernels,dt)?;
        let volume=length/cells as f64;
        let mut bins=vec![Vec::new();cells];
        for (i,p) in particles.iter().enumerate() {
            bins[((p.x/length*cells as f64) as usize).min(cells-1)].push(i);
        }
        self.collide_core(particles,&bins,&vec![volume;cells],weight,dt,rng)
    }

    /// Collide a full particle partition using geometry-owned cell volumes.
    /// Positions are deliberately ignored; dt=0 is permitted, as in `collide`.
    pub fn collide_partition(&self, particles: &mut [Particle], bins: &[Vec<usize>],
        volumes: &[f64], weight: f64, dt: f64, rng: &mut Rng) -> Result<CollisionStats,String> {
        if bins.len()!=volumes.len() || volumes.iter().any(|v| !v.is_finite() || *v<=0.0)
            || !weight.is_finite() || weight<=0.0 || !dt.is_finite() || dt<0.0 {
            return Err("collision volumes and weight must be positive and finite; dt must be nonnegative and finite".into());
        }
        if self.species.is_empty() || self.species.iter().any(|s| !s.mass.is_finite() || s.mass<=0.0)
            || particles.iter().any(|p| p.species>=self.species.len() || p.v.iter().any(|v| !v.is_finite())) {
            return Err("collision particles require valid species, finite velocities and positive finite masses".into());
        }
        let mut seen=vec![false;particles.len()];
        for &i in bins.iter().flatten() {
            if i>=seen.len() || seen[i] {
                return Err("collision bins must contain each particle exactly once".into());
            }
            seen[i]=true;
        }
        if seen.iter().any(|present| !present) {
            return Err("collision bins must contain each particle exactly once".into());
        }
        self.collide_core(particles,bins,volumes,weight,dt,rng)
    }

    fn collide_core(&self, particles: &mut [Particle], bins: &[Vec<usize>],
        volumes: &[f64], weight: f64, dt: f64, rng: &mut Rng) -> Result<CollisionStats,String> {
        let mut stats=CollisionStats::default();
        let mut plans=Vec::with_capacity(bins.len());
        for (bin,volume) in bins.iter().zip(volumes) {
            let mut counts=vec![0usize;self.species.len()];
            for &i in bin { counts[particles[i].species]+=1; }
            let mut maximum: f64=0.0;
            for a in 0..counts.len() { for b in a..counts.len() {
                if counts[a]>0 && counts[b]>usize::from(a==b) { maximum=maximum.max(self.kernels[a][b]); }
            }}
            let rate=bin.len().saturating_sub(1) as f64*weight/volume*maximum*dt;
            if !rate.is_finite() || rate>0.2 {
                return Err("collision timestep exceeds conservative rate*dt <= 0.2; refine timestep".into());
            }
            stats.max_rate_dt=stats.max_rate_dt.max(rate);
            plans.push((maximum,0.5*bin.len() as f64*rate));
        }
        for (bin,(maximum,expected)) in bins.iter().zip(plans) {
            if maximum==0.0 || expected==0.0 { continue; }
            let count=expected.floor() as usize+usize::from(rng.uniform()<expected.fract());
            stats.candidates+=count;
            for _ in 0..count {
                let a=rng.index(bin.len());
                let mut b=rng.index(bin.len()-1);
                if b>=a {b+=1;}
                let (i,j)=(bin[a],bin[b]);
                let (sa,sb)=(particles[i].species,particles[j].species);
                if rng.uniform()>=self.kernels[sa][sb]/maximum {continue;}
                let (va,vb)=(particles[i].v,particles[j].v);
                let relative=std::array::from_fn(|k| va[k]-vb[k]);
                let scattered=scatter(relative,2.0*rng.uniform().powf(1.0/self.alpha)-1.0,TAU*rng.uniform());
                let (ma,mb)=(self.species[sa].mass,self.species[sb].mass);
                let scale=ma.max(mb);
                let fa=(ma/scale)/(ma/scale+mb/scale);
                let fb=(mb/scale)/(ma/scale+mb/scale);
                for k in 0..3 {
                    let center=fa*va[k]+fb*vb[k];
                    particles[i].v[k]=center+fb*scattered[k];
                    particles[j].v[k]=center-fa*scattered[k];
                }
                stats.accepted+=1;
            }
        }
        Ok(stats)
    }
}

fn scatter(relative: [f64;3], cosine: f64, phi: f64) -> [f64;3] {
    let speed=relative[0].hypot(relative[1]).hypot(relative[2]);
    if speed==0.0 { return [0.0;3]; }
    let axis=relative.map(|v|v/speed);
    let helper=if axis[2].abs()<0.9 {[0.0,0.0,1.0]} else {[1.0,0.0,0.0]};
    let mut tangent=cross(axis,helper);
    let norm=tangent[0].hypot(tangent[1]).hypot(tangent[2]);
    tangent=tangent.map(|v|v/norm);
    let second=cross(axis,tangent);
    let sine=(1.0-cosine*cosine).max(0.0).sqrt();
    std::array::from_fn(|k| speed*(cosine*axis[k]+sine*(phi.cos()*tangent[k]+phi.sin()*second[k])))
}
fn cross(a:[f64;3],b:[f64;3])->[f64;3] {
    [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn scattering_preserves_speed_and_incoming_angle_under_rotations() {
        for v in [[3.0,4.0,0.0],[0.0,3.0,4.0],[4.0,0.0,3.0],[0.0,0.0,5.0]] {
            for phi in [0.0,0.7,2.1] {
                let out=scatter(v,0.3,phi);
                assert!((out.iter().map(|x|x*x).sum::<f64>()-25.0).abs()<1e-12);
                assert!((out.iter().zip(v).map(|(a,b)|a*b).sum::<f64>()/25.0-0.3).abs()<1e-14);
            }
        }
        assert_eq!(scatter([0.0;3],0.4,1.0),[0.0;3]);
    }
}

#[cfg(test)]
mod thermal_diffusion_tests {
    use super::*;
    #[test]
    fn published_sign_change_and_isotope_symmetry() {
        for (t,alpha) in [(300.,0.17),(3000.,0.08),(10000.,-0.09)] {
            let q=Transport::at_temperature(t).unwrap();
            let value=q.thermal_diffusion_factor(1.,2.).unwrap();
            assert!((value-alpha).abs()<0.006);
            assert_eq!(q.thermal_diffusion_factor(2.,1.).unwrap(),-value);
            assert_eq!(q.thermal_diffusion_factor(1.,1.).unwrap(),0.);
        }
        let q=Transport::at_temperature(300.).unwrap();
        assert!(q.thermal_diffusion_factor(0.,2.).is_err());
    }
}

#[cfg(test)]
mod partition_tests {
    use super::*;
    // Frozen pre-extraction implementation: catches RNG and arithmetic drift.
    impl Maxwell {
    fn legacy_planar_collide(&self, particles: &mut [Particle], length: f64, cells: usize,
        weight: f64, dt: f64, rng: &mut Rng) -> Result<CollisionStats,String> {
        // The shared validator checks domain, masses and particle state; this
        // symmetric finite matrix is used only for validation, not as sigma.
        dsmc::validate(particles,&self.species,length,cells,weight,&self.kernels,dt)?;
        let volume=length/cells as f64;
        let mut bins=vec![Vec::new();cells];
        for (i,p) in particles.iter().enumerate() {
            bins[((p.x/length*cells as f64) as usize).min(cells-1)].push(i);
        }
        let mut stats=CollisionStats::default();
        let mut plans=Vec::with_capacity(cells);
        for bin in &bins {
            let mut counts=vec![0usize;self.species.len()];
            for &i in bin { counts[particles[i].species]+=1; }
            let mut maximum: f64=0.0;
            for a in 0..counts.len() { for b in a..counts.len() {
                if counts[a]>0 && counts[b]>usize::from(a==b) { maximum=maximum.max(self.kernels[a][b]); }
            }}
            let rate=bin.len().saturating_sub(1) as f64*weight/volume*maximum*dt;
            if !rate.is_finite() || rate>0.2 {
                return Err("collision timestep exceeds conservative rate*dt <= 0.2; refine timestep".into());
            }
            stats.max_rate_dt=stats.max_rate_dt.max(rate);
            plans.push((maximum,0.5*bin.len() as f64*rate));
        }
        for (bin,(maximum,expected)) in bins.iter().zip(plans) {
            if maximum==0.0 || expected==0.0 { continue; }
            let count=expected.floor() as usize+usize::from(rng.uniform()<expected.fract());
            stats.candidates+=count;
            for _ in 0..count {
                let a=rng.index(bin.len());
                let mut b=rng.index(bin.len()-1);
                if b>=a {b+=1;}
                let (i,j)=(bin[a],bin[b]);
                let (sa,sb)=(particles[i].species,particles[j].species);
                if rng.uniform()>=self.kernels[sa][sb]/maximum {continue;}
                let (va,vb)=(particles[i].v,particles[j].v);
                let relative=std::array::from_fn(|k| va[k]-vb[k]);
                let scattered=scatter(relative,2.0*rng.uniform().powf(1.0/self.alpha)-1.0,TAU*rng.uniform());
                let (ma,mb)=(self.species[sa].mass,self.species[sb].mass);
                let scale=ma.max(mb);
                let fa=(ma/scale)/(ma/scale+mb/scale);
                let fb=(mb/scale)/(ma/scale+mb/scale);
                for k in 0..3 {
                    let center=fa*va[k]+fb*vb[k];
                    particles[i].v[k]=center+fb*scattered[k];
                    particles[j].v[k]=center-fa*scattered[k];
                }
                stats.accepted+=1;
            }
        }
        Ok(stats)
    }
    }
    fn particles() -> Vec<Particle> {
        (0..80).map(|i| Particle { x:(i as f64+0.5)/80.,
            v:[i as f64*13.-500., (i%7) as f64*37., -(i as f64)*9.], species:i%2 }).collect()
    }
    fn bits(particles: &[Particle]) -> Vec<(u64,[u64;3],usize)> {
        particles.iter().map(|p| (p.x.to_bits(),p.v.map(f64::to_bits),p.species)).collect()
    }
    fn stats_bits(s: CollisionStats) -> (usize,usize,u64) {
        (s.accepted,s.candidates,s.max_rate_dt.to_bits())
    }
    #[test]
    fn planar_partition_and_original_are_bitexact() {
        let model=Maxwell::new(300.,[1.67e-27,3.34e-27]).unwrap();
        let initial=particles();
        let bins:Vec<Vec<usize>>=(0..4).map(|cell| (cell*20..(cell+1)*20).collect()).collect();
        let weight=0.1*0.25/(19.*model.pair_kernel(0,0));
        for seed in [0,1,42,999] {
            let (mut old,mut planar,mut partition)=(initial.clone(),initial.clone(),initial.clone());
            let (mut a,mut b,mut c)=(Rng::new(seed),Rng::new(seed),Rng::new(seed));
            let mut accepted=0;
            for _ in 0..20 {
                let expected=model.legacy_planar_collide(&mut old,1.,4,weight,1.,&mut a).unwrap();
                let actual=model.collide(&mut planar,1.,4,weight,1.,&mut b).unwrap();
                let supplied=model.collide_partition(&mut partition,&bins,&[0.25;4],weight,1.,&mut c).unwrap();
                assert_eq!(stats_bits(expected),stats_bits(actual));
                assert_eq!(stats_bits(expected),stats_bits(supplied));
                assert_eq!(bits(&old),bits(&planar));
                assert_eq!(bits(&old),bits(&partition));
                accepted+=expected.accepted;
            }
            assert!(accepted>0);
            for _ in 0..8 {
                let expected=a.uniform().to_bits();
                assert_eq!(expected,b.uniform().to_bits());
                assert_eq!(expected,c.uniform().to_bits());
            }
        }
    }
    #[test]
    fn nonuniform_volumes_and_conservation_without_position_domain() {
        let model=Maxwell::new(300.,[1.67e-27,3.34e-27]).unwrap();
        let mut p=particles();
        for (i,p) in p.iter_mut().enumerate() { p.x=if i%2==0 {f64::NAN} else {-10.}; }
        let bins=vec![(0..40).collect(),(40..80).collect()];
        let weight=0.1/(39.*model.pair_kernel(0,0));
        let moments=|p:&[Particle]| -> [f64;4] {
            std::array::from_fn(|d| p.iter().map(|p| model.species[p.species].mass*
                if d<3 {p.v[d]} else {p.v.iter().map(|v| v*v).sum::<f64>()/2.}).sum())
        };
        let before=moments(&p);
        let mut rng=Rng::new(19);
        let mut accepted=0;
        for _ in 0..50 {
            let stats=model.collide_partition(&mut p,&bins,&[1.,2.],weight,1.,&mut rng).unwrap();
            assert_eq!(stats.max_rate_dt.to_bits(),(39.*weight/1.*model.pair_kernel(0,0)).to_bits());
            accepted+=stats.accepted;
        }
        assert!(accepted>0);
        for (a,b) in before.into_iter().zip(moments(&p)) { assert!((a-b).abs()<a.abs()*1e-12); }
        let swapped=model.collide_partition(&mut p,&bins,&[4.,2.],weight,1.,&mut rng).unwrap();
        assert_eq!(swapped.max_rate_dt.to_bits(),(39.*weight/2.*model.pair_kernel(0,0)).to_bits());
    }
    #[test]
    fn invalid_inputs_and_late_rate_guard_are_atomic() {
        let mut model=Maxwell::new(300.,[1.67e-27,3.34e-27]).unwrap();
        let initial=particles();
        let full=vec![(0..40).collect::<Vec<_>>(),(40..80).collect::<Vec<_>>()];
        let mut cases=vec![(vec![vec![0;80]],vec![1.],1.,1.)];
        let mut missing=full.clone(); missing[1].pop();
        let mut out=full.clone(); out[1][0]=80;
        cases.push((missing,vec![1.,1.],1.,1.));
        cases.push((out,vec![1.,1.],1.,1.));
        cases.push((full.clone(),vec![1.],1.,1.));
        for value in [0.,-1.,f64::NAN,f64::INFINITY] {
            cases.push((full.clone(),vec![1.,value],1.,1.));
            cases.push((full.clone(),vec![1.,1.],value,1.));
        }
        for dt in [-1.,f64::NAN,f64::INFINITY] { cases.push((full.clone(),vec![1.,1.],1.,dt)); }
        let weight=0.1/(39.*model.pair_kernel(0,0));
        cases.push((full.clone(),vec![1.,0.1],weight,1.));
        for (bins,volumes,weight,dt) in cases {
            let mut p=initial.clone(); let mut rng=Rng::new(7);
            assert!(model.collide_partition(&mut p,&bins,&volumes,weight,dt,&mut rng).is_err());
            assert_eq!(bits(&p),bits(&initial));
            assert_eq!(rng.uniform(),Rng::new(7).uniform());
        }
        for invalid in 0..3 {
            let mut p=initial.clone();
            if invalid==0 {p[79].species=2;} else if invalid==1 {p[79].v[2]=f64::NAN;}
            else {model.species[1].mass=0.;}
            let before=bits(&p); let mut rng=Rng::new(7);
            assert!(model.collide_partition(&mut p,&full,&[1.,1.],weight,0.,&mut rng).is_err());
            assert_eq!(bits(&p),before);
            assert_eq!(rng.uniform(),Rng::new(7).uniform());
        }
        model.species[1].mass=3.34e-27;
        let mut p=initial.clone(); let mut rng=Rng::new(7);
        let stats=model.collide_partition(&mut p,&full,&[1.,1.],weight,0.,&mut rng).unwrap();
        assert_eq!(stats_bits(stats),(0,0,0));
        assert_eq!(bits(&p),bits(&initial));
        assert_eq!(rng.uniform(),Rng::new(7).uniform());
        assert!(model.collide_partition(&mut [],&[],&[],1.,0.,&mut rng).is_ok());
    }

}
