//! Offline reproduction of Younger (1982), DOI 10.6028/jres.087.006, equations 1–2.
//! Cross sections are theoretical. They do not close discharge kinetics.
use std::env;

/// Return 2s and 1s subshell cross sections in m² at incident electron energy in eV.
/// Preserve the paper's thresholds, 5.393 and 64.9 eV, for source reproduction.
pub(crate) fn cross_sections(energy_ev: f64) -> Result<[f64; 2], &'static str> {
    if !energy_ev.is_finite() || energy_ev < 0.0 {
        return Err("Supply a finite nonnegative incident energy in eV.");
    }
    let mut result = [0.0; 2];
    for (index, (threshold, coefficients)) in [
        (5.393, [251.0, -121.0, 11.1, -157.0]),
        (64.9, [26.9, -12.5, 10.7, -33.7]),
    ].into_iter().enumerate() {
        if energy_ev <= threshold { continue; }
        let u = energy_ev / threshold;
        let v = 1.0 - 1.0 / u;
        let log = u.ln();
        let [a, b, c, d] = coefficients;
        // The paper gives Q in 10⁻¹⁶ cm². One such unit is 10⁻²⁰ m².
        result[index] = (a*v + b*v*v + c*log + d*log/u) / energy_ev * 1e-20;
    }
    Ok(result)
}

fn main() -> Result<(), String> {
    let energies = env::args().skip(1).map(|value| value.parse::<f64>().map_err(|_| "Invalid energy.".to_string())).collect::<Result<Vec<_>,_>>()?;
    if energies.is_empty() { return Err("Supply incident electron energies in eV.".into()); }
    let rows = energies.into_iter().map(|energy| cross_sections(energy).map(|values| (energy, values)).map_err(str::to_string)).collect::<Result<Vec<_>,_>>()?;
    println!("energy_ev,sigma_2s_m2,sigma_1s_m2");
    for (energy, values) in rows { println!("{energy:.12e},{:.12e},{:.12e}", values[0], values[1]); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn published_exchange_table_is_reproduced_within_fit_residual() {
        // Table 1 values are scattering calculations, not experimental measurements.
        // The analytic fits differ from these values. This screen allows 3%.
        for (u, two_s, one_s) in [
            (1.25, 2.95, 0.0155), (1.5, 3.91, 0.0292),
            (2.25, 4.51, 0.0523), (3.5, 4.01, 0.0627),
            (4.0, 3.76, 0.0629), (5.0, 3.35, 0.0611),
        ] {
            let actual_two = cross_sections(u*5.393).unwrap()[0]/1e-20;
            let actual_one = cross_sections(u*64.9).unwrap()[1]/1e-20;
            assert!((actual_two/two_s-1.0).abs()<0.03);
            assert!((actual_one/one_s-1.0).abs()<0.03);
        }
    }

    #[test]
    fn thresholds_and_invalid_inputs_preserve_domain() {
        assert_eq!(cross_sections(0.0).unwrap(), [0.0,0.0]);
        assert_eq!(cross_sections(5.393).unwrap(), [0.0,0.0]);
        assert_eq!(cross_sections(64.9).unwrap()[1], 0.0);
        assert!(cross_sections(6.0).unwrap()[0]>0.0);
        assert!(cross_sections(65.0).unwrap()[1]>0.0);
        for energy in [-1.0,f64::NAN,f64::INFINITY] { assert!(cross_sections(energy).is_err()); }
    }

    #[test]
    fn subshells_are_nonnegative_over_declared_reference_range() {
        for i in 0..=20000 {
            for value in cross_sections(i as f64/10.0).unwrap() { assert!(value.is_finite() && value>=0.0); }
        }
    }
}
