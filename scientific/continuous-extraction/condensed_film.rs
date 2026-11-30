//! Conditional bound sites and condensed storage with supply-limited film release.
#[derive(Clone,Copy,Debug)]
pub(crate) struct State {pub(crate) gas:f64,pub(crate) bound:f64,pub(crate) film:f64,pub(crate) collected:f64}
#[derive(Clone,Copy)]
pub(crate) struct Rates {pub(crate) feed:f64,pub(crate) outlet:f64,pub(crate) a:f64,pub(crate) d:f64,pub(crate) capacity:f64,pub(crate) evap:f64}
pub(crate) fn step(old:State,r:Rates,dt:f64)->Result<State,String> {
    if [old.gas,old.bound,old.film,old.collected,r.feed,r.outlet,r.a,r.d,r.evap].iter().any(|x|!x.is_finite()||*x<0.0)
        ||!r.capacity.is_finite()||r.capacity<=0.0||old.bound>r.capacity||!dt.is_finite()||dt<=0.0 {
        return Err("Inputs are outside their finite inventory, coverage, and rate domains.".into());
    }
    let available=old.gas+old.bound+old.film+dt*r.feed;
    let removal=1.0+dt*r.outlet;let release=1.0+dt*r.d;let evaporated=dt*r.evap;
    if [available,removal,release,evaporated].iter().any(|x|!x.is_finite()) {
        return Err("Endpoint inventory scales are not finite.".into());
    }
    if available==0.0 {return Ok(old);}
    let mut low=0.0;let mut high=available/removal;
    for _ in 0..80 {
        let gas=(low+high)/2.0;let incoming=dt*r.a*gas/r.capacity;
        let bound=r.capacity*((old.bound/r.capacity+incoming)/(release+incoming));
        let supplied=old.film+dt*r.a*gas*(bound/r.capacity);
        // Select the release constraint before solving; never repair a negative endpoint.
        let film=if supplied>=evaporated {supplied-evaporated}else{0.0};
        let residual=removal*gas+bound+film-available;
        if !residual.is_finite()||!supplied.is_finite() {return Err("Film endpoint residual is not finite.".into());}
        if residual.abs()/available<=1e-15 {
            let collected=old.collected+dt*r.outlet*gas;
            if !collected.is_finite()||bound<0.0||bound>r.capacity||film<0.0 {
                return Err("Film endpoint is outside its finite inventory domain.".into());
            }
            return Ok(State {gas,bound,film,collected});
        }
        if residual>0.0 {high=gas;}else{low=gas;}
    }
    Err("Condensed-film endpoint did not converge.".into())
}
fn run(tau:f64,a:f64,d:f64,capacity:f64,evap:f64,initial_film:f64,steps:usize)->Result<State,String> {
    if !tau.is_finite()||tau<=0.0||steps==0 {return Err("Residence time and step count must be positive.".into());}
    let r=Rates {feed:1.0/tau,outlet:1.0/tau,a:a/tau,d:d/tau,capacity,evap:evap/tau};
    let mut state=State {gas:1.0,bound:0.0,film:initial_film,collected:0.0};
    for _ in 0..steps {state=step(state,r,5.0*tau/steps as f64)?;}
    Ok(state)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,steps,gas,bound,film,collected,balance");
    for tau in [0.05,0.5,5.0] {for a in [1.0,100.0] {for d in [0.0,1.0] {for capacity in [0.01,1.0] {
        for evap in [0.0,1.0,100.0] {for initial_film in [0.0,1.0] {for steps in [128,512,2048] {
            let s=run(tau,a,d,capacity,evap,initial_film,steps)?;let available=6.0+initial_film;
            println!("{tau},{a},{d},{capacity},{evap},{initial_film},{steps},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",s.gas,s.bound,s.film,s.collected,
                (s.gas+s.bound+s.film+s.collected-available).abs()/available);
        }}}
    }}}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn rates()->Rates {Rates {feed:0.0,outlet:0.0,a:1.0,d:0.0,capacity:1.0,evap:0.0}}
    #[test] fn full_sites_allow_continued_film_deposition() {
        let s=step(State {gas:1.0,bound:1.0,film:0.0,collected:0.0},rates(),1.0).unwrap();
        assert!((s.gas-0.5).abs()<1e-13&&(s.bound-1.0).abs()<1e-13&&(s.film-0.5).abs()<1e-13);
    }
    #[test] fn film_depletion_returns_only_available_atoms() {
        let mut r=rates();r.a=0.0;r.evap=100.0;
        let s=step(State {gas:0.0,bound:0.0,film:1.0,collected:0.0},r,1.0).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&s.film==0.0&&s.bound==0.0);
    }
    #[test] fn empty_wall_cannot_emit_atoms() {
        let mut r=rates();r.evap=100.0;
        let s=step(State {gas:0.0,bound:0.0,film:0.0,collected:0.0},r,1.0).unwrap();
        assert_eq!([s.gas,s.bound,s.film,s.collected],[0.0;4]);
    }
    #[test] fn full_site_closed_film_equilibrium_is_preserved() {
        let mut r=rates();r.evap=1.0;
        let s=step(State {gas:1.0,bound:1.0,film:2.0,collected:0.0},r,10.0).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&(s.bound-1.0).abs()<1e-13&&(s.film-2.0).abs()<1e-13);
    }
    #[test] fn zero_release_preserves_existing_film() {
        let mut r=rates();r.a=0.0;
        let s=step(State {gas:1.0,bound:0.0,film:2.0,collected:0.0},r,1.0).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&s.bound==0.0&&s.film==2.0);
    }
    #[test] fn no_adsorption_has_balanced_gas_after_film_is_absent() {
        let s=run(0.5,0.0,1.0,1.0,100.0,0.0,128).unwrap();
        assert!((s.gas-1.0).abs()<1e-12&&s.bound==0.0&&s.film==0.0&&(s.collected-5.0).abs()<1e-11);
    }
    #[test] fn invalid_domains_fail() {
        let s=State {gas:1.0,bound:0.0,film:0.0,collected:0.0};
        for value in [-1.0,f64::NAN,f64::INFINITY] {
            let mut r=rates();r.evap=value;assert!(step(s,r,1.0).is_err());
            let mut r=rates();r.a=value;assert!(step(s,r,1.0).is_err());
            assert!(step(State {film:value,..s},rates(),1.0).is_err());
        }
        assert!(step(State {bound:2.0,..s},rates(),1.0).is_err());
        let mut r=rates();r.capacity=0.0;assert!(step(s,r,1.0).is_err());
        assert!(step(s,rates(),0.0).is_err());assert!(run(0.0,1.0,0.0,1.0,0.0,0.0,128).is_err());
    }
}
