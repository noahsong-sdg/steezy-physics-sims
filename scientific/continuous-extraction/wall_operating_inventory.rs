//! Conditional closed-cylinder inventory comparison; no device admission.
#[allow(dead_code)]
#[path="wall_constitutive_sensitivity.rs"]
mod pair;
const KB:f64=1.380649e-23;
fn cylinder_model(tg:f64,tw:f64,alpha:f64,law:pair::Law)->Result<pair::phase::film::Model,String> {
    let mut m=pair::selected_model(tg,tw,alpha,law)?;
    let radius:f64=0.12;let length=0.8;
    let volume=std::f64::consts::PI*radius*radius*length;
    let area=2.0*std::f64::consts::PI*radius*(length+radius);
    m.nstar*=volume/0.01;m.frequency*=area/volume/10.0;
    Ok(m)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("wall_k,temperature_ratio,film_fraction,alpha,duration_scaled,steps,law,initial_gas_atoms,initial_film_atoms,initial_pressure_pa,original_nstar_atoms,selected_nstar_atoms,duration_s,gas_atoms,film_atoms,captured_atoms,returned_atoms,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,atom_error,energy_error");
    let volume=std::f64::consts::PI*0.12*0.12*0.8;
    let initial_atoms=10.0*volume/(KB*500.0);
    for tw in [500.0,574.0,800.0] {for ratio in [0.75,1.0,2.0] {for fraction in [0.0,0.1] {
        for alpha in [0.01,1.0] {for duration in [1.0,10.0] {for steps in [128,512,2048] {
            let original=cylinder_model(tw*ratio,tw,alpha,pair::Law::Antoine)?;
            let g0=initial_atoms/original.nstar;let f0=g0*fraction;
            let seconds=duration/original.frequency;
            for (label,law) in [(0,pair::Law::Antoine),(1,pair::Law::Caloric)] {
                let m=cylinder_model(tw*ratio,tw,alpha,law)?;
                let r=pair::simulate(g0,f0,original.nstar,m,seconds,steps)?;
                println!("{tw},{ratio},{fraction},{alpha},{duration},{steps},{label},{initial_atoms:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{seconds:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",fraction*initial_atoms,10.0*tw*ratio/500.0,original.nstar,m.nstar,r.gas,r.film,r.sums[0],r.sums[1],r.sums[2],r.sums[3],r.sums[4],r.sums[5],r.sums[6],r.atom_error,r.energy_error);
            }
        }}}
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn geometry_rescales_count_and_frequency_separately() {
        let box_model=pair::selected_model(500.0,500.0,1.0,pair::Law::Antoine).unwrap();
        let cylinder=cylinder_model(500.0,500.0,1.0,pair::Law::Antoine).unwrap();
        assert!((cylinder.nstar/box_model.nstar-std::f64::consts::PI*0.12*0.12*0.8/0.01).abs()<1e-14);
        assert!((cylinder.frequency/box_model.frequency-(2.0/0.12+2.0/0.8)/10.0).abs()<1e-14);
    }
}
