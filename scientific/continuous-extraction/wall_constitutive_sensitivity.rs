//! Paired constitutive comparison at identical physical inventories and elapsed time.
#[allow(dead_code)]
#[path="wall_phase_energy.rs"]
pub(crate) mod phase;
#[allow(dead_code)]
#[path="atomic_equilibrium.rs"]
mod atomic;
const KB:f64=1.380649e-23;
const NA:f64=6.02214076e23;
#[derive(Clone,Copy)]
pub(crate) enum Law {Antoine,Caloric}
pub(crate) fn selected_model(tg:f64,tw:f64,alpha:f64,law:Law)->Result<phase::film::Model,String> {
    let mut model=phase::film::model(tg,tw,alpha)?;
    if let Law::Caloric=law {
        let pressure=atomic::equilibrium(tw)?.log_fugacity.exp();
        model.nstar=pressure*0.01/(KB*(tg*tw).sqrt());
    }
    Ok(model)
}
pub(crate) struct ResultRow {pub(crate) gas:f64,pub(crate) film:f64,pub(crate) sums:[f64;7],pub(crate) atom_error:f64,pub(crate) energy_error:f64}
pub(crate) fn simulate(g0:f64,f0:f64,n0:f64,m:phase::film::Model,duration:f64,steps:usize)->Result<ResultRow,String> {
    if steps==0||!duration.is_finite()||duration<=0.0||!n0.is_finite()||n0<=0.0 {
        return Err("The count scale, duration, and step count must be positive.".into());
    }
    let ratio=n0/m.nstar;let (mut g,mut f)=(g0*ratio,f0*ratio);let mut sums=[0.0;7];
    for _ in 0..steps {
        let a=phase::advance(g,f,m,duration/(steps as f64),0.0)?;
        for (sum,value) in sums.iter_mut().zip([a.captured*m.nstar,a.returned*m.nstar,a.cross,a.gas_bath,a.wall_bath,a.gas_change,a.film_change]) {*sum+=value;}
        g=a.gas;f=a.film;
    }
    let gas=g*m.nstar;let film=f*m.nstar;let total=(g0+f0)*n0;
    let atom_error=((gas+film-total).abs().max((gas-g0*n0+sums[0]-sums[1]).abs()))/total;
    let scale=total/NA*phase::caloric::gas_crossing(m.gas_k)?.abs()+sums[2..].iter().map(|x|x.abs()).sum::<f64>();
    let energy_error=(sums[5]+sums[6]-sums[3]+sums[4]).abs()/scale;
    Ok(ResultRow {gas,film,sums,atom_error,energy_error})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,law,original_nstar_atoms,selected_nstar_atoms,duration_s,gas_atoms,film_atoms,captured_atoms,returned_atoms,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,atom_error,energy_error");
    for tw in [500.0,574.0,800.0] {for ratio in [0.75,1.0,2.0] {for g0 in [0.1,1.0,100.0] {
        for f0 in [0.0,1.0] {for alpha in [0.01,1.0] {for duration in [1.0,10.0] {for steps in [128,512,2048] {
            let original=selected_model(tw*ratio,tw,alpha,Law::Antoine)?;
            let seconds=duration/original.frequency;
            for (label,law) in [(0,Law::Antoine),(1,Law::Caloric)] {
                let m=selected_model(tw*ratio,tw,alpha,law)?;
                let r=simulate(g0,f0,original.nstar,m,seconds,steps)?;
                println!("{tw},{ratio},{g0},{f0},{alpha},{duration},{steps},{label},{:.15e},{:.15e},{seconds:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",original.nstar,m.nstar,r.gas,r.film,r.sums[0],r.sums[1],r.sums[2],r.sums[3],r.sums[4],r.sums[5],r.sums[6],r.atom_error,r.energy_error);
            }
        }}}}
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn paired_models_change_emission_scale_but_not_capture_frequency() {
        let a=selected_model(500.0,500.0,1.0,Law::Antoine).unwrap();
        let b=selected_model(500.0,500.0,1.0,Law::Caloric).unwrap();
        assert_eq!(a.frequency,b.frequency);assert!(b.nstar>a.nstar);
    }
    #[test] fn original_inventory_scale_is_preserved() {
        let a=selected_model(500.0,500.0,1.0,Law::Antoine).unwrap();
        let b=selected_model(500.0,500.0,1.0,Law::Caloric).unwrap();
        let r=simulate(1.0,1.0,a.nstar,b,1.0/a.frequency,128).unwrap();
        assert!(((r.gas+r.film)/(2.0*a.nstar)-1.0).abs()<1e-13);
        assert!(((r.gas+r.film)/(2.0*b.nstar)-1.0).abs()>0.1);
    }
    #[test] fn law_choice_can_change_depletion_at_the_same_physical_state() {
        let a=selected_model(500.0,500.0,1.0,Law::Antoine).unwrap();
        let b=selected_model(500.0,500.0,1.0,Law::Caloric).unwrap();
        let old=simulate(0.1,1.0,a.nstar,a,10.0/a.frequency,2048).unwrap();
        let candidate=simulate(0.1,1.0,a.nstar,b,10.0/a.frequency,2048).unwrap();
        assert!(old.film>0.0);assert_eq!(candidate.film,0.0);
        assert!(candidate.sums[4]<old.sums[4]);
    }
    #[test] fn dry_supply_limited_return_preserves_the_same_physical_heat() {
        let a=selected_model(1000.0,500.0,1.0,Law::Antoine).unwrap();
        let b=selected_model(1000.0,500.0,1.0,Law::Caloric).unwrap();
        let old=simulate(0.1,0.0,a.nstar,a,1.0/a.frequency,128).unwrap();
        let candidate=simulate(0.1,0.0,a.nstar,b,1.0/a.frequency,128).unwrap();
        assert_eq!(old.film,0.0);assert_eq!(candidate.film,0.0);
        assert!((old.gas/candidate.gas-1.0).abs()<1e-13);
        assert!((old.sums[4]/candidate.sums[4]-1.0).abs()<1e-13);
    }
    #[test] fn invalid_duration_and_step_count_fail() {
        let a=selected_model(500.0,500.0,1.0,Law::Antoine).unwrap();
        assert!(simulate(1.0,1.0,a.nstar,a,1.0,0).is_err());
        assert!(simulate(1.0,1.0,a.nstar,a,f64::NAN,1).is_err());
    }
}
