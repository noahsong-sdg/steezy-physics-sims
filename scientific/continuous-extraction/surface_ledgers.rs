//! Uniform isothermal surface momentum and first-law accounts; no material admission.
#[allow(dead_code)]
#[path="condensed_film.rs"]
mod film;
pub(crate) use film::{Rates,State};
const EV:f64=1.602176634e-19;
const U:f64=1.5*1.380649e-23*500.0;
pub(crate) const I0:f64=(0.0759*6.0+0.9241*7.0)*1.66053906892e-27*0.0144/2.0;
pub(crate) const ES:f64=2.0*EV;
pub(crate) const EF:f64=EV;
pub(crate) const TORQUE:f64=2.0*I0*8500.0;
pub(crate) fn omega(gas:f64,l:f64)->Result<f64,String> {
    if !l.is_finite()||!gas.is_finite()||gas<0.0 {return Err("Invalid gas momentum state.".into());}
    if gas==0.0 {
        if l==0.0 {return Ok(0.0);}
        return Err("An empty gas cannot carry angular momentum.".into());
    }
    let speed=l/(I0*gas);
    if speed.is_finite() {Ok(speed)}else{Err("Gas speed is not finite.".into())}
}
fn energy(s:State,l:f64)->Result<f64,String> {
    Ok(U*s.gas+0.5*l*omega(s.gas,l)?-ES*s.bound-EF*s.film)
}
// Account order: drive, drag, outlet, capture rotation, mixing, surface reference, numerical.
pub(crate) fn step(old:State,old_l:f64,r:Rates,torque:f64,drag:f64,dt:f64)->Result<(State,f64,[f64;7]),String> {
    if !torque.is_finite()||!drag.is_finite()||drag<0.0 {return Err("Invalid drive or drag.".into());}
    let old_speed=omega(old.gas,old_l)?;
    let next=film::step(old,r,dt)?;
    let l=(old_l+dt*torque)/(1.0+dt*(drag+r.outlet+r.a));
    let speed=omega(next.gas,l)?;let kinetic=0.5*l*speed;
    let supplied=old.film+dt*r.a*next.gas*(next.bound/r.capacity);
    let returned=if supplied>=dt*r.evap {dt*r.evap}else{supplied};
    let q=[dt*torque*speed,dt*drag*l*speed,dt*r.outlet*(U*next.gas+kinetic),dt*r.a*kinetic,
        0.5*I0*speed*speed*(dt*r.feed+dt*r.d*next.bound+returned),
        (U+ES)*(next.bound-old.bound)+(U+EF)*(next.film-old.film),
        0.5*I0*old.gas*(speed-old_speed).powi(2)];
    if q.iter().any(|value|!value.is_finite()) {return Err("Energy account is not finite.".into());}
    Ok((next,l,q))
}
fn relative(error:f64,scale:f64)->f64 {if scale>0.0 {error.abs()/scale}else if error==0.0 {0.0}else{f64::INFINITY}}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,steps,gas,bound,film,collected,omega,drive,drag,outlet,capture,mixing,surface,numerical,drive_l,drag_l,outlet_l,wall_l,atom_error,momentum_error,energy_error,numerical_fraction");
    for tau in [0.05,0.5,5.0] {for a in [1.0,100.0] {for d in [0.0,1.0] {for capacity in [0.01,1.0] {
        for evap in [0.0,1.0,100.0] {for initial_film in [0.0,1.0] {for steps in [128,512,2048] {
            let r=Rates {feed:1.0/tau,outlet:1.0/tau,a:a/tau,d:d/tau,capacity,evap:evap/tau};
            let initial=State {gas:1.0,bound:0.0,film:initial_film,collected:0.0};
            let mut state=initial;let mut l=0.0;let mut q=[0.0;7];let mut moments=[0.0;4];
            let dt=5.0*tau/steps as f64;
            for _ in 0..steps {
                let (next,new_l,delta)=step(state,l,r,TORQUE,2.0,dt)?;
                for i in 0..7 {q[i]+=delta[i];}
                for (i,value) in [dt*TORQUE,dt*2.0*new_l,dt*r.outlet*new_l,dt*r.a*new_l].iter().enumerate() {moments[i]+=value;}
                state=next;l=new_l;
            }
            let e0=energy(initial,0.0)?;let e1=energy(state,l)?;
            let energy_error=relative(e1-e0-q[0]-5.0*U+q[1..].iter().sum::<f64>(),
                e0.abs()+e1.abs()+5.0*U+q.iter().map(|x|x.abs()).sum::<f64>());
            let momentum_error=relative(l-moments[0]+moments[1..].iter().sum::<f64>(),moments.iter().map(|x|x.abs()).sum());
            let available=6.0+initial_film;
            let atom_error=(state.gas+state.bound+state.film+state.collected-available).abs()/available;
            print!("{tau},{a},{d},{capacity},{evap},{initial_film},{steps}");
            for value in [state.gas,state.bound,state.film,state.collected,omega(state.gas,l)?,q[0],q[1],q[2],q[3],q[4],q[5],q[6],
                moments[0],moments[1],moments[2],moments[3],atom_error,momentum_error,energy_error,relative(q[6],q[0])] {print!(",{value:.15e}");}
            println!();
        }}}
    }}}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn rates()->Rates {Rates {feed:0.0,outlet:0.0,a:1.0,d:0.0,capacity:1.0,evap:1.0}}
    #[test] fn capture_return_removes_momentum_without_net_storage() {
        let old=State {gas:1.0,bound:1.0,film:1.0,collected:0.0};let old_l=I0*1000.0;
        let (s,l,q)=step(old,old_l,rates(),0.0,0.0,0.1).unwrap();
        assert!((s.gas-1.0).abs()<1e-13&&(s.bound-1.0).abs()<1e-13&&(s.film-1.0).abs()<1e-13);
        assert!((l/old_l-1.0/1.1).abs()<1e-14&&q[3]>0.0&&q[4]>0.0&&q[5].abs()<1e-30);
        let residual=energy(s,l).unwrap()-energy(old,old_l).unwrap()+q[1..].iter().sum::<f64>();
        assert!(relative(residual,old_l*1000.0)<1e-10);
    }
    #[test] fn release_requires_signed_energy_input() {
        let mut r=rates();r.a=0.0;
        let (_,_,q)=step(State {gas:1.0,bound:0.0,film:1.0,collected:0.0},0.0,r,0.0,0.0,0.1).unwrap();
        assert!(q[5]<0.0&&(q[5]/(-0.1*(U+EF))-1.0).abs()<1e-12);
    }
    #[test] fn torque_reversal_preserves_energy_accounts() {
        let old=State {gas:1.0,bound:0.0,film:0.0,collected:0.0};
        let (_,left,ql)=step(old,0.0,rates(),TORQUE,2.0,0.01).unwrap();
        let (_,right,qr)=step(old,0.0,rates(),-TORQUE,2.0,0.01).unwrap();
        assert_eq!(left,-right);assert_eq!(ql,qr);
    }
    #[test] fn no_capture_has_only_declared_momentum_losses() {
        let mut r=rates();r.a=0.0;r.outlet=3.0;
        let old=State {gas:1.0,bound:0.0,film:0.0,collected:0.0};
        let (_,l,q)=step(old,I0,r,0.0,2.0,0.1).unwrap();
        assert!((l/I0-1.0/1.5).abs()<1e-14);assert_eq!(q[3],0.0);
    }
    #[test] fn empty_gas_and_invalid_drive_fail() {
        let old=State {gas:0.0,bound:0.0,film:0.0,collected:0.0};
        assert!(step(old,I0,rates(),0.0,0.0,0.1).is_err());
        assert!(step(old,0.0,rates(),TORQUE,0.0,0.1).is_err());
        assert!(step(old,0.0,rates(),0.0,-1.0,0.1).is_err());
        assert!(step(old,0.0,rates(),f64::NAN,0.0,0.1).is_err());
    }
}
