//! Fixed-temperature local wall flux and finite film account; no device admission.
#[allow(dead_code)]
#[path="wall_moments.rs"]
mod wall;
#[allow(dead_code)]
#[path="applicability.rs"]
mod applicability;
const KB:f64=1.380649e-23;
const MASS:f64=7.0*1.66053906892e-27;
const VOLUME:f64=0.01;
const AREA:f64=0.1;
#[derive(Clone,Copy)]
pub(crate) struct Model {pub(crate) gas_k:f64,pub(crate) wall_k:f64,alpha:f64,pub(crate) frequency:f64,pub(crate) nstar:f64}
pub(crate) fn model(gas_k:f64,wall_k:f64,alpha:f64)->Result<Model,String> {
    if !gas_k.is_finite()||gas_k<=0.0||!alpha.is_finite()||alpha<=0.0||alpha>1.0 {
        return Err("Temperature must be positive; exchange probability must be in (0, 1].".into());
    }
    let pressure=applicability::vapor_pressure(wall_k).ok_or("Wall temperature is outside the admitted pressure fit.")?;
    let sigma=(KB*gas_k/(2.0*std::f64::consts::PI*MASS)).sqrt();
    let frequency=alpha*AREA*sigma/VOLUME;
    let nstar=pressure*VOLUME/(KB*(gas_k*wall_k).sqrt());
    if !frequency.is_finite()||frequency<=0.0||!nstar.is_finite()||nstar<=0.0 {return Err("Wall exchange scale is not finite and positive.".into());}
    Ok(Model {gas_k,wall_k,alpha,frequency,nstar})
}
// Accounts: captured atoms, returned atoms, incident kinetic energy, return kinetic energy, gas-bath energy.
pub(crate) fn step(gas:f64,film:f64,m:Model,dt:f64)->Result<(f64,f64,[f64;5]),String> {
    if [gas,film,dt].iter().any(|x|!x.is_finite())||gas<0.0||film<0.0||dt<=0.0 {
        return Err("Invalid gas/film state or time step.".into());
    }
    let total=gas+film;let h=dt*m.frequency;
    let (next_gas,next_film,returned)=if total*(1.0+h)>=gas+h {
        let next=(gas+h)/(1.0+h);
        (next,total-next,h)
    }else{
        (total,0.0,film+h*total)
    };
    let captured=h*next_gas;
    let incident=wall::Gas {density:m.nstar*next_gas/VOLUME,temperature:m.gas_k,mass:MASS,tangent:0.0};
    let boundary=wall::Wall {temperature:m.wall_k,tangent:0.0,radius:0.12,outward:0.0};
    let incoming=wall::moments(incident,boundary)?;
    let outgoing=wall::moments(wall::Gas {density:0.0,..incident},wall::Wall {outward:returned*m.nstar/(dt*AREA),..boundary})?;
    let incident_energy=dt*AREA*m.alpha*incoming.energy;
    let return_energy=-dt*AREA*outgoing.energy;
    let bath=1.5*KB*m.gas_k*m.nstar*(next_gas-gas)+incident_energy-return_energy;
    let q=[captured,returned,incident_energy,return_energy,bath];
    if !next_gas.is_finite()||!next_film.is_finite()||next_film<0.0||q.iter().any(|x|!x.is_finite()) {
        return Err("Finite film endpoint is invalid.".into());
    }
    Ok((next_gas,next_film,q))
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,frequency_s,nstar_atoms,gas,film,captured,returned,incident_j,return_j,gas_bath_j,atom_error,energy_error");
    for tw in [500.0,574.0,800.0] {for ratio in [0.5,1.0,2.0] {for initial in [0.1,1.0,100.0] {
        for film in [0.0,1.0] {for alpha in [0.01,1.0] {for duration in [1.0,10.0] {for steps in [128,512,2048] {
            let m=model(tw*ratio,tw,alpha)?;let mut g=initial;let mut f=film;let mut q=[0.0;5];
            let dt=duration/(steps as f64*m.frequency);
            for _ in 0..steps {
                let (ng,nf,delta)=step(g,f,m,dt)?;
                for i in 0..5 {q[i]+=delta[i];}g=ng;f=nf;
            }
            let total=initial+film;
            let atoms=(g+f-total).abs()/total;
            let stored=1.5*KB*m.gas_k*m.nstar*(g-initial);
            let energy=(stored-q[4]+q[2]-q[3]).abs()/(stored.abs()+q[4].abs()+q[2]+q[3]);
            println!("{tw},{ratio},{initial},{film},{alpha},{duration},{steps},{:.15e},{:.15e},{g:.15e},{f:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{atoms:.15e},{energy:.15e}",m.frequency,m.nstar,q[0],q[1],q[2],q[3],q[4]);
        }}}}
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn wet_saturation_stays_fixed() {
        let m=model(500.0,500.0,1.0).unwrap();let (g,f,q)=step(1.0,1.0,m,1.0/m.frequency).unwrap();
        assert_eq!(g,1.0);assert_eq!(f,1.0);assert!((q[2]-q[3]).abs()/q[2]<1e-14);
    }
    #[test] fn empty_film_cannot_supply_missing_atoms() {
        let m=model(500.0,500.0,1.0).unwrap();let (g,f,q)=step(0.1,0.0,m,1.0/m.frequency).unwrap();
        assert_eq!(g,0.1);assert_eq!(f,0.0);assert_eq!(q[0],q[1]);
    }
    #[test] fn supersaturation_grows_film() {
        let m=model(500.0,500.0,1.0).unwrap();let (g,f,_)=step(100.0,0.0,m,1.0/m.frequency).unwrap();
        assert_eq!(g,50.5);assert_eq!(f,49.5);
    }
    #[test] fn film_depletion_uses_dry_branch() {
        let m=model(500.0,500.0,1.0).unwrap();let (g,f,q)=step(0.1,0.1,m,1.0/m.frequency).unwrap();
        assert_eq!(g,0.2);assert_eq!(f,0.0);assert!((q[1]-q[0]-0.1).abs()<1e-15);
    }
    #[test] fn unequal_temperature_changes_flux_balance_pressure() {
        let m=model(1000.0,500.0,1.0).unwrap();let p=m.nstar*KB*m.gas_k/VOLUME;
        assert!((p/applicability::vapor_pressure(500.0).unwrap()-2.0_f64.sqrt()).abs()<1e-14);
    }
    #[test] fn invalid_probability_temperature_and_inventory_fail() {
        for alpha in [0.0,-1.0,1.66,f64::NAN] {assert!(model(500.0,500.0,alpha).is_err());}
        assert!(model(500.0,1600.0,1.0).is_err());assert!(model(0.0,500.0,1.0).is_err());
        let m=model(500.0,500.0,1.0).unwrap();assert!(step(-1.0,1.0,m,0.1).is_err());
    }
}
