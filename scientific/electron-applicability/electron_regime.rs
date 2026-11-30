//! Approximate thermal-electron consistency diagnostics, not kinetic validation.
const E: f64 = 1.602176634e-19;
const ME: f64 = 9.1093837139e-31;
const EPSILON: f64 = 8.8541878188e-12;

/// Inputs: eV, m^-3, s, T. Outputs are named in the CLI header.
fn screen(temperature: f64, density: f64, change_time: f64, magnetic_field: f64) -> Result<[f64;8],String> {
    if [temperature,density,change_time,magnetic_field].iter().any(|x|!x.is_finite() || *x<=0.0) {
        return Err("Use finite positive temperature, density, change time, and magnetic field.".into());
    }
    let log_t=temperature.ln();
    let coulomb=23.5-(0.5*(density*1e-6).ln()-1.25*log_t)-(1e-5+(log_t-2.0).powi(2)/16.0).sqrt();
    if coulomb<=0.0 { return Err("The Coulomb logarithm is outside the positive domain.".into()); }
    let collision=3.44e5*temperature.powf(1.5)/(density*1e-6*coulomb);
    let debye=(EPSILON*temperature/(density*E)).sqrt();
    let plasma=(density*E*E/(EPSILON*ME)).sqrt();
    let cyclotron=E*magnetic_field/ME;
    let perpendicular_speed=(2.0*E*temperature/ME).sqrt();
    let result=[coulomb,collision,change_time/collision,debye,
        4.0*std::f64::consts::PI/3.0*density*debye.powi(3),
        plasma*change_time,cyclotron*collision,perpendicular_speed/cyclotron/debye];
    if result.iter().any(|x|!x.is_finite() || *x<=0.0) { return Err("Diagnostic is outside the representable domain.".into()); }
    Ok(result)
}

fn main()->Result<(),String> {
    let values=std::env::args().skip(1).map(|v|v.parse::<f64>().map_err(|_|"Invalid numeric argument.".to_string())).collect::<Result<Vec<_>,_>>()?;
    if values.len()!=4 { return Err("Supply temperature_eV density_m3 change_time_s magnetic_field_T.".into()); }
    let output=screen(values[0],values[1],values[2],values[3])?;
    println!("coulomb_log_ee,collision_time_proxy_s,change_time_over_collision_proxy,debye_m,electrons_per_debye_sphere,plasma_angular_frequency_times_change_time,cyclotron_angular_frequency_times_collision_proxy,thermal_gyroradius_over_debye");
    println!("{}",output.map(|v|format!("{v:.12e}")).join(","));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn magnetic_scales_obey_the_frequency_identity() {
        let n=1e19;let b=0.5;
        let v=screen(5.0,n,1e-8,b).unwrap();
        let plasma=(n*E*E/(EPSILON*ME)).sqrt();
        assert!((v[7]/(2.0_f64.sqrt()*plasma/(E*b/ME))-1.0).abs()<1e-14);
        let doubled=screen(5.0,n,1e-8,2.0*b).unwrap();
        assert!((doubled[6]/v[6]-2.0).abs()<1e-14);
        assert!((doubled[7]/v[7]-0.5).abs()<1e-14);
    }
    #[test]
    fn density_scaling_preserves_units_and_collision_normalization() {
        let first=screen(5.0,1e19,1e-8,0.5).unwrap();
        let second=screen(5.0,4e19,1e-8,0.5).unwrap();
        assert!((second[3]/first[3]-0.5).abs()<1e-14);
        assert!((second[4]/first[4]-0.5).abs()<1e-14);
        assert!((second[1]*second[0]/(first[1]*first[0])-0.25).abs()<1e-14);
        assert!((first[1]*first[2]-1e-8).abs()<1e-22);
    }
    #[test]
    fn invalid_inputs_and_nonpositive_coulomb_logs_fail() {
        for invalid in [0.0,-1.0,f64::NAN,f64::INFINITY] {
            for index in 0..4 {
                let mut args=[5.0,1e19,1e-8,0.5];args[index]=invalid;
                assert!(screen(args[0],args[1],args[2],args[3]).is_err());
            }
        }
        assert!(screen(1e-6,1e30,1e-8,0.5).is_err());
    }
}
