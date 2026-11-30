//! Conditional wall capture competing with finite-region extraction.
#[allow(dead_code)]
#[path="outlet_regions.rs"]mod outlets;
fn main()->Result<(),String>{
 if std::env::args().len()!=1{return Err("The declared wall campaign takes no arguments.".into());}
 println!("tau_s,width,wall_tau,cells,purity,recovery,product_rate,inventory,balance,steady_error,wall_fraction,wall_light_fraction");
 for tau in [0.05,0.5,5.] {for width in [0.125,0.25,0.5] {for wall in [0.,1.,10.] {for n in [32,64,128,256] {
  let v=outlets::run_wall(tau,width,n,8500.,wall)?;
  println!("{tau},{width},{wall},{n},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7]);
 }}}}
 Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn zero_drift_half_cell_matches_logarithmic_resistance(){
  for n in [32,128,256]{for kappa in [0.,1.,200.]{
   let expected=n as f64*kappa/(1.+kappa/(4.*0.02/0.12_f64.powi(2))*(-(1.-1./(2.*n as f64)).ln()));
   assert!((outlets::wall_coefficient(0.,kappa,n)-expected).abs()<1e-10);
  }}
 }
 #[test]fn empty_capture_has_exact_zero_wall_fraction(){
  let v=outlets::run_wall(0.5,0.125,32,8500.,0.).unwrap();assert_eq!(&v[6..],&[0.,0.]);
 }
 #[test]fn equal_capture_preserves_zero_rotation_composition(){
  let v=outlets::run_wall(0.5,0.125,32,0.,1.).unwrap();
  assert!((v[0]-0.0759).abs()<1e-12);assert!(v[6]>0.&&v[6]<1.);
 }
}
