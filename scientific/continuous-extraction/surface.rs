//! Conditional reversible wall storage; no admitted material transfer law.
#[derive(Clone,Copy,Debug)]
struct State {gas:f64,surface:f64,collected:f64}
fn step(old:State,feed:f64,outlet:f64,adsorb:f64,desorb:f64,dt:f64)->Result<State,String> {
    if [old.gas,old.surface,old.collected,feed,outlet,adsorb,desorb].iter().any(|x|!x.is_finite()||*x<0.0)
        ||!dt.is_finite()||dt<=0.0 {return Err("Inputs must be finite and nonnegative; time step must be positive.".into());}
    let removal=dt*outlet;let a=dt*adsorb;let d=dt*desorb;
    // Expanded positive determinant avoids cancellation of adsorption/desorption terms.
    let determinant=1.0+removal+a+d+removal*d;
    let supplied=old.gas+dt*feed;
    let gas=((1.0+d)*supplied+d*old.surface)/determinant;
    let surface=(a*supplied+(1.0+removal+a)*old.surface)/determinant;
    let next=State {gas,surface,collected:old.collected+removal*gas};
    if [next.gas,next.surface,next.collected,determinant].iter().any(|x|!x.is_finite()||*x<0.0) {
        return Err("Surface step is outside the finite nonnegative domain.".into());
    }
    Ok(next)
}
fn run(tau:f64,a:f64,d:f64,steps:usize)->Result<State,String> {
    if !tau.is_finite()||tau<=0.0||steps==0 {return Err("Residence time and step count must be positive.".into());}
    let mut state=State {gas:1.0,surface:0.0,collected:0.0};
    for _ in 0..steps {state=step(state,1.0/tau,1.0/tau,a/tau,d/tau,5.0*tau/steps as f64)?;}
    Ok(state)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared reference takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,steps,gas,surface,collected,balance");
    for tau in [0.05,0.5,5.0] {for a in [0.0,0.01,1.0,100.0] {for d in [0.0,0.01,1.0,100.0] {
        for steps in [128,512,2048] {
            let s=run(tau,a,d,steps)?;
            println!("{tau},{a},{d},{steps},{:.15e},{:.15e},{:.15e},{:.15e}",s.gas,s.surface,s.collected,
                (s.gas+s.surface+s.collected-6.0).abs()/6.0);
        }
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn no_wall_keeps_balanced_gas_inventory() {
        let s=run(0.5,0.0,100.0,128).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&s.surface==0.0&&(s.collected-5.0).abs()<1e-12);
    }
    #[test] fn irreversible_storage_has_exact_discrete_gas_solution() {
        let a=100.0;let n=128;
        let s=run(0.5,a,0.0,n).unwrap();let equilibrium=1.0/(1.0+a);
        let exact=equilibrium+(1.0-equilibrium)*(1.0+5.0*(1.0+a)/n as f64).powi(-(n as i32));
        assert!((s.gas-exact).abs()<1e-14);
        assert!((s.gas+s.surface+s.collected-6.0).abs()<1e-12&&s.surface>5.0);
    }
    #[test] fn closed_reversible_surface_preserves_equilibrium() {
        let s=step(State {gas:2.0,surface:6.0,collected:0.0},0.0,0.0,3.0,1.0,10.0).unwrap();
        assert!((s.gas-2.0).abs()<1e-14&&(s.surface-6.0).abs()<1e-14&&s.collected==0.0);
    }
    #[test] fn empty_surface_cannot_emit_without_inventory() {
        let s=step(State {gas:0.0,surface:0.0,collected:0.0},0.0,0.0,1.0,100.0,1.0).unwrap();
        assert_eq!([s.gas,s.surface,s.collected],[0.0;3]);
        let s=step(State {gas:0.0,surface:1.0,collected:0.0},0.0,0.0,0.0,1.0,1.0).unwrap();
        assert_eq!([s.gas,s.surface,s.collected],[0.5,0.5,0.0]);
    }
    #[test] fn invalid_and_overflowing_inputs_are_rejected() {
        let s=State {gas:1.0,surface:0.0,collected:0.0};
        for value in [-1.0,f64::NAN,f64::INFINITY] {assert!(step(s,0.0,1.0,value,1.0,1.0).is_err());}
        assert!(step(s,0.0,1.0,1.0,1.0,0.0).is_err());
        assert!(step(s,0.0,1.0,f64::MAX,f64::MAX,2.0).is_err());
        assert!(run(0.0,0.0,0.0,128).is_err());assert!(run(1.0,0.0,0.0,0).is_err());
    }
}
