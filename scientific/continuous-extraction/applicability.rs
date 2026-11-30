//! Conditional phase and bulk-transport screen; not a surface-loss prediction.
use std::f64::consts::PI;
const KB:f64=1.380649e-23;
const MASS:f64=(0.0759*6.0+0.9241*7.0)*1.66053906892e-27;
const R:f64=0.12;
const LENGTH:f64=0.8;
pub(crate) fn vapor_pressure(t:f64)->Option<f64> {
    if t.is_finite()&&(298.14..=1599.99).contains(&t) {
        Some(1e5*10.0_f64.powf(4.98831-7918.984/(t-9.52)))
    }else{None}
}
struct Screen {pressure:f64,gas_sat:f64,wall_sat:f64,supersaturation:f64,flux_ratio:f64,
    kn:f64,radial_cv:f64,radial_cp:f64,axial_cp:f64,hit_time:f64,alpha:Option<f64>}
fn screen(t:f64,wall:f64,pressure:f64,tau:f64)->Result<Screen,String> {
    if !pressure.is_finite()||pressure<=0.0||!tau.is_finite()||tau<=0.0 {
        return Err("Pressure and residence time must be finite and positive.".into());
    }
    let gas_sat=vapor_pressure(t).ok_or("Gas temperature is outside the admitted saturation fit.")?;
    let wall_sat=vapor_pressure(wall).ok_or("Wall temperature is outside the admitted saturation fit.")?;
    let viscosity=3.14e-8*t.powf(0.863);
    let conductivity=1.398e-4*t.powf(0.863);
    let path=viscosity/pressure*(PI*KB*t/(2.0*MASS)).sqrt();
    let density=pressure/(KB*t);
    let radial_cv=1.5*density*KB*R*R/conductivity;
    let radial_cp=2.5*density*KB*R*R/conductivity;
    let axial_cp=radial_cp*(LENGTH/R).powi(2);
    let normal=(KB*t/(2.0*PI*MASS)).sqrt();
    let volume=PI*R*R*LENGTH;let area=2.0*PI*R*LENGTH+2.0*PI*R*R;
    let hit_time=volume/(area*normal);
    let return_ratio=wall_sat/pressure*(t/wall).sqrt();
    let alpha=if return_ratio<0.99 {
        Some(-(-0.01/(1.0-return_ratio)).ln_1p()*hit_time/tau)
    }else{None};
    Ok(Screen {pressure,gas_sat,wall_sat,supersaturation:pressure/gas_sat,flux_ratio:1.0/return_ratio,
        kn:path/R,radial_cv,radial_cp,axial_cp,hit_time,alpha})
}
fn main()->Result<(),String> {
    let arguments:Vec<String>=std::env::args().collect();
    if arguments.len()!=2 {return Err("Supply the declared thermal campaign CSV path.".into());}
    let contents=std::fs::read_to_string(&arguments[1]).map_err(|e|e.to_string())?;
    let mut lines=contents.lines();
    let header=lines.next().ok_or("Missing campaign header.")?;
    let expected="tau_s,heater_factor,cells,steps,temperature_k,omega_rad_s,instant_purity,light_recovery,product_rate,species_error,momentum_error,energy_error,numerical_fraction,heater_j,cooling_j,drive_j";
    if header!=expected {return Err("Thermal campaign header does not match this protocol.".into());}
    println!("tau_s,heater_factor,temperature_k,pressure_pa,gas_saturation_pa,wall_saturation_pa,gas_supersaturation,wall_arrival_return_ratio,kn_radius,radial_cv_s,radial_cp_s,axial_cp_s,radial_cp_over_tau,axial_cp_over_tau,box_hit_time_s,alpha_one_percent");
    let mut seen=Vec::new();let mut rows=0;
    for line in lines {
        rows+=1;
        let values=line.split(',').map(|v|v.parse::<f64>().map_err(|_|"Invalid campaign number.".to_owned())).collect::<Result<Vec<_>,_>>()?;
        if values.len()!=16||values.iter().any(|v|!v.is_finite()) {return Err("Campaign row has invalid fields.".into());}
        if values[2]!=128.0||values[3]!=2048.0 {continue;}
        let (tau,heater,t)=(values[0],values[1],values[4]);
        if ![0.05,0.5,5.0].contains(&tau)||![0.0,1.0].contains(&heater)||seen.contains(&(tau,heater)) {
            return Err("Unexpected or duplicate finest campaign case.".into());
        }
        seen.push((tau,heater));let r=screen(t,500.0,10.0*t/500.0,tau)?;
        let alpha=r.alpha.map(|v|format!("{v:.15e}")).unwrap_or_else(||"unavailable".into());
        println!("{tau},{heater},{t:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{alpha}",
            r.pressure,r.gas_sat,r.wall_sat,r.supersaturation,r.flux_ratio,r.kn,r.radial_cv,r.radial_cp,r.axial_cp,
            r.radial_cp/tau,r.axial_cp/tau,r.hit_time);
    }
    if rows!=30||seen.len()!=6 {return Err("The declared campaign needs 30 rows and six finest cases.".into());}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn vapor_fit_preserves_units_and_domain() {
        for (log_bar,p) in [(-6.0,0.1),(-3.0,100.0),(0.0,100000.0)] {
            let t=9.52+7918.984/(4.98831-log_bar);
            assert!((vapor_pressure(t).unwrap()/p-1.0).abs()<1e-12);
        }
        for t in [298.139,1600.0,0.0,f64::NAN] {assert!(vapor_pressure(t).is_none());}
        assert!(vapor_pressure(298.14).is_some()&&vapor_pressure(1599.99).is_some());
    }
    #[test] fn pressure_scaling_preserves_transport_dimensions() {
        let a=screen(500.0,500.0,10.0,0.5).unwrap();let b=screen(500.0,500.0,20.0,0.5).unwrap();
        assert!((b.kn/a.kn-0.5).abs()<1e-14);
        assert!((b.radial_cp/a.radial_cp-2.0).abs()<1e-14);
        assert_eq!(a.hit_time,b.hit_time);
        assert!((a.axial_cp/a.radial_cp-(LENGTH/R).powi(2)).abs()<1e-13);
    }
    #[test] fn conditional_sticking_threshold_gives_one_percent_loss() {
        let r=screen(500.0,500.0,10.0,0.5).unwrap();
        let loss=(1.0-1.0/r.flux_ratio)*(-(-r.alpha.unwrap()*0.5/r.hit_time).exp_m1());
        assert!((loss-0.01).abs()<1e-14);
        assert!(screen(500.0,500.0,r.wall_sat,0.5).unwrap().alpha.is_none());
        assert!(screen(500.0,500.0,0.0,0.5).is_err());
    }
}
