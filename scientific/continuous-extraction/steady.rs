//! Steady limit of the existing prescribed neutral extraction reference.
#[allow(dead_code)]
#[path="reference.rs"] mod reference;
fn main()->Result<(),String>{
 if std::env::args().len()!=1{return Err("The declared steady campaign takes no arguments.".into());}
 println!("tau_s,cells,purity,recovery,product_rate,balance");
 for tau in [0.05,0.5,5.] {for n in [32,64,128,256] {
  let mut rates=[0.;2];let mut balance:f64=0.;
  for (j,fraction) in [0.0759,0.9241].iter().enumerate(){
   let beta=(6.+j as f64)*1.66053906892e-27*8500_f64.powi(2)*0.12_f64.powi(2)/(2.*1.380649e-23*500.);
   let mut inventory=vec![fraction/n as f64;n];
   for _ in 0..4096 {inventory=reference::radial_step(&inventory,beta,4.*0.02/0.12_f64.powi(2),30.*tau/4096.,fraction/tau,1./tau)?;}
   balance=balance.max((inventory.iter().sum::<f64>()/fraction-1.).abs());
   rates[j]=inventory[..n/2].iter().sum::<f64>()/tau;
  }
  let rate=rates.iter().sum::<f64>();
  println!("{tau},{n},{:.17e},{:.17e},{rate:.17e},{balance:.17e}",rates[0]/rate,rates[0]*tau/0.0759);
 }}
 Ok(())
}
