//! Bulk lithium evaporation calculation; no measured-rate or separator admission.
#[allow(dead_code)]
#[path="applicability.rs"]
mod applicability;
use std::f64::consts::PI;
const MOLAR_MASS:f64=0.006941;
const GAS_CONSTANT:f64=8.31446261815324;
fn mass_flux(temperature:f64,factor:f64)->Result<f64,String> {
    if !factor.is_finite()||factor<0.0 {return Err("The model factor must be finite and nonnegative.".into());}
    let pressure=applicability::vapor_pressure(temperature).ok_or("Temperature is outside the admitted pressure fit.")?;
    let flux=factor*pressure*(MOLAR_MASS/(2.0*PI*GAS_CONSTANT*temperature)).sqrt();
    if flux.is_finite() {Ok(flux)}else{Err("Mass flux is not finite.".into())}
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This source comparison takes no arguments.".into());}
    println!("temperature_k,factor,saturation_pa,mass_flux_kg_m2_s,areal_g_cm2_day,published_g_cm2_day,relative_difference,implied_published_pressure_pa");
    for (temperature,published) in [(523.0,0.0373e-3),(574.0,0.806e-3)] {
        let flux=mass_flux(temperature,1.66)?;
        let rate=flux*8640.0;
        let pressure=applicability::vapor_pressure(temperature).unwrap();
        println!("{temperature},1.66,{pressure:.15e},{flux:.15e},{rate:.15e},{published:.15e},{:.15e},{:.15e}",
            (rate-published)/published,pressure*published/rate);
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn pressure_to_mass_flux_preserves_units() {
        let temperature=9.52+7918.984/4.98831;
        let expected=(MOLAR_MASS/(2.0*PI*GAS_CONSTANT*temperature)).sqrt()*1e5;
        assert!((mass_flux(temperature,1.0).unwrap()/expected-1.0).abs()<1e-12);
    }
    #[test] fn factor_is_linear_and_is_not_a_probability() {
        let base=mass_flux(574.0,1.0).unwrap();
        assert_eq!(mass_flux(574.0,0.0).unwrap(),0.0);
        assert!((mass_flux(574.0,1.66).unwrap()/base-1.66).abs()<1e-14);
        assert!((mass_flux(574.0,2.0).unwrap()/base-2.0).abs()<1e-14);
    }
    #[test] fn finite_domain_and_fit_boundaries_are_enforced() {
        for temperature in [298.14,1599.99] {assert!(mass_flux(temperature,1.66).is_ok());}
        for temperature in [0.0,298.139,1600.0,f64::NAN,f64::INFINITY] {assert!(mass_flux(temperature,1.66).is_err());}
        for factor in [-1.0,f64::NAN,f64::INFINITY] {assert!(mass_flux(500.0,factor).is_err());}
    }
    #[test] fn hotter_surface_increases_flux_in_this_fit() {
        assert!(mass_flux(574.0,1.66).unwrap()>mass_flux(523.0,1.66).unwrap());
    }
}
