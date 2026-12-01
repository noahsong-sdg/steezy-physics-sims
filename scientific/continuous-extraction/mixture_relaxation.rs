//! Constant-frequency homogeneous mixture reference with finite-population moments.
#[allow(dead_code)]
#[path="neutral_closed_cell.rs"]mod cell;
#[allow(dead_code)]
#[path="neutral_collision_law.rs"]mod law;
fn initial(n:usize,mass:f64,temperature:f64,rng:&mut cell::Rng)->Vec<[f64;3]>{
 let mut v=Vec::with_capacity(n);
 for _ in 0..n/2 {let p=[rng.normal(),rng.normal(),rng.normal()];v.push(p);v.push(p.map(|x|-x));}
 let sum=v.iter().flatten().map(|x|x*x).sum::<f64>();let factor=(3.*n as f64*temperature/(mass*sum)).sqrt();
 for p in &mut v {for x in p {*x*=factor;}}v
}
fn moments(a:&[[f64;3]],b:&[[f64;3]],ma:f64,mb:f64)->[f64;5]{
 let energy=|v:&[[f64;3]],mass:f64|0.5*mass*v.iter().flatten().map(|x|x*x).sum::<f64>();
 let ea=energy(a,ma);let eb=energy(b,mb);let n=a.len() as f64;
 let pa: [f64;3]=std::array::from_fn(|j|ma*a.iter().map(|v|v[j]).sum::<f64>());
 let pb: [f64;3]=std::array::from_fn(|j|mb*b.iter().map(|v|v[j]).sum::<f64>());
 let total=pa.iter().zip(pb).map(|(x,y)|(x+y).powi(2)).sum::<f64>().sqrt();
 [2.*ea/(3.*n),2.*eb/(3.*n),pa.iter().map(|x|x*x).sum::<f64>()/(2.*n),ea+eb,total]
}
fn run(n:usize,ma:f64,mb:f64,alpha:f64,key:u32)->Result<Vec<(f64,usize,[f64;5])>,String>{
 if n<4||n%4!=0{return Err("Total particle count must be a positive multiple of four.".into());}
 law::cosine(alpha,0.5)?;
 let mut rng=cell::Rng::new(key);let size=n/2;
 let mut a=initial(size,ma,2.,&mut rng);let mut b=initial(size,mb,0.5,&mut rng);
 let rate=n as f64/2.;let mut next=-rng.uniform().ln()/rate;let mut events=0;let mut rows=Vec::new();
 let baseline=moments(&a,&b,ma,mb)[3];let pscale=(n as f64*(ma+mb)*1.25).sqrt();
 for time in [0.,1.,5.] {
  while next<=time {
   let i=(rng.uniform()*size as f64)as usize;let j=(rng.uniform()*size as f64)as usize;
   (a[i],b[j])=law::scatter_mass(a[i],b[j],ma,mb,alpha,rng.uniform(),rng.uniform())?;
   events+=1;next+=-rng.uniform().ln()/rate;
  }
  let mut m=moments(&a,&b,ma,mb);m[3]=(m[3]/baseline-1.).abs();m[4]/=pscale;
  rows.push((time,events,m));
 }
 Ok(rows)
}
fn main()->Result<(),String>{
 if std::env::args().len()!=1{return Err("The declared mixture campaign takes no arguments.".into());}
 println!("mass_id,particles,alpha,key,time,collisions,temperature_a,temperature_b,species_momentum_square_per_particle,energy_error,momentum_error");
 for (id,(ma,mb)) in [(1.,1.),(6.,7.)].into_iter().enumerate(){for n in [512,8192]{for alpha in [1.,2.]{for key in 1..=16{
  for (time,events,m) in run(n,ma,mb,alpha,key)?{
   println!("{id},{n},{alpha},{key},{time},{events},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",m[0],m[1],m[2],m[3],m[4]);
  }
 }}}}Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn paired_initialization_sets_exact_temperature_and_zero_momentum(){
  let mut rng=cell::Rng::new(1);let a=initial(64,6.,2.,&mut rng);let b=initial(64,7.,0.5,&mut rng);
  let m=moments(&a,&b,6.,7.);assert!((m[0]-2.).abs()<1e-12);assert!((m[1]-0.5).abs()<1e-12);assert_eq!(m[2],0.);assert_eq!(m[4],0.);
 }
 #[test]fn fixed_key_repeats_the_full_event_history(){assert_eq!(run(64,6.,7.,1.,3).unwrap(),run(64,6.,7.,1.,3).unwrap());}
 #[test]fn invalid_particle_count_or_angle_is_rejected(){assert!(run(6,6.,7.,1.,1).is_err());assert!(run(64,6.,7.,0.,1).is_err());}
}
