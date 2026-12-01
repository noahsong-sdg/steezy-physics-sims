//! Maxwellian elastic exchange; finite supplied window and no relative drift.
#[allow(dead_code)]
#[path="elastic_cooling.rs"]pub(crate) mod cold;
const RATIO:f64=9.1093837139e-31/(7.*1.66053906892e-27);
pub(crate) fn exchange(table:&cold::tensor::Table,te:f64,tg:f64,log:bool,n:usize)->Result<f64,String>{
 if !te.is_finite()||te<=0.||!tg.is_finite()||tg<0.{return Err("Require positive electron temperature and nonnegative finite gas temperature.".into());}
 let relative=te+RATIO*tg;
 let loss=cold::cooling(table,relative,log,n)?;
 let result=loss*((te-tg)/relative)/(1.+RATIO).powi(2);
 if !result.is_finite(){return Err("Nonfinite elastic exchange.".into());}Ok(result)
}
fn main()->Result<(),String>{
 let args:Vec<_>=std::env::args().collect();if args.len()!=2{return Err("Supply one momentum-transfer CSV path.".into());}
 let table=cold::tensor::Table::parse(&std::fs::read_to_string(&args[1]).map_err(|e|e.to_string())?)?;
 println!("electron_temperature_ev,gas_temperature_ev,log_interpolation,intervals,exchange_ev_m3_s");
 for te in [0.5,1.,2.,5.,10.,20.]{for tg in [0.,0.0430866663,0.5,2.,20.]{for log in [false,true]{for n in [128,256,512]{
  println!("{te},{tg},{},{n},{:.17e}",usize::from(log),exchange(&table,te,tg,log,n)?);
 }}}}Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 fn table()->cold::tensor::Table{cold::tensor::Table::parse("energy_ev,cross_section_m2\n0.05,1e-20\n15,1e-20").unwrap()}
 #[test]fn equilibrium_sign_and_cold_limit(){let t=table();
  assert_eq!(exchange(&t,1.,1.,true,128).unwrap(),0.);
  assert!(exchange(&t,1.,2.,true,128).unwrap()<0.);
  assert!(exchange(&t,2.,1.,true,128).unwrap()>0.);
  let actual=exchange(&t,1.,0.,true,128).unwrap();
  assert!((actual/cold::cooling(&t,1.,true,128).unwrap()*(1.+RATIO).powi(2)-1.).abs()<1e-14);
 }
 #[test]fn invalid_inputs_fail_even_at_equal_temperature(){let t=table();
  for (te,tg) in [(0.,0.),(1.,-1.),(1.,f64::NAN),(f64::INFINITY,1.)]{assert!(exchange(&t,te,tg,true,128).is_err());}
  assert!(exchange(&t,1.,1.,true,3).is_err());
 }
}
