//! Bounded uniform zero-drift H/D transverse linear-response experiment (SI).
#[allow(dead_code)]
#[path = "support/discharge_profile.rs"]
mod profile;
use plasma_kinetic::{discharge::{Geometry, Grid}, discharge_exchange as exchange,
    discharge_neutral_diffusion as gas, discharge_state::{EV_J, KB, MASSES},
    hydrogen::Maxwell, Particle, Rng};
use std::{error::Error, fs::{self, File}, io::{BufWriter, Write}, path::{Path, PathBuf}};
type Result<T> = std::result::Result<T, Box<dyn Error>>;
const USAGE: &str = "hd_shear PROFILE NR NZ CELL LG_M AMPLITUDE_M_S PARTICLES CELLS DT_S DURATION_S SEEDS free|maxwell NEW_DIR";
#[derive(Debug)]
struct Args {
    profile: PathBuf, nr: usize, nz: usize, cell: usize, lg: f64, amplitude: f64,
    particles: usize, cells: usize, dt: f64, duration: f64, seeds: usize,
    maxwell: bool, out: PathBuf, steps: usize,
}
fn positive(s: &str) -> Result<f64> {
    let x: f64 = s.parse()?;
    if !x.is_finite() || x <= 0. { return Err("positive finite value required".into()); }
    Ok(x)
}
fn schedule(dt: f64, duration: f64) -> Result<usize> {
    let ratio = duration / dt;
    if !ratio.is_finite() || !(1. ..=1_000_000.).contains(&ratio)
        || (ratio-ratio.round()).abs() > 32.*f64::EPSILON*ratio.max(1.) {
        return Err("duration/dt must be integral, in 1..=1000000".into());
    }
    Ok(ratio.round() as usize)
}
impl Args {
    fn parse(a: &[String]) -> Result<Self> {
        if a.len() != 13 { return Err(USAGE.into()); }
        let mut c = Self { profile: PathBuf::from(&a[0]), nr:a[1].parse()?, nz:a[2].parse()?,
            cell:a[3].parse()?, lg:positive(&a[4])?, amplitude:positive(&a[5])?,
            particles:a[6].parse()?, cells:a[7].parse()?, dt:positive(&a[8])?,
            duration:positive(&a[9])?, seeds:a[10].parse()?,
            maxwell:match a[11].as_str() {"free"=>false,"maxwell"=>true,_=>return Err(USAGE.into())},
            out:PathBuf::from(&a[12]), steps:0 };
        c.steps = schedule(c.dt,c.duration)?;
        if c.nr == 0 || c.nz == 0 || c.nr.checked_mul(c.nz).is_none_or(|n| n>1_000_000)
            || !(64..=524_288).contains(&c.particles) || !(1..=4096).contains(&c.cells)
            || c.cells>c.particles || !(1..=16).contains(&c.seeds)
            || c.steps as u128*c.particles as u128*c.seeds as u128 > 20_000_000_000 {
            return Err("resource bounds: grid<=1e6, N=64..524288, cells<=4096 and N, seeds<=16, N*steps*seeds<=2e10".into());
        }
        if c.cell>=c.nr*c.nz || !(std::f64::consts::TAU*c.lg).is_finite() {
            return Err("invalid cell/domain".into());
        }
        Ok(c)
    }
}
fn create_output(path: &Path) -> Result<()> { fs::create_dir(path)?; Ok(()) }
fn counts(n: [f64;2], total: usize) -> Result<([usize;2],[f64;2],[f64;2])> {
    let sum = n.iter().sum::<f64>();
    if n.iter().any(|x| !x.is_finite() || *x<=0.) || !sum.is_finite() {
        return Err("positive finite species densities required".into());
    }
    let h = (total as f64*(n[0]/sum)).round() as usize;
    let count = [h,total-h];
    let represented = count.map(|v| sum*(v as f64/total as f64));
    let error = std::array::from_fn(|s| (represented[s]/n[s]-1.).abs());
    if count.iter().any(|v| *v<32) || error.iter().any(|v| !v.is_finite() || *v>=0.01) {
        return Err("each species needs >=32 particles and density rounding error <1%".into());
    }
    Ok((count,represented,error))
}
fn starts(count: [usize;2], kt: [f64;2], length: f64, seed: u64) -> Vec<Particle> {
    let mut rng = Rng::new(seed);
    let mut ps = Vec::with_capacity(count.iter().sum());
    for s in 0..2 { for i in 0..count[s] {
        // Ordinary jittered strata; independent Gaussian velocities, no rescaling,
        // recentering, colocated quiet pairs, or post-sampling temperature repair.
        ps.push(Particle {x:length*(i as f64+rng.uniform())/count[s] as f64,
            v:std::array::from_fn(|_| rng.normal()*(kt[s]/MASSES[s]).sqrt()), species:s});
    }}
    ps
}
fn perturb(base: &[Particle], amplitude: f64, k: f64) -> Vec<Particle> {
    base.iter().map(|p| {let mut p=p.clone(); p.v[1]+=amplitude*(k*p.x).sin(); p}).collect()
}
fn stream(ps: &mut [Particle], dt: f64, length: f64) {
    for p in ps { p.x=(p.x+dt*p.v[0]).rem_euclid(length); }
}
#[derive(Debug, Clone, Copy)]
struct Moments { u:[f64;2], stress:[f64;2], momentum:[f64;3], energy:f64, mass:f64, count:[usize;2] }
fn moments(ps: &[Particle], k: f64, density_factor: f64, weight: f64) -> Moments {
    let mut m=Moments {u:[0.;2],stress:[0.;2],momentum:[0.;3],energy:0.,mass:0.,count:[0;2]};
    for p in ps {
        let s=p.species;
        m.count[s]+=1;
        m.u[s]+=2.*p.v[1]*(k*p.x).sin();
        m.stress[s]+=2.*density_factor*MASSES[s]*p.v[0]*p.v[1]*(k*p.x).cos();
        m.mass+=weight*MASSES[s];
        for d in 0..3 {m.momentum[d]+=weight*MASSES[s]*p.v[d];}
        m.energy+=0.5*weight*MASSES[s]*p.v.iter().map(|v|v*v).sum::<f64>();
    }
    for s in 0..2 {m.u[s]/=m.count[s] as f64;}
    m
}
fn gates(m: Moments, initial: Moments) -> (f64,f64,bool) {
    let e=(m.energy/initial.energy-1.).abs();
    let p=m.momentum.iter().zip(initial.momentum).map(|(a,b)|(a-b).abs())
        .fold(0.,f64::max)/(2.*initial.mass*initial.energy).sqrt();
    let finite_momentum = m.momentum.iter().chain(&initial.momentum).all(|v| v.is_finite());
    (e,p,finite_momentum && e.is_finite() && p.is_finite() && e<1e-10 && p<1e-10 && m.count==initial.count)
}
// Exact finite-particle derivative: x streaming is independent of shear sign.
fn discrete(base: &[Particle], count:[usize;2], n:[f64;2], k:f64, t:f64) -> ([f64;2],[f64;2]) {
    let mut u=[0.;2]; let mut stress=[0.;2];
    for p in base {
        let s=p.species;
        let shear=(k*p.x).sin(); let phase=k*(p.x+p.v[0]*t);
        u[s]+=2.*shear*phase.sin()/count[s] as f64;
        stress[s]+=2.*n[s]*MASSES[s]*p.v[0]*shear*phase.cos()/count[s] as f64;
    }
    (u,stress)
}
fn gaussian(n:[f64;2], kt:[f64;2], k:f64, t:f64) -> ([f64;2],[f64;2]) {
    let u=std::array::from_fn(|s| (-0.5*k*k*kt[s]/MASSES[s]*t*t).exp());
    (u,std::array::from_fn(|s| -n[s]*kt[s]*k*t*u[s]))
}
// exp(-B t) via its two nonnegative eigenvalues. Rationalized slow
// eigenvalue avoids subtracting two large drag rates; no growing exponentials.
fn continuum(visc:[f64;2], drag:[f64;2], t:f64, initial:[f64;2]) -> [f64;2] {
    let a=visc[0]+drag[0]; let d=visc[1]+drag[1];
    let gap=(a-d).hypot(2.*drag[0].sqrt()*drag[1].sqrt());
    let fast=0.5*(a+d+gap);
    if fast==0. {return initial;}
    let slow=(visc[0]*visc[1]+visc[0]*drag[1]+visc[1]*drag[0])/fast;
    let es=(-slow*t).exp();
    let f=if gap==0. {-t*es} else {es*(-gap*t).exp_m1()/gap};
    [es*initial[0]+f*((a-slow)*initial[0]-drag[0]*initial[1]),
     es*initial[1]+f*((d-slow)*initial[1]-drag[1]*initial[0])]
}
struct Branch { ps:Vec<Particle>, rng:Rng, initial:Moments, collisions:usize, max_rate:f64 }
impl Branch {
    fn step(&mut self, c:&Args, law:&Maxwell, length:f64, weight:f64) -> Result<()> {
        if c.maxwell { self.collide(c,law,length,weight)?; }
        stream(&mut self.ps,c.dt,length);
        if c.maxwell { self.collide(c,law,length,weight)?; }
        Ok(())
    }
    fn collide(&mut self,c:&Args,law:&Maxwell,length:f64,weight:f64) -> Result<()> {
        let q=law.collide(&mut self.ps,length,c.cells,weight,c.dt*0.5,&mut self.rng)?;
        self.collisions+=q.accepted;
        self.max_rate=self.max_rate.max(q.max_rate_dt/(c.dt*0.5));
        Ok(())
    }
}
fn study(c:&Args) -> Result<()> {
    let g=Grid::new(Geometry::PUBLISHED,c.nr,c.nz)?;
    let (profile_time, cells)=profile::read_profile(&c.profile,&g)?;
    let saved=cells[c.cell]; let mut cell=saved;
    let input_n=cell.neutrals.map(|s|s.number_density_m3);
    let (count,n,error)=counts(input_n,c.particles)?;
    for s in 0..2 {cell.neutrals[s].number_density_m3=n[s]; cell.neutrals[s].velocity_m_s=[0.;3];}
    let kt=cell.neutrals.map(|s|s.temperature_ev*EV_J);
    let temperature=(n[0]*kt[0]+n[1]*kt[1])/((n[0]+n[1])*KB);
    let law=Maxwell::new(temperature,MASSES)?;
    let mu=gas::coefficients(&cell)?.viscosity_pa_s;
    let rho=std::array::from_fn::<_,2,_>(|s|n[s]*MASSES[s]);
    let species=std::array::from_fn(|s|exchange::Species {number_density_m3:n[s],mass_kg:MASSES[s],
        velocity_m_s:[0.;3],thermal_energy_j:kt[s]});
    let friction=exchange::Input::from_bruno(species,temperature)?.friction_kg_m3_s;
    let k=1./c.lg; let length=std::f64::consts::TAU*c.lg;
    let weight=(input_n[0]+input_n[1])*length/c.particles as f64;
    let visc=std::array::from_fn(|s|mu[s]*k*k/rho[s]);
    let drag=rho.map(|r|friction/r);
    let kernel:Vec<_>=(0..2).map(|s|[law.pair_kernel(s,0),law.pair_kernel(s,1)]).collect();
    let rates=std::array::from_fn::<_,2,_>(|s|n[0]*kernel[s][0]+n[1]*kernel[s][1]);
    if visc.iter().chain(drag.iter()).chain([k,length,weight].iter()).any(|x|!x.is_finite()||*x<=0.) {
        return Err("unrepresentable derived parameters".into());
    }
    fs::write(c.out.join("contract.txt"),format!(
        "{c:#?}\nprofile_time_s={profile_time:.17e}\nsaved_cell={saved:?}\nmasses_kg={MASSES:?}\ninput_n={input_n:?}\ncounts={count:?}\nrepresented_n={n:?}\nrelative_density_quantization_error={error:?}\nkBT_J={kt:?}\nbackground_velocity_m_s=[[0,0,0],[0,0,0]]\nweight={weight:.17e}\nlength_m={length:.17e}\nk_m_inv={k:.17e}\nfrozen_numberweighted_T_K={temperature:.17e}\npair_kernel_m3_s={kernel:?}\nVSS_alpha={}\ntransport={:?}\npartial_Wilke_mu_Pa_s={mu:?}\nreciprocal_K_kg_m3_s={friction:.17e}\nviscous_rates_s_inv={visc:?}\ndrag_rates_s_inv={drag:?}\ncollision_rates_s_inv={rates:?}\nthermal_transit_rates_s_inv={:?}\ncell_thermal_transit_rates_s_inv={:?}\n\
Scope: periodic uniform 1D3V linear response around uniform zero drift; no force, reactions, rotation, walls or cylindrical geometry. Area=1 m2. Independent Maxwell velocities and jittered stratified positions; sample mean velocity fluctuates around zero and is not subtracted.\n\
U is sine coefficient of raw transverse momentum divided by represented rho; stress is cosine coefficient of raw m vx vy. Derivatives=(plus-minus)/(2A). Raw versus local central stress differs O(A^2) in the continuum uniform zero-drift expansion (finite samples also carry bulk-flow noise); assess with a separate half-amplitude invocation at identical settings/seeds. No local-bin stress estimator.\n\
Plus/minus share starts and per-seed collision RNG initialization; evolving collision histories need not be exactly coupled. Seeds are independent replication units, time samples are not. No fitted decay or automatic precision claim.\n\
Maxwell/VSS matches thermal moments; it is not a qualified physical differential scattering law. Frozen kernel temperature does not freeze particle temperatures. Gaussian reference is an ensemble prediction; discrete reference verifies free evolution. Continuum uses represented densities and saved separate temperatures.\n\
Energy and all momentum components gated per branch against that branch's initial state at 1e-10; free discrete gates use absolute U tolerance 1e-9 and stress tolerance 1e-9 times n kBT/c. Rates and transit diagnostics are resolution evidence, not physical validation.\n",
        law.alpha(),law.transport,std::array::from_fn::<_,2,_>(|s|(kt[s]/MASSES[s]).sqrt()*k),
        std::array::from_fn::<_,2,_>(|s|(kt[s]/MASSES[s]).sqrt()*c.cells as f64/length)))?;
    let mut csv=BufWriter::new(File::create(c.out.join("response.csv"))?);
    writeln!(csv,"seed,time_s,UH,UD,stressH,stressD,UH_plus,UD_plus,stressH_plus,stressD_plus,UH_minus,UD_minus,stressH_minus,stressD_minus,gaussian_UH,gaussian_UD,gaussian_stressH,gaussian_stressD,discrete_UH,discrete_UD,discrete_stressH,discrete_stressD,continuum_UH,continuum_UD,continuum_stressH,continuum_stressD,energy_error_plus,momentum_error_plus,gate_plus,energy_error_minus,momentum_error_minus,gate_minus,raw_pyH_plus,raw_pyD_plus,raw_pyH_minus,raw_pyD_minus,countH,countD,collisions_plus,collisions_minus,max_rate_plus_s_inv,max_rate_minus_s_inv,free_discrete_gate")?;
    let mut reports:Vec<usize>=(0..=32).map(|i|i*c.steps/32).chain(0..=c.steps.min(8)).collect();
    reports.sort_unstable(); reports.dedup();
    for seed in 1..=c.seeds as u64 {
        let base=starts(count,kt,length,seed);
        let max_vx=base.iter().map(|p|p.v[0].abs()).fold(0.,f64::max);
        writeln!(fs::OpenOptions::new().append(true).open(c.out.join("contract.txt"))?,
            "seed={seed} initial_max_vx_m_s={max_vx:.17e} initial_max_cell_transit_rate_s_inv={:.17e} initial_max_cell_transit_dt={:.17e}",
            max_vx*c.cells as f64/length,max_vx*c.dt*c.cells as f64/length)?;
        let mut branches:Vec<_>=[1.,-1.].iter().map(|sign| {
            let ps=perturb(&base,sign*c.amplitude,k);
            let initial=moments(&ps,k,weight/length,weight);
            Branch{ps,rng:Rng::new(seed+10000),initial,collisions:0,max_rate:0.}
        }).collect();
        let mut last_accepted=String::from("none: no accepted state for this seed\n");
        for step in 0..=c.steps {
            let t=step as f64*c.dt;
            let m:Vec<_>=branches.iter().map(|b|moments(&b.ps,k,weight/length,weight)).collect();
            let gate:Vec<_>=m.iter().zip(&branches).map(|(&m,b)|gates(m,b.initial)).collect();
            let u=std::array::from_fn::<_,2,_>(|s|(m[0].u[s]-m[1].u[s])/(2.*c.amplitude));
            let stress=std::array::from_fn::<_,2,_>(|s|(m[0].stress[s]-m[1].stress[s])/(2.*c.amplitude));
            let (du,ds)=discrete(&base,count,n,k,t);
            let free_ok=c.maxwell || (0..2).all(|s|(u[s]-du[s]).abs()<1e-9 &&
                (stress[s]-ds[s]).abs()<1e-9*n[s]*kt[s]/(kt[s]/MASSES[s]).sqrt());
            let valid=gate.iter().all(|q|q.2) && free_ok;
            let transit=branches.iter().map(|b|b.ps.iter().map(|p|p.v[0].abs())
                .fold(0.,f64::max)*c.dt*c.cells as f64/length).collect::<Vec<_>>();
            let accepted=format!("seed={seed} step={step} time_s={t:.17e}\nmoments={m:?}\ngates={gate:?}\ncollisions={:?}\nmax_rate_s_inv={:?}\nmax_cell_transit_dt={transit:?}\n",
                branches.iter().map(|b|b.collisions).collect::<Vec<_>>(),
                branches.iter().map(|b|b.max_rate).collect::<Vec<_>>());
            // Retain accepted state in memory at every step; bounded report I/O.
            if valid {last_accepted=accepted.clone();}
            if reports.binary_search(&step).is_ok() || !valid {
                fs::write(c.out.join("last-accepted.txt"),&last_accepted)?;
            }
            if reports.binary_search(&step).is_ok() || !valid {
                let (gu,gs)=gaussian(n,kt,k,t); let cu=continuum(visc,drag,t,[1.;2]);
                write!(csv,"{seed},{t:.17e}")?;
                for values in [u,stress,m[0].u,m[0].stress,m[1].u,m[1].stress,gu,gs,du,ds,cu,
                    std::array::from_fn(|s|-mu[s]*k*cu[s])] {
                    for v in values {write!(csv,",{v:.17e}")?;}
                }
                for q in &gate {write!(csv,",{:.17e},{:.17e},{}",q.0,q.1,q.2)?;}
                for b in &m {for s in 0..2 {write!(csv,",{:.17e}",rho[s]*b.u[s])?;}}
                writeln!(csv,",{},{},{},{},{:.17e},{:.17e},{free_ok}",m[0].count[0],m[0].count[1],branches[0].collisions,branches[1].collisions,branches[0].max_rate,branches[1].max_rate)?;
                csv.flush()?;
            }
            if !valid {return Err(format!("invariant/discrete gate failed seed={seed} step={step}").into());}
            if step==c.steps {break;}
            for (i,b) in branches.iter_mut().enumerate() {
                if let Err(e)=b.step(c,&law,length,weight) {
                    fs::write(c.out.join("last-accepted.txt"),&accepted)?;
                    return Err(format!("seed={seed} branch={i} step={step}: {e}").into());
                }
            }
        }
    }
    Ok(())
}
fn main() -> Result<()> {
    let c=Args::parse(&std::env::args().skip(1).collect::<Vec<_>>())?;
    create_output(&c.out)?;
    fs::write(c.out.join("status.txt"),"running\n")?;
    fs::write(c.out.join("last-accepted.txt"),"none: initialization has not succeeded\n")?;
    let result=study(&c);
    fs::write(c.out.join("status.txt"),match &result {Ok(())=>"complete\n".into(),Err(e)=>format!("failed: {e}\n")})?;
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    fn close(a:f64,b:f64,tol:f64) {assert!((a-b).abs()<tol,"{a} versus {b}");}
    #[test]
    fn single_velocity_discrete_streaming_and_projection() {
        let length=std::f64::consts::TAU;
        let base:Vec<_>=(0..2).flat_map(|s|(0..64).map(move |i|Particle {
            x:length*(i as f64+0.5)/64.,v:[0.7,0.,0.],species:s})).collect();
        let mut plus=perturb(&base,0.2,1.); let mut minus=perturb(&base,-0.2,1.);
        for _ in 0..17 {stream(&mut plus,0.1,length);stream(&mut minus,0.1,length);}
        let p=moments(&plus,1.,1.,1.); let m=moments(&minus,1.,1.,1.);
        let (u,stress)=discrete(&base,[64;2],[64.;2],1.,1.7);
        for s in 0..2 {
            close(u[s],(0.7_f64*1.7).cos(),1e-14);
            close(stress[s]/(64.*MASSES[s]),-0.7*(0.7_f64*1.7).sin(),1e-14);
            close((p.u[s]-m.u[s])/0.4,u[s],1e-14);
            close((p.stress[s]-m.stress[s])/0.4,stress[s],1e-38);
        }
    }
    #[test]
    fn gaussian_quadrature_reference_and_negative_stress() {
        let kt=MASSES; let n=[1.;2]; let t=0.8;
        let (u,stress)=gaussian(n,kt,1.,t);
        let mut integral=[0.;2]; let dv=0.002;
        for i in 0..10000 {
            let v=-10.+(i as f64+0.5)*dv;
            let w=dv*(-v*v/2.).exp()/(std::f64::consts::TAU).sqrt();
            integral[0]+=w*(v*t).cos(); integral[1]-=w*v*(v*t).sin();
        }
        close(integral[0],u[0],1e-13);
        close(integral[1],stress[0]/MASSES[0],1e-13);
        assert!(stress.iter().all(|v|*v<0.));
    }
    #[test]
    fn continuum_symmetric_equal_mode_and_stiff_stability() {
        for drag in [0.,2.,1e12] {
            let u=continuum([3.;2],[drag;2],0.7,[1.;2]);
            for v in u {close(v,(-2.1_f64).exp(),1e-13);}
        }
        let u=continuum([1.,4.],[1e12,2e12],1.,[1.;2]);
        assert!(u.iter().all(|x|x.is_finite() && *x>=0. && *x<=1.));
        close(continuum([0.;2],[0.;2],10.,[2.,3.])[0],2.,1e-15);
    }
    #[test]
    fn continuum_drag_conserves_momentum() {
        for t in [0.,1e-14,0.1,10.] {
            let u=continuum([0.;2],[6.,3.],t,[2.,-1.]);
            close(u[0]+2.*u[1],0.,2e-15);
            close(u[0]-u[1],3.*(-9.*t).exp(),2e-15);
        }
    }
    #[test]
    fn invariant_gates_reject_energy_momentum_counts_and_nonfinite() {
        let initial = Moments {energy: 1., mass: 1., count: [32,32], u: [0.;2], stress: [0.;2], momentum: [0.;3]};
        for d in 0..3 {
            let mut bad = initial; bad.momentum[d] = f64::NAN;
            assert!(!gates(bad, initial).2);
            assert!(!gates(initial, bad).2);
        }
        let ps=vec![Particle{x:0.2,v:[1.,2.,3.],species:0},Particle{x:1.,v:[-2.,1.,0.],species:1}];
        let m=moments(&ps,1.,1.,1.);
        assert!(gates(m,m).2);
        let mut bad=m; bad.energy*=1.+1e-8; assert!(!gates(bad,m).2);
        bad=m; bad.momentum[0]+=1e-20; assert!(!gates(bad,m).2);
        bad=m; bad.count[0]+=1; assert!(!gates(bad,m).2);
        bad=m; bad.energy=f64::NAN; assert!(!gates(bad,m).2);
    }
    #[test]
    fn input_bounds_quantization_and_no_overwrite() {
        assert!(positive("NaN").is_err()); assert!(positive("0").is_err());
        assert!(schedule(0.3,1.).is_err()); assert!(schedule(1.,1e7).is_err());
        assert_eq!(schedule(0.1,1.).unwrap(),10);
        assert!(counts([99.,1.],64).is_err());
        assert!(counts([0.9803,0.0197],2000).is_err());
        let (c,n,e)=counts([98.,2.],10000).unwrap();
        assert_eq!(c,[9800,200]); assert_eq!(n,[98.,2.]); assert!(e.iter().all(|v|*v<1e-14));
        let dir=std::env::temp_dir().join(format!("hd-shear-test-{}",std::process::id()));
        create_output(&dir).unwrap();
        assert!(create_output(&dir).is_err()); fs::remove_dir(dir).unwrap();
        let a:Vec<String>="profile 2 2 0 0.02 900 10000 64 1e-9 1e-7 2 free out".split_whitespace().map(String::from).collect();
        assert!(Args::parse(&a).is_ok());
        for (i,value) in [(1,"0"),(3,"4"),(6,"999999999"),(7,"0"),(10,"17"),(11,"other")] {
            let mut bad=a.clone();bad[i]=value.into(); assert!(Args::parse(&bad).is_err());
        }
    }
}
