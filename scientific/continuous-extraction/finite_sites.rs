//! Conditional finite substrate capacity; no condensed-film or material-rate model.
#[derive(Clone,Copy,Debug)]
struct State {gas:f64,surface:f64,collected:f64}
fn step(old:State,feed:f64,outlet:f64,a:f64,d:f64,capacity:f64,dt:f64)->Result<State,String> {
    if [old.gas,old.surface,old.collected,feed,outlet,a,d].iter().any(|x|!x.is_finite()||*x<0.0)
        ||!capacity.is_finite()||capacity<=0.0||old.surface>capacity||!dt.is_finite()||dt<=0.0 {
        return Err("Inputs must be finite and in their nonnegative inventory, coverage, and rate domains.".into());
    }
    let available=old.gas+old.surface+dt*feed;let removal=1.0+dt*outlet;let release=1.0+dt*d;
    if !available.is_finite()||!removal.is_finite()||!release.is_finite() {return Err("Endpoint inventory scale is not finite.".into());}
    if available==0.0 {return Ok(old);}
    let mut low=0.0;let mut high=available/removal;
    for _ in 0..80 {
        let gas=(low+high)/2.0;
        let incoming=dt*a*gas/capacity;
        // This form keeps coverage within the site capacity without post-step clipping.
        let surface=capacity*((old.surface/capacity+incoming)/(release+incoming));
        let residual=removal*gas+surface-available;
        if !residual.is_finite() {return Err("Site endpoint residual is not finite.".into());}
        if residual.abs()/available<=1e-15 {
            let collected=old.collected+dt*outlet*gas;
            if !collected.is_finite()||surface<0.0||surface>capacity {
                return Err("Site endpoint is outside its finite inventory domain.".into());
            }
            return Ok(State {gas,surface,collected});
        }
        if residual>0.0 {high=gas;}else{low=gas;}
    }
    Err("Finite-site endpoint did not converge.".into())
}
fn run(tau:f64,a:f64,d:f64,capacity:f64,steps:usize)->Result<State,String> {
    if !tau.is_finite()||tau<=0.0||steps==0 {return Err("Residence time and step count must be positive.".into());}
    let mut state=State {gas:1.0,surface:0.0,collected:0.0};
    for _ in 0..steps {state=step(state,1.0/tau,1.0/tau,a/tau,d/tau,capacity,5.0*tau/steps as f64)?;}
    Ok(state)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,capacity,steps,gas,surface,collected,balance");
    for tau in [0.05,0.5,5.0] {for a in [0.0,1.0,100.0] {for d in [0.0,1.0] {for capacity in [0.01,1.0,100.0] {
        for steps in [128,512,2048] {
            let s=run(tau,a,d,capacity,steps)?;
            println!("{tau},{a},{d},{capacity},{steps},{:.15e},{:.15e},{:.15e},{:.15e}",s.gas,s.surface,s.collected,
                (s.gas+s.surface+s.collected-6.0).abs()/6.0);
        }
    }}}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn no_adsorption_preserves_balanced_gas() {
        let s=run(0.5,0.0,1.0,0.01,128).unwrap();
        assert!((s.gas-1.0).abs()<1e-12&&s.surface==0.0&&(s.collected-5.0).abs()<1e-11);
    }
    #[test] fn full_irreversible_sites_cannot_accept_more_atoms() {
        let s=step(State {gas:1.0,surface:1.0,collected:0.0},1.0,1.0,100.0,0.0,1.0,1.0).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&(s.surface-1.0).abs()<1e-13&&(s.collected-1.0).abs()<1e-13);
    }
    #[test] fn closed_reversible_equilibrium_is_preserved() {
        let s=step(State {gas:1.0,surface:0.5,collected:0.0},0.0,0.0,1.0,1.0,1.0,10.0).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&(s.surface-0.5).abs()<1e-13&&s.collected==0.0);
    }
    #[test] fn large_capacity_approaches_linear_endpoint() {
        let s=step(State {gas:1.0,surface:0.0,collected:0.0},0.0,0.0,1.0,1.0,1e12,1.0).unwrap();
        assert!((s.gas-2.0/3.0).abs()<1e-12&&(s.surface-1.0/3.0).abs()<1e-12);
    }
    #[test] fn empty_inventory_remains_empty() {
        let s=step(State {gas:0.0,surface:0.0,collected:2.0},0.0,1.0,100.0,1.0,1.0,1.0).unwrap();
        assert_eq!([s.gas,s.surface,s.collected],[0.0,0.0,2.0]);
    }
    #[test] fn invalid_coverage_and_inputs_are_rejected() {
        let s=State {gas:1.0,surface:2.0,collected:0.0};
        assert!(step(s,0.0,1.0,1.0,1.0,1.0,1.0).is_err());
        let s=State {gas:1.0,surface:0.0,collected:0.0};
        for invalid in [-1.0,f64::NAN,f64::INFINITY] {
            assert!(step(s,0.0,1.0,invalid,1.0,1.0,1.0).is_err());
            assert!(step(s,0.0,1.0,1.0,invalid,1.0,1.0).is_err());
            assert!(step(s,0.0,1.0,1.0,1.0,invalid,1.0).is_err());
        }
        assert!(step(s,0.0,1.0,1.0,1.0,0.0,1.0).is_err());
        assert!(step(s,0.0,1.0,1.0,1.0,1.0,0.0).is_err());
        assert!(step(s,0.0,1.0,1.0,f64::MAX,1.0,2.0).is_err());
        assert!(run(0.0,1.0,1.0,1.0,128).is_err());assert!(run(1.0,1.0,1.0,1.0,0).is_err());
    }
}
