//! Conditional extraction from finite radial regions with species ledgers.
#[allow(dead_code)]
#[path="reference.rs"] mod reference;
fn run(tau:f64,width:f64,n:usize,omega:f64)->Result<[f64;6],String>{
 let v=run_wall(tau,width,n,omega,0.)?;
 Ok([v[0],v[1],v[2],v[3],v[4],v[5]])
}
pub(crate) fn wall_coefficient(beta:f64,kappa:f64,n:usize)->f64{
 let h=1./(2.*n as f64);let dx=h/32.;let mut integral=0.;
 if kappa==0. {return 0.;}
 if beta*h>600. {
  // Cancel the common exponential before either part overflows.
  for i in 0..=32 {
   let x=1.-h+i as f64*dx;
   let weight=if i==0||i==32{1.}else if i%2==0{2.}else{4.};
   integral+=weight*dx/3.*(beta*(1.-x-h)).exp()/x;
  }
  return n as f64*kappa/((-beta*h).exp()+kappa/(4.*0.02/0.12_f64.powi(2))*integral);
 }
 for i in 0..=32 {
  let x=1.-h+i as f64*dx;
  let weight=if i==0||i==32{1.}else if i%2==0{2.}else{4.};
  integral+=weight*dx/3.*(beta*(1.-x)).exp()/x;
 }
 n as f64*kappa*(beta*h).exp()/(1.+kappa/(4.*0.02/0.12_f64.powi(2))*integral)
}
pub(crate) fn run_wall(tau:f64,width:f64,n:usize,omega:f64,wall_tau:f64)->Result<[f64;8],String>{
 if !wall_tau.is_finite()||wall_tau<0. {return Err("Wall capture strength must be finite and nonnegative.".into());}
 let dt=60.*tau/8192.;let k=1./(2.*width*tau);
 let count=(width*n as f64) as usize;
 let sinks:Vec<f64>=(0..n).map(|i|if i<count||i>=n-count{k}else{0.}).collect();
 let mut wall_rate=[0.;2];let mut rate=[0.;2];let mut inventory_sum=0.;let mut ledger_error:f64=0.;let mut steady_error:f64=0.;
 for (j,fraction) in [0.0759,0.9241].iter().enumerate(){
  let beta=(6.+j as f64)*1.66053906892e-27*omega*omega*0.12_f64.powi(2)/(2.*1.380649e-23*500.);
  let wall=wall_coefficient(beta,wall_tau/tau,n);
  let mut inventory=vec![fraction/n as f64;n];let mut product=0.;let mut tails=0.;let mut captured=0.;
  for _ in 0..8192 {
   inventory=reference::radial_sink_step(&inventory,beta,4.*0.02/0.12_f64.powi(2),dt,fraction/tau,&sinks,0.,wall)?;
   product+=dt*k*inventory[..count].iter().sum::<f64>();
   tails+=dt*k*inventory[n-count..].iter().sum::<f64>();
   captured+=dt*wall*inventory[n-1];
  }
  let total=inventory.iter().sum::<f64>();inventory_sum+=total;
  rate[j]=k*inventory[..count].iter().sum::<f64>();
  let out=inventory.iter().zip(&sinks).map(|(v,k)|v*k).sum::<f64>();
  wall_rate[j]=wall*inventory[n-1];
  steady_error=steady_error.max(((out+wall_rate[j])*tau/fraction-1.).abs());
  ledger_error=ledger_error.max(((total+product+tails+captured)/(61.*fraction)-1.).abs());
 }
 let product=rate.iter().sum::<f64>();
 Ok([rate[0]/product,rate[0]*tau/0.0759,product,inventory_sum,ledger_error,steady_error,wall_rate.iter().sum::<f64>()*tau,wall_rate[0]*tau/0.0759])
}
fn main()->Result<(),String>{
 if std::env::args().len()!=1{return Err("The declared outlet-region campaign takes no arguments.".into());}
 println!("tau_s,width,cells,purity,recovery,product_rate,inventory,balance,steady_error");
 for tau in [0.05,0.5,5.] {for w in [0.125,0.25,0.5] {for n in [32,64,128,256] {
  let v=run(tau,w,n,8500.)?;
  println!("{tau},{w},{n},{:0.17e},{:0.17e},{:0.17e},{:0.17e},{:0.17e},{:0.17e}",v[0],v[1],v[2],v[3],v[4],v[5]);
 }}}
 Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn strong_wall_drift_does_not_overflow(){
  assert!(wall_coefficient(1e6,2.,32).is_finite());
  assert!(wall_coefficient(1e6,2.,32)>0.);
  assert_eq!(wall_coefficient(1e6,0.,32),0.);
  let low=wall_coefficient(600.*64.,2.,32);
  let high=wall_coefficient((600.+1e-10)*64.,2.,32);
  assert!((high/low-1.).abs()<1e-10);
 }
 #[test]fn uniform_sink_preserves_existing_step_exactly(){
  let gas=vec![0.1;16];
  assert_eq!(reference::radial_step(&gas,2.,4.,0.01,2.,3.).unwrap(),
   reference::radial_sink_step(&gas,2.,4.,0.01,2.,&[3.;16],0.,0.).unwrap());
 }
 #[test]fn local_removal_conserves_feed_gas_and_outlets(){
  let old=[0.1,0.2,0.3,0.4];let sinks=[2.,0.,0.,4.];let dt=0.01;
  let next=reference::radial_sink_step(&old,2.,4.,dt,3.,&sinks,0.,0.).unwrap();
  let removed=dt*next.iter().zip(sinks).map(|(n,k)|n*k).sum::<f64>();
  assert!((next.iter().sum::<f64>()+removed-1.-dt*3.).abs()<1e-13);
 }
 #[test]fn zero_rotation_cannot_separate_species(){
  let v=run(0.5,0.125,32,0.).unwrap();assert!((v[0]-0.0759).abs()<1e-12);
 }
 #[test]fn reject_invalid_removal_profiles(){
  for sinks in [vec![0.;3],vec![f64::NAN;4],vec![-1.;4]]{
   assert!(reference::radial_sink_step(&[0.1;4],2.,4.,0.01,0.,&sinks,0.,0.).is_err());
  }
  assert!(reference::radial_sink_step(&[],2.,4.,0.01,0.,&[],0.,0.).is_err());
 }
}
