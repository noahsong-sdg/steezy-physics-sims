//! Conditional fixed-temperature phase account; physical acceptance remains open.
#[allow(dead_code)]
#[path="wall_film.rs"]
pub(crate) mod film;
#[allow(dead_code)]
#[path="lithium_caloric.rs"]
pub(crate) mod caloric;
const NA:f64=6.02214076e23;
pub(crate) struct Account {pub(crate) gas:f64,pub(crate) film:f64,pub(crate) captured:f64,pub(crate) returned:f64,pub(crate) cross:f64,pub(crate) gas_bath:f64,pub(crate) wall_bath:f64,pub(crate) gas_change:f64,pub(crate) film_change:f64}
pub(crate) fn advance(gas:f64,solid:f64,m:film::Model,dt:f64,zero:f64)->Result<Account,String> {
    if !zero.is_finite() {return Err("The shared energy reference must be finite.".into());}
    let ug=caloric::gas_internal(m.gas_k)?+zero;
    let ul=caloric::liquid(m.wall_k)?.enthalpy+zero;
    let incoming=caloric::gas_crossing(m.gas_k)?+zero;
    let outgoing=caloric::gas_crossing(m.wall_k)?+zero;
    let (g,f,q)=film::step(gas,solid,m,dt)?;
    let scale=m.nstar/NA;
    let cross=scale*(q[0]*incoming-q[1]*outgoing);
    let gas_change=scale*(g-gas)*ug;
    let film_change=scale*(f-solid)*ul;
    let gas_bath=gas_change+cross;
    let wall_bath=cross-film_change;
    if [cross,gas_change,film_change,gas_bath,wall_bath].iter().any(|x|!x.is_finite()) {
        return Err("The phase energy account is not finite.".into());
    }
    Ok(Account {gas:g,film:f,captured:q[0],returned:q[1],cross,gas_bath,wall_bath,gas_change,film_change})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,nstar_atoms,gas,film,captured,returned,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,reference_error");
    for tw in [500.0,574.0,800.0] {for ratio in [0.75,1.0,2.0] {for g0 in [0.1,1.0,100.0] {
        for f0 in [0.0,1.0] {for alpha in [0.01,1.0] {for duration in [1.0,10.0] {for steps in [128,512,2048] {
            let m=film::model(tw*ratio,tw,alpha)?;
            let dt=duration/(steps as f64*m.frequency);
            let (mut g,mut f)=(g0,f0);let mut sums=[0.0;7];let mut reference_error:f64=0.0;
            let scale=m.nstar/NA*(g0+f0)*caloric::gas_crossing(m.gas_k)?.abs();
            for _ in 0..steps {
                let a=advance(g,f,m,dt,0.0)?;let shifted=advance(g,f,m,dt,1e6)?;
                reference_error+=(a.gas_bath-shifted.gas_bath).abs().max((a.wall_bath-shifted.wall_bath).abs())/scale;
                for (sum,value) in sums.iter_mut().zip([a.captured,a.returned,a.cross,a.gas_bath,a.wall_bath,a.gas_change,a.film_change]) {*sum+=value;}
                g=a.gas;f=a.film;
            }
            println!("{tw},{ratio},{g0},{f0},{alpha},{duration},{steps},{:.15e},{g:.15e},{f:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{reference_error:.15e}",m.nstar,sums[0],sums[1],sums[2],sums[3],sums[4],sums[5],sums[6]);
        }}}}
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn equilibrium_has_no_net_heat() {
        let m=film::model(500.0,500.0,1.0).unwrap();let a=advance(1.0,1.0,m,1.0/m.frequency,0.0).unwrap();
        assert_eq!(a.cross,0.0);assert_eq!(a.gas_bath,0.0);assert_eq!(a.wall_bath,0.0);
    }
    #[test] fn growing_film_exports_phase_heat() {
        let m=film::model(500.0,500.0,1.0).unwrap();let a=advance(100.0,0.0,m,1.0/m.frequency,0.0).unwrap();
        assert!(a.film_change>0.0);assert!(a.wall_bath>0.0);
        let expected=m.nstar/NA*(a.film)*(caloric::gas_crossing(500.0).unwrap()-caloric::liquid(500.0).unwrap().enthalpy);
        assert!((a.wall_bath/expected-1.0).abs()<1e-14);
    }
    #[test] fn depleting_film_draws_wall_heat() {
        let m=film::model(500.0,500.0,1.0).unwrap();let a=advance(0.1,0.1,m,1.0/m.frequency,0.0).unwrap();
        assert_eq!(a.film,0.0);assert!(a.film_change<0.0);assert!(a.wall_bath<0.0);
    }
    #[test] fn dry_equal_temperature_return_has_no_phase_heat() {
        let m=film::model(500.0,500.0,1.0).unwrap();let a=advance(0.1,0.0,m,1.0/m.frequency,0.0).unwrap();
        assert_eq!(a.captured,a.returned);assert_eq!(a.wall_bath,0.0);
    }
    #[test] fn unequal_temperature_and_reference_shift_preserve_heat() {
        for (g,f) in [(100.0,0.0),(0.1,0.1),(0.1,0.0),(1.0,1.0)] {
            let m=film::model(1000.0,500.0,1.0).unwrap();
            let a=advance(g,f,m,1.0/m.frequency,0.0).unwrap();let b=advance(g,f,m,1.0/m.frequency,1e6).unwrap();
            let scale=m.nstar/NA*(g+f)*caloric::gas_crossing(m.gas_k).unwrap();
            assert!((a.gas_bath-b.gas_bath).abs()/scale<1e-12);
            assert!((a.wall_bath-b.wall_bath).abs()/scale<1e-12);
            assert!((a.gas_change+a.film_change-a.gas_bath+a.wall_bath).abs()/scale<1e-14);
        }
    }
    #[test] fn energy_domains_and_nonfinite_reference_fail() {
        let m=film::model(250.0,500.0,1.0).unwrap();assert!(advance(1.0,1.0,m,1.0,0.0).is_err());
        let m=film::model(500.0,400.0,1.0).unwrap();assert!(advance(1.0,1.0,m,1.0,0.0).is_err());
        let m=film::model(500.0,500.0,1.0).unwrap();assert!(advance(1.0,1.0,m,1.0,f64::NAN).is_err());
    }
}
