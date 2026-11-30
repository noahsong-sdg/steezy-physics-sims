//! Cold-target leading-order elastic cooling within supplied energies only.
#[allow(dead_code)]
#[path="electron_tensor.rs"]pub(crate) mod tensor;
const MASS:f64=9.1093837139e-31;
const E:f64=1.602176634e-19;
const TARGET:f64=7.*1.66053906892e-27;
pub(crate) fn cooling(table:&tensor::Table,t:f64,log:bool,n:usize)->Result<f64,String>{
 if !t.is_finite()||t<=0.||n<2||n%2!=0{return Err("Invalid cooling temperature or integration count.".into());}
 let mut sum=0.;
 for pair in table.0.windows(2){let a=pair[0].0;let b=pair[1].0;let h=(b-a)/n as f64;
  for i in 0..=n{let x=if i==n{b}else{a+i as f64*h};
   let f=2.*x.sqrt()*(-x/t).exp()/(std::f64::consts::PI.sqrt()*t.powf(1.5));
   let weight=if i==0||i==n{1.}else if i%2==0{2.}else{4.};
   sum+=weight*h/3.*x*table.at(x,log)?*(2.*E*x/MASS).sqrt()*f;
  }
 }
 let result=2.*MASS/TARGET*sum;
 if !result.is_finite()||result<=0.{return Err("Cooling coefficient is outside the representable domain.".into());}Ok(result)
}
fn main()->Result<(),String>{
 let args:Vec<_>=std::env::args().collect();if args.len()!=2{return Err("Supply one momentum-transfer CSV path.".into());}
 let table=tensor::Table::parse(&std::fs::read_to_string(&args[1]).map_err(|e|e.to_string())?)?;
 println!("temperature_ev,log_interpolation,intervals,cooling_ev_m3_s");
 for t in [0.5,1.,2.,5.,10.,20.]{for log in [false,true]{for n in [128,256,512]{
  println!("{t},{},{n},{:.17e}",usize::from(log),cooling(&table,t,log,n)?);
 }}}Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn coefficient_scales_with_cross_section(){
  let a=tensor::Table::parse("energy_ev,cross_section_m2\n0.05,1e-20\n15,1e-20").unwrap();
  let b=tensor::Table::parse("energy_ev,cross_section_m2\n0.05,2e-20\n15,2e-20").unwrap();
  assert_eq!(cooling(&b,1.,false,512).unwrap(),2.*cooling(&a,1.,false,512).unwrap());
 }
 #[test]fn invalid_temperature_or_count_fails(){
  let a=tensor::Table::parse("energy_ev,cross_section_m2\n1,1e-20\n2,1e-20").unwrap();
  for t in [0.,-1.,f64::NAN,f64::INFINITY]{assert!(cooling(&a,t,false,128).is_err());}
  for n in [0,1,3]{assert!(cooling(&a,1.,false,n).is_err());}
 }
}
