//! Closed fixed-density two-temperature reference, without inelastic channels.
#[allow(dead_code)]
#[path="thermal_exchange.rs"]mod thermal;
const GAS:f64=0.0430866663;
const DENSITY:f64=10./(1.380649e-23*500.);
fn evolve(te0:f64,tg0:f64,r:f64,duration:f64,steps:usize,rate:impl Fn(f64,f64)->Result<f64,String>)->Result<[f64;4],String>{
 if !te0.is_finite()||!tg0.is_finite()||te0<=tg0||tg0<=0.||!r.is_finite()||r<=0.||!duration.is_finite()||duration<0.||steps==0{
  return Err("Invalid closed relaxation state or time domain.".into());
 }
 let conserved=r*te0+tg0;let equilibrium=conserved/(1.+r);let dt=duration/steps as f64;
 let mut te=te0;let mut residual=0_f64;let mut crossing=0_f64;
 let gas=|electron:f64|conserved-r*electron;
 for _ in 0..steps{
  let mid=te-0.5*dt*rate(te,gas(te))?;
  if !mid.is_finite()||mid<equilibrium||gas(mid)<=0.{return Err("Midpoint leaves the monotone temperature domain.".into());}
  let next=te-dt*rate(mid,gas(mid))?;
  if !next.is_finite()||next<equilibrium||next>te||gas(next)<=0.{return Err("Step leaves the monotone temperature domain.".into());}
  for stage in [mid,next]{
   residual=residual.max(((r*stage+gas(stage))/conserved-1.).abs());
   crossing=crossing.max((equilibrium-stage).max(0.)/(te0-tg0));
  }
  te=next;
 }
 Ok([te,gas(te),residual,crossing])
}
fn main()->Result<(),String>{
 let args:Vec<_>=std::env::args().collect();if args.len()!=2{return Err("Supply one momentum-transfer CSV path.".into());}
 let table=thermal::cold::tensor::Table::parse(&std::fs::read_to_string(&args[1]).map_err(|e|e.to_string())?)?;
 let rate=|te,tg|thermal::exchange(&table,te,tg,true,128).map(|k|2./3.*DENSITY*k);
 println!("initial_electron_ev,density_ratio,scaled_duration,steps,duration_s,electron_ev,gas_ev,max_energy_residual,max_equilibrium_crossing");
 for te0 in [0.5,2.,10.]{for r in [0.01,0.1,1.]{let tau=(te0-GAS)/((1.+r)*rate(te0,GAS)?);
  for scaled in [0.1,1.,5.]{for steps in [128,256,512]{let state=evolve(te0,GAS,r,scaled*tau,steps,&rate)?;
   println!("{te0},{r},{scaled},{steps},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",scaled*tau,state[0],state[1],state[2],state[3]);
  }}
 }}Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn midpoint_matches_constant_rate_exponential(){
  let r=0.1;let eq=(r*2.+0.5)/(1.+r);let result=evolve(2.,0.5,r,1.,1024,|te,tg|Ok((te-tg)/(1.+r))).unwrap();
  assert!((result[0]-(eq+(2.-eq)*(-1_f64).exp())).abs()<1e-7);assert!(result[2]<1e-14);
 }
 #[test]fn oversized_steps_are_rejected_without_clamping(){assert!(evolve(2.,0.5,0.1,10.,1,|te,tg|Ok(te-tg)).is_err());}
 #[test]fn zero_duration_and_invalid_states(){assert_eq!(evolve(2.,0.5,0.1,0.,2,|_,_|Ok(1.)).unwrap()[0],2.);
  for (r,t,n) in [(0.,1.,1),(0.1,-1.,1),(0.1,1.,0)]{assert!(evolve(2.,0.5,r,t,n,|_,_|Ok(1.)).is_err());}
 }
}
