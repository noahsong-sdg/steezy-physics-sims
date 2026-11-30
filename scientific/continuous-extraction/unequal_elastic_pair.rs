//! Unequal-mass elastic recoil campaign; no admitted angular cross section.
#[allow(dead_code)]
#[path="neutral_collision_law.rs"]mod law;
fn main()->Result<(),String>{
 if std::env::args().len()!=1{return Err("The declared pair campaign takes no arguments.".into());}
 let electron=9.1093837139e-31/1.66053906892e-27;
 let masses=[(1.,1.),(6.,7.),(7.,6.),(electron,7.),(7.,electron)];
 let pairs=[([0.;3],[0.;3]),([10.,-20.,30.],[10.,-20.,30.]),([100.,0.,0.],[-100.,0.,0.]),
  ([0.,100.,0.],[0.,-100.,0.]),([100.,-20.,30.],[-40.,50.,-60.]),([1e6,2e5,-3e5],[100.,-200.,300.])];
 println!("mass_id,case_id,alpha,u,w,m1_u,m2_u,v1x,v1y,v1z,v2x,v2y,v2z,out1x,out1y,out1z,out2x,out2y,out2z");
 for (mass_id,(m1,m2)) in masses.into_iter().enumerate(){for (case_id,(a,b)) in pairs.into_iter().enumerate(){
  for alpha in [1.,1.5,2.] {for u in [0.,0.5,1.] {for w in [0.,0.25,0.5,0.75]{
   let (x,y)=law::scatter_mass(a,b,m1,m2,alpha,u,w)?;
   print!("{mass_id},{case_id},{alpha},{u},{w},{m1:.17e},{m2:.17e}");
   for v in a.into_iter().chain(b).chain(x).chain(y){print!(",{v:.17e}");}println!();
  }}}
 }}
 Ok(())
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn stationary_target_backscatter_has_exact_recoil_fraction(){
  for (m1,m2) in [(6.,7.),(9.1093837139e-31,7.*1.66053906892e-27)]{
   let (a,b)=law::scatter_mass([1e6,0.,0.],[0.;3],m1,m2,1.,0.,0.).unwrap();
   let transfer=m2*(b[0]/1e6).powi(2)/m1;
   let ratio=m1/m2;let expected=4.*ratio/(1.+ratio).powi(2);
   assert!((transfer/expected-1.).abs()<1e-12);
   assert!((a[0]/1e6-(ratio-1.)/(ratio+1.)).abs()<1e-12);
  }
 }
 #[test]fn common_mass_scale_does_not_change_scattering(){
  let a=[100.,-20.,30.];let b=[-40.,50.,-60.];
  let baseline=law::scatter_mass(a,b,6.,7.,1.5,0.5,0.25).unwrap();
  for scale in [1e-27,1e200]{assert_eq!(baseline,law::scatter_mass(a,b,6.*scale,7.*scale,1.5,0.5,0.25).unwrap());}
 }
 #[test]fn equal_mass_generalization_matches_legacy_scattering(){
  let a=[100.,-20.,30.];let b=[-40.,50.,-60.];
  for alpha in [1.,1.5,2.]{for u in [0.,0.5,1.]{for w in [0.,0.25,0.5,0.75]{
   let (x,y)=law::scatter(a,b,alpha,u,w).unwrap();let (p,q)=law::scatter_mass(a,b,7.,7.,alpha,u,w).unwrap();
   for (left,right) in x.into_iter().chain(y).zip(p.into_iter().chain(q)){assert!((left-right).abs()<1e-11);}
  }}}
 }
 #[test]fn reject_nonphysical_or_unrepresentable_masses(){
  for m in [0.,-1.,f64::NAN,f64::INFINITY]{assert!(law::scatter_mass([0.;3],[0.;3],m,1.,1.,0.5,0.5).is_err());}
  assert!(law::scatter_mass([0.;3],[0.;3],f64::MAX,f64::MIN_POSITIVE,1.,0.5,0.5).is_err());
 }
}
