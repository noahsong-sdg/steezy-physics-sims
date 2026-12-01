//! Atomic phase equilibrium from the shared caloric reference; no app admission.
#[allow(dead_code)]
#[path="lithium_caloric.rs"]
mod caloric;
use caloric::R;
pub(crate) struct Equilibrium {pub(crate) log_fugacity:f64,latent:f64}
pub(crate) fn equilibrium(temperature:f64)->Result<Equilibrium,String> {
    let l=caloric::liquid(temperature)?;
    let h=caloric::gas_internal(temperature)?+R*temperature;
    let entropy=caloric::gas_entropy(temperature)?-l.entropy;
    let latent=h-l.enthalpy;
    Ok(Equilibrium {log_fugacity:100000.0_f64.ln()-latent/(R*temperature)+entropy/R,latent})
}
fn log_slope(t:f64)->Result<f64,String> {
    let h=0.01;
    if t==700.0 {
        Ok((-25.0*equilibrium(t)?.log_fugacity+48.0*equilibrium(t+h)?.log_fugacity
            -36.0*equilibrium(t+2.0*h)?.log_fugacity+16.0*equilibrium(t+3.0*h)?.log_fugacity
            -3.0*equilibrium(t+4.0*h)?.log_fugacity)/(12.0*h))
    }else{
        Ok((equilibrium(t+h)?.log_fugacity-equilibrium(t-h)?.log_fugacity)/(2.0*h))
    }
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("temperature_k,liquid_entropy_j_mol_k,gas_entropy_j_mol_k,log_fugacity_pa,latent_j_mol,derivative_error");
    for t in [500.0,574.0,600.0,700.0,800.0,1000.0,1500.0] {
        let e=equilibrium(t)?;
        let slope=log_slope(t)?;
        let error=(R*t*t*slope/e.latent-1.0).abs();
        println!("{t},{:.15e},{:.15e},{:.15e},{:.15e},{error:.15e}",caloric::liquid(t)?.entropy,caloric::gas_entropy(t)?,e.log_fugacity,e.latent);
    }
    let below=equilibrium(700.0-1e-8)?;let above=equilibrium(700.0)?;
    eprintln!("700 K log-fugacity high-minus-near-low: {:.15e}; latent high-minus-near-low: {:.15e} J/mol",above.log_fugacity-below.log_fugacity,above.latent-below.latent);
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn entropy_increases_and_pressure_grows_in_each_interval() {
        for (a,b) in [(500.0,600.0),(800.0,1000.0),(1000.0,1500.0)] {
            assert!(equilibrium(b).unwrap().log_fugacity>equilibrium(a).unwrap().log_fugacity);
            assert!(caloric::liquid(b).unwrap().entropy>caloric::liquid(a).unwrap().entropy);
        }
    }
    #[test] fn derivative_recovers_latent_heat_without_pressure_fitting() {
        for t in [500.0,574.0,600.0,700.0,800.0,1000.0,1500.0] {
            let recovered=R*t*t*log_slope(t).unwrap();
            assert!((recovered/equilibrium(t).unwrap().latent-1.0).abs()<1e-8);
        }
    }
    #[test] fn gibbs_equality_uses_one_bar_and_common_reference() {
        for t in [500.0,1000.0,1500.0] {
            let l=caloric::liquid(t).unwrap();let e=equilibrium(t).unwrap();
            let mu_g=caloric::gas_internal(t).unwrap()+R*t-t*caloric::gas_entropy(t).unwrap()+R*t*(e.log_fugacity-100000.0_f64.ln());
            let mu_l=l.enthalpy-t*l.entropy;
            assert!((mu_g-mu_l).abs()<1e-9);
        }
    }
    #[test] fn domain_is_the_caloric_intersection() {
        for t in [453.69,700.0,1600.0] {assert!(equilibrium(t).unwrap().log_fugacity.is_finite());}
        for t in [453.68,1600.01,f64::NAN,f64::INFINITY] {assert!(equilibrium(t).is_err());}
    }
}
