//! NIST liquid caloric functions and a separately declared ideal atomic gas approximation.
pub(crate) const R:f64=8.31446261815324;
const LIQUID_REFERENCE:f64=2380.002;
const GAS_REFERENCE:f64=159300.0;
const REFERENCE_K:f64=298.15;
const LOW:[f64;7]=[32.46972,-2.635975,-6.327128,4.230359,0.005686,-7.117319,74.29361];
const HIGH:[f64;7]=[26.00896,5.632375,-4.013227,0.873686,0.344150,-4.199690,66.36284];
pub(crate) struct Liquid {pub(crate) cp:f64,pub(crate) enthalpy:f64,pub(crate) entropy:f64}
fn polynomial(temperature:f64,c:[f64;7])->Liquid {
    let t=temperature/1000.0;
    let [a,b,c,d,e,f,g]=c;
    Liquid {cp:a+b*t+c*t*t+d*t*t*t+e/(t*t),
        enthalpy:1000.0*(a*t+b*t*t/2.0+c*t*t*t/3.0+d*t*t*t*t/4.0-e/t+f),
        entropy:a*t.ln()+b*t+c*t*t/2.0+d*t*t*t/3.0-e/(2.0*t*t)+g}
}
pub(crate) fn liquid(temperature:f64)->Result<Liquid,String> {
    if !temperature.is_finite()||!(453.69..=1620.12).contains(&temperature) {
        return Err("Temperature is outside the admitted liquid caloric intervals.".into());
    }
    Ok(polynomial(temperature,if temperature<700.0 {LOW}else{HIGH}))
}
pub(crate) fn gas_internal(temperature:f64)->Result<f64,String> {
    if !temperature.is_finite()||!(298.15..=1600.0).contains(&temperature) {
        return Err("Temperature is outside the declared ideal atomic gas range.".into());
    }
    Ok(GAS_REFERENCE+2.5*R*(temperature-REFERENCE_K)-R*temperature)
}
pub(crate) fn gas_entropy(temperature:f64)->Result<f64,String> {
    gas_internal(temperature)?;
    Ok(138.782+2.5*R*(temperature/REFERENCE_K).ln())
}
pub(crate) fn gas_crossing(temperature:f64)->Result<f64,String> {
    Ok(gas_internal(temperature)?+0.5*R*temperature)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared property check takes no arguments.".into());}
    println!("temperature_k,liquid_cp_j_mol_k,liquid_h_j_mol,liquid_h_increment_j_mol,gas_u_j_mol,gas_crossing_j_mol");
    for t in [454.0,500.0,600.0,700.0,800.0,1000.0,1500.0] {
        let l=liquid(t)?;
        println!("{t},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",l.cp,l.enthalpy,l.enthalpy-LIQUID_REFERENCE,gas_internal(t)?,gas_crossing(t)?);
    }
    let lo=polynomial(700.0,LOW);let hi=polynomial(700.0,HIGH);
    eprintln!("700 K high-minus-low: Cp {:.15e} J/mol/K; H {:.15e} J/mol",hi.cp-lo.cp,hi.enthalpy-lo.enthalpy);
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn liquid_fit_boundaries_and_phase_domain_are_explicit() {
        for t in [453.69,700.0,1620.12] {assert!(liquid(t).unwrap().cp>0.0);}
        for t in [453.68,1620.13,0.0,f64::NAN] {assert!(liquid(t).is_err());}
    }
    #[test] fn enthalpy_derivative_matches_heat_capacity_in_each_interval() {
        for t in [500.0,600.0,800.0,1500.0] {
            let h=0.001;
            let derivative=(liquid(t+h).unwrap().enthalpy-liquid(t-h).unwrap().enthalpy)/(2.0*h);
            assert!((derivative/liquid(t).unwrap().cp-1.0).abs()<1e-8);
        }
    }
    #[test] fn published_formation_reference_is_not_subtracted_twice() {
        let l=liquid(500.0).unwrap();
        assert!((l.enthalpy-LIQUID_REFERENCE-6200.0).abs()<5.1);
        assert!((l.cp-30.12).abs()<0.0051);
    }
    #[test] fn gas_has_monatomic_internal_capacity_and_common_reference() {
        let t=500.0;
        assert!(((gas_internal(t+1.0).unwrap()-gas_internal(t).unwrap())/(1.5*R)-1.0).abs()<1e-10);
        assert!((gas_internal(REFERENCE_K).unwrap()+R*REFERENCE_K-GAS_REFERENCE).abs()<1e-10);
        assert!((gas_crossing(t).unwrap()-gas_internal(t).unwrap()-0.5*R*t).abs()<1e-10);
    }
    #[test] fn low_temperature_gas_shomate_extrapolation_is_not_used() {
        for t in [298.15,500.0,1600.0] {assert!(gas_internal(t).is_ok());}
        for t in [298.14,1600.01,f64::NAN] {assert!(gas_internal(t).is_err());}
    }
    #[test] fn entropy_derivative_and_gas_reference_are_consistent() {
        assert_eq!(gas_entropy(REFERENCE_K).unwrap(),138.782);
        for t in [500.0,574.0,600.0,800.0,1000.0,1500.0] {
            let h=0.001;
            let slope=(liquid(t+h).unwrap().entropy-liquid(t-h).unwrap().entropy)/(2.0*h);
            assert!((slope*t/liquid(t).unwrap().cp-1.0).abs()<1e-8);
            let slope=(gas_entropy(t+h).unwrap()-gas_entropy(t-h).unwrap())/(2.0*h);
            assert!((slope*t/(2.5*R)-1.0).abs()<1e-8);
        }
        assert!(gas_entropy(f64::NAN).is_err());
    }
    #[test] fn junction_retains_both_source_polynomials() {
        assert_eq!(liquid(700.0).unwrap().enthalpy,polynomial(700.0,HIGH).enthalpy);
        assert_ne!(polynomial(700.0,HIGH).enthalpy,polynomial(700.0,LOW).enthalpy);
    }
}
