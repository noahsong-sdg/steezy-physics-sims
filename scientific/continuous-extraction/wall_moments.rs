//! Local Maxwellian wall moments; no material or spatial closure admission.
use std::f64::consts::PI;
const KB:f64=1.380649e-23;
const ATOMIC_MASS:f64=1.66053906892e-27;
#[derive(Clone,Copy)]
pub(crate) struct Gas {pub(crate) density:f64,pub(crate) temperature:f64,pub(crate) mass:f64,pub(crate) tangent:f64}
#[derive(Clone,Copy)]
pub(crate) struct Wall {pub(crate) temperature:f64,pub(crate) tangent:f64,pub(crate) radius:f64,pub(crate) outward:f64}
pub(crate) struct Moments {pub(crate) incident:f64,pub(crate) particle:f64,pub(crate) angular:f64,pub(crate) energy:f64}
pub(crate) fn moments(g:Gas,w:Wall)->Result<Moments,String> {
    if [g.density,g.temperature,g.mass,g.tangent,w.temperature,w.tangent,w.radius,w.outward].iter().any(|x|!x.is_finite())
        ||g.density<0.0||g.temperature<=0.0||g.mass<=0.0||w.temperature<=0.0||w.radius<0.0||w.outward<0.0 {
        return Err("Invalid local wall state.".into());
    }
    let incident=g.density*(KB*g.temperature/(2.0*PI*g.mass)).sqrt();
    let result=Moments {incident,particle:incident-w.outward,
        angular:w.radius*g.mass*(incident*g.tangent-w.outward*w.tangent),
        energy:incident*(2.0*KB*g.temperature+0.5*g.mass*g.tangent*g.tangent)
            -w.outward*(2.0*KB*w.temperature+0.5*g.mass*w.tangent*w.tangent)};
    if [result.incident,result.particle,result.angular,result.energy].iter().any(|x|!x.is_finite()) {
        return Err("Wall moment is not finite.".into());
    }
    Ok(result)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("gas_k,wall_k,mass_u,density_m3,gas_m_s,wall_m_s,outward_ratio,radius_m,incident_m2_s,particle_m2_s,angular_kg_s2,energy_w_m2");
    for gas_k in [300.0,500.0,1000.0] {for wall_k in [300.0,500.0,1000.0] {for mass_u in [6.0,7.0] {
        for density in [1e15,1e20] {for gas_speed in [-1020.0,0.0,1020.0] {for wall_speed in [-500.0,0.0,500.0] {
            for ratio in [0.0,0.5,1.0,2.0] {
                let g=Gas {density,temperature:gas_k,mass:mass_u*ATOMIC_MASS,tangent:gas_speed};
                let mut w=Wall {temperature:wall_k,tangent:wall_speed,radius:0.12,outward:0.0};
                w.outward=ratio*moments(g,w)?.incident;
                let m=moments(g,w)?;
                println!("{gas_k},{wall_k},{mass_u},{density},{gas_speed},{wall_speed},{ratio},0.12,{:.15e},{:.15e},{:.15e},{:.15e}",
                    m.incident,m.particle,m.angular,m.energy);
            }
        }}}
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn gas()->Gas {Gas {density:1e20,temperature:500.0,mass:7.0*ATOMIC_MASS,tangent:1020.0}}
    fn wall()->Wall {Wall {temperature:300.0,tangent:500.0,radius:0.12,outward:0.0}}
    #[test] fn incident_energy_uses_crossing_weight() {
        let mut g=gas();g.tangent=0.0;let m=moments(g,wall()).unwrap();
        assert!((m.energy/m.incident/(KB*g.temperature)-2.0).abs()<1e-14);
    }
    #[test] fn equal_flux_can_transfer_momentum_and_heat() {
        let g=gas();let mut w=wall();w.outward=moments(g,w).unwrap().incident;
        let m=moments(g,w).unwrap();
        let heat=m.energy-w.tangent*m.angular/w.radius;
        let expected=m.incident*(2.0*KB*(g.temperature-w.temperature)+0.5*g.mass*(g.tangent-w.tangent).powi(2));
        assert_eq!(m.particle,0.0);assert!(m.angular>0.0);
        assert!((heat/expected-1.0).abs()<1e-14);
    }
    #[test] fn comoving_equilibrium_has_zero_exchange() {
        let g=gas();let mut w=wall();w.temperature=g.temperature;w.tangent=g.tangent;
        w.outward=moments(g,w).unwrap().incident;
        let m=moments(g,w).unwrap();
        assert_eq!(m.particle,0.0);assert_eq!(m.angular,0.0);assert_eq!(m.energy,0.0);
    }
    #[test] fn reversing_rotation_changes_only_angular_sign() {
        let g=gas();let mut w=wall();w.outward=moments(g,w).unwrap().incident;
        let forward=moments(g,w).unwrap();
        let reverse=moments(Gas {tangent:-g.tangent,..g},Wall {tangent:-w.tangent,..w}).unwrap();
        assert_eq!(forward.incident,reverse.incident);assert_eq!(forward.energy,reverse.energy);
        assert_eq!(forward.angular,-reverse.angular);
    }
    #[test] fn moving_frame_preserves_mass_and_transforms_energy() {
        let g=gas();let mut w=wall();w.outward=0.5*moments(g,w).unwrap().incident;
        let original=moments(g,w).unwrap();let shift=200.0;
        let shifted=moments(Gas {tangent:g.tangent-shift,..g},Wall {tangent:w.tangent-shift,..w}).unwrap();
        let expected=original.energy-shift*original.angular/w.radius+0.5*g.mass*shift*shift*original.particle;
        assert!((shifted.energy/expected-1.0).abs()<1e-14);
    }
    #[test] fn empty_gas_can_receive_independent_surface_return() {
        let g=Gas {density:0.0,..gas()};let mut w=wall();
        let empty=moments(g,w).unwrap();assert_eq!(empty.energy,0.0);
        w.outward=1e20;let returned=moments(g,w).unwrap();
        assert!(returned.particle<0.0&&returned.energy<0.0);
    }
    #[test] fn invalid_domains_fail() {
        assert!(moments(Gas {temperature:0.0,..gas()},wall()).is_err());
        assert!(moments(Gas {density:-1.0,..gas()},wall()).is_err());
        assert!(moments(Gas {mass:0.0,..gas()},wall()).is_err());
        assert!(moments(gas(),Wall {outward:-1.0,..wall()}).is_err());
        assert!(moments(gas(),Wall {tangent:f64::NAN,..wall()}).is_err());
    }
}
