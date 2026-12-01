//! Continuous-time homogeneous neutral collisions with a fixed energy majorant.
#[path="neutral_collision_law.rs"]
#[allow(dead_code)]
mod law;
#[path="../rust-particles/src/random.rs"]
pub(crate) mod random;
use std::f64::consts::TAU;
pub(crate) struct Rng {state:[f64;7], block:[f64;4], index:usize}
impl Rng {
    pub(crate) fn new(key:u32)->Self {Self {state:[key as f64,0.0,0.0,0.0,0.0,0.0,0.0],block:[0.0;4],index:4}}
    pub(crate) fn uniform(&mut self)->f64 {
        if self.index==4 {
            // Both fixed buffers are valid, aligned, and disjoint.
            assert_eq!(unsafe {random::mass_random_fill(self.state.as_mut_ptr(),7,self.block.as_mut_ptr(),4)},4);
            self.index=0;
        }
        let u=self.block[self.index]+0.5/4294967296.0;self.index+=1;u
    }
    pub(crate) fn normal(&mut self)->f64 {(-2.0*self.uniform().ln()).sqrt()*(TAU*self.uniform()).cos()}
}
fn scaled_rate(g:f64,alpha:f64)->Result<f64,String> {
    if g==0.0 {return Ok(0.0);}
    Ok(law::rate(g,alpha)?/law::rate(1.0,1.0)?)
}
fn moments(v:&[[f64;3]])->[f64;7] {
    let mut m=[0.0;7];
    for p in v {
        for j in 0..3 {m[j]+=p[j];m[j+3]+=p[j]*p[j];}
        m[6]+=p.iter().map(|x|x*x).sum::<f64>().powi(2);
    }
    m.map(|x|x/v.len() as f64)
}
/// Apply local homogeneous collisions with a declared pair intensity multiplier.
pub(crate) fn collide(v:&mut [[f64;3]],alpha:f64,rng:&mut Rng,duration:f64,pair_factor:f64)
    ->Result<(usize,usize),String> {
    law::cosine(alpha,0.5)?;
    if !duration.is_finite() || duration<0.0 || !pair_factor.is_finite() || pair_factor<0.0
        || !v.iter().flatten().all(|x|x.is_finite()) {
        return Err("Collision inputs must be finite, with nonnegative duration and pair factor.".into());
    }
    let n=v.len();
    if n<2 || pair_factor==0.0 {return Ok((0,0));}
    let energy=n as f64*moments(v)[3..6].iter().sum::<f64>();
    let max_speed=(2.0*energy).sqrt();
    let majorant=scaled_rate(max_speed,alpha)?*(1.0+1e-10);
    let intensity=(n-1) as f64*majorant/2.0*(n as f64*pair_factor);
    if intensity==0.0 {return Ok((0,0));}
    let (mut time,mut attempts,mut accepted)=(0.0,0,0);
    loop {
        time+=-rng.uniform().ln()/intensity;
        if time>duration {break;}
        attempts+=1;
        let i=(rng.uniform()*n as f64) as usize;
        let mut j=(rng.uniform()*(n-1) as f64) as usize;
        if j>=i {j+=1;}
        let g=(v[i][0]-v[j][0]).hypot(v[i][1]-v[j][1]).hypot(v[i][2]-v[j][2]);
        let rate=scaled_rate(g,alpha)?;
        if rate>majorant {return Err("The collision majorant was violated.".into());}
        if rng.uniform()<rate/majorant {
            let (a,b)=law::scatter(v[i],v[j],alpha,rng.uniform(),rng.uniform())?;
            v[i]=a;v[j]=b;accepted+=1;
        }
    }
    Ok((attempts,accepted))
}

struct Run {initial:[f64;7], final_moments:[f64;7], attempts:usize, accepted:usize, energy_error:f64, momentum_error:f64}
fn run(n:usize,alpha:f64,key:u32,duration:f64)->Result<Run,String> {
    law::cosine(alpha,0.5)?;
    if n<2 || !duration.is_finite() || duration<0.0 {return Err("Count must exceed one; duration must be finite and nonnegative.".into());}
    let mut rng=Rng::new(key);
    let mut v:Vec<[f64;3]>=(0..n).map(|_|[rng.normal(),rng.normal(),rng.normal()]).collect();
    let initial=moments(&v);
    let (attempts,accepted)=collide(&mut v,alpha,&mut rng,duration,1.0/n as f64)?;
    let final_moments=moments(&v);
    let energy_error=(final_moments[3..6].iter().sum::<f64>()-initial[3..6].iter().sum::<f64>()).abs()/initial[3..6].iter().sum::<f64>();
    let momentum_error=(0..3).map(|j|(final_moments[j]-initial[j]).abs()).fold(0.0,f64::max);
    Ok(Run {initial,final_moments,attempts,accepted,energy_error,momentum_error})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This campaign takes no arguments.".into());}
    println!("particles,alpha,key,time,attempts,accepted,energy_error,momentum_error,mean_x,mean_y,mean_z,second_x,second_y,second_z,speed_fourth");
    for n in [128,512] {for alpha in [1.0,1.5,2.0] {for key in 1..=16 {
        let r=run(n,alpha,key,5.0)?;
        for (t,m,attempts,accepted,ee,pe) in [(0.0,r.initial,0,0,0.0,0.0),(5.0,r.final_moments,r.attempts,r.accepted,r.energy_error,r.momentum_error)] {
            print!("{n},{alpha},{key},{t},{attempts},{accepted},{ee:.15e},{pe:.15e}");
            for value in m {print!(",{value:.15e}");}println!();
        }
    }}}
    Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn invalid_inputs_fail() {
        assert!(run(1,1.0,1,1.0).is_err());assert!(run(2,0.0,1,1.0).is_err());
        for t in [-1.0,f64::NAN,f64::INFINITY] {assert!(run(2,1.0,1,t).is_err());}
    }
    #[test] fn zero_time_preserves_initial_distribution() {
        let r=run(128,1.0,1,0.0).unwrap();assert_eq!(r.initial,r.final_moments);assert_eq!(r.attempts,0);
    }
    #[test] fn same_key_reproduces_collisions() {
        let a=run(128,2.0,7,5.0).unwrap();let b=run(128,2.0,7,5.0).unwrap();
        assert_eq!(a.final_moments,b.final_moments);assert_eq!(a.attempts,b.attempts);assert_eq!(a.accepted,b.accepted);
        assert!(a.accepted>0 && a.accepted<=a.attempts);assert!(a.energy_error<1e-11 && a.momentum_error<1e-11);
    }
}

#[cfg(test)] mod local_cell_tests {
    use super::*;
    #[test] fn empty_single_cold_and_zero_weight_cells_do_not_collide() {
        for mut v in [vec![],vec![[1.0;3]],vec![[0.0;3];2]] {
            let original=v.clone();let mut rng=Rng::new(1);
            assert_eq!(collide(&mut v,1.0,&mut rng,1.0,1.0).unwrap(),(0,0));assert_eq!(v,original);
        }
        let mut v=vec![[1.0,0.0,0.0],[-1.0,0.0,0.0]];let original=v.clone();let mut rng=Rng::new(1);
        assert_eq!(collide(&mut v,1.0,&mut rng,1.0,0.0).unwrap(),(0,0));assert_eq!(v,original);
    }
    #[test] fn invalid_local_rates_fail_before_empty_cell_return() {
        let mut rng=Rng::new(1);
        for factor in [-1.0,f64::NAN,f64::INFINITY] {assert!(collide(&mut [],1.0,&mut rng,1.0,factor).is_err());}
        assert!(collide(&mut [[f64::NAN;3]],1.0,&mut rng,1.0,1.0).is_err());
    }
}
