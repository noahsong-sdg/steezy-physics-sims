//! Conditional uniform gas temperature with finite sites and film.
#[allow(dead_code)]
#[path="surface_ledgers.rs"]
mod ledger;
use ledger::{State,Rates,ES,EF,TORQUE,omega};
const C:f64=1.5*1.380649e-23;
#[cfg(test)]
use ledger::I0;
#[cfg(test)]
const EV:f64=1.602176634e-19;
#[derive(Clone,Copy)]
struct Heat {feed:f64,wall:f64,conductance:f64,heater:f64}
fn energy(s:State,l:f64,t:f64)->Result<f64,String> {
    Ok(C*s.gas*t+0.5*l*omega(s.gas,l)?-ES*s.bound-EF*s.film)
}
// Account order: drive, drag, outlet, surface, cooling, numerical, feed, heater, mixing.
fn step(old:State,l:f64,t:f64,r:Rates,h:Heat,dt:f64)->Result<(State,f64,f64,[f64;9]),String> {
    if !t.is_finite()||t<=0.0||!h.feed.is_finite()||h.feed<=0.0||!h.wall.is_finite()||h.wall<=0.0
        ||!h.conductance.is_finite()||h.conductance<0.0||!h.heater.is_finite()||h.heater<0.0 {
        return Err("Invalid thermal input.".into());
    }
    let (s,new_l,q)=ledger::step(old,l,r,TORQUE,2.0,dt)?;
    let supplied=old.film+dt*r.a*s.gas*(s.bound/r.capacity);
    let film_return=if supplied>=dt*r.evap {dt*r.evap}else{supplied};
    let returns=dt*r.d*s.bound+film_return;
    let feed=C*h.feed*dt*r.feed;
    let heater=dt*h.heater;
    let temperature=(C*old.gas*t+feed+C*h.wall*returns+q[4]+heater+dt*h.conductance*h.wall)
        /(C*s.gas*(1.0+dt*(r.outlet+r.a))+dt*h.conductance);
    if !temperature.is_finite()||temperature<=0.0 {return Err("Gas temperature must be positive and finite.".into());}
    let kinetic=0.5*new_l*omega(s.gas,new_l)?;
    let surface=C*temperature*dt*r.a*s.gas-C*h.wall*returns
        +ES*(s.bound-old.bound)+EF*(s.film-old.film)+q[3];
    let accounts=[q[0],q[1],dt*r.outlet*(C*temperature*s.gas+kinetic),surface,
        dt*h.conductance*(temperature-h.wall),q[6],feed,heater,q[4]];
    if accounts.iter().any(|x|!x.is_finite()) {return Err("Thermal account is not finite.".into());}
    Ok((s,new_l,temperature,accounts))
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,heater_factor,steps,gas,bound,film,collected,omega,temperature,drive,drag,outlet,surface,cooling,numerical,feed,heater,mixing,atom_error,momentum_error,energy_error,numerical_fraction");
    for tau in [0.05,0.5,5.0] {for a in [1.0,100.0] {for d in [0.0,1.0] {for capacity in [0.01,1.0] {
        for evap in [0.0,1.0,100.0] {for initial_film in [0.0,1.0] {for factor in [0.0,1.0] {for steps in [128,512,2048] {
            let r=Rates {feed:1.0/tau,outlet:1.0/tau,a:a/tau,d:d/tau,capacity,evap:evap/tau};
            let h=Heat {feed:500.0,wall:500.0,conductance:C/2.0,heater:factor*C*50.0};
            let initial=State {gas:1.0,bound:0.0,film:initial_film,collected:0.0};
            let mut s=initial;let mut l=0.0;let mut t=500.0;let mut q=[0.0;9];let mut lm=[0.0;4];
            let dt=5.0*tau/steps as f64;
            for _ in 0..steps {
                let (next,new_l,new_t,delta)=step(s,l,t,r,h,dt)?;
                for i in 0..9 {q[i]+=delta[i];}
                for (i,v) in [dt*TORQUE,dt*2.0*new_l,dt*r.outlet*new_l,dt*r.a*new_l].iter().enumerate() {lm[i]+=v;}
                s=next;l=new_l;t=new_t;
            }
            let e0=energy(initial,0.0,500.0)?;let e1=energy(s,l,t)?;
            let residual=e1-e0-q[0]+q[1]+q[2]+q[3]+q[4]+q[5]-q[6]-q[7];
            let scale=e0.abs()+e1.abs()+q[..8].iter().map(|x|x.abs()).sum::<f64>();
            let atoms=(s.gas+s.bound+s.film+s.collected-6.0-initial_film).abs()/(6.0+initial_film);
            let momentum=(l-lm[0]+lm[1..].iter().sum::<f64>()).abs()/lm.iter().map(|x|x.abs()).sum::<f64>();
            print!("{tau},{a},{d},{capacity},{evap},{initial_film},{factor},{steps}");
            for v in [s.gas,s.bound,s.film,s.collected,omega(s.gas,l)?,t] {print!(",{v:.15e}");}
            for v in q {print!(",{v:.15e}");}
            println!(",{atoms:.15e},{momentum:.15e},{:.15e},{:.15e}",residual.abs()/scale,q[5]/q[0]);
        }}}}
    }}}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn rates()->Rates {Rates {feed:0.0,outlet:0.0,a:0.0,d:0.0,capacity:1.0,evap:0.0}}
    fn state()->State {State {gas:1.0,bound:0.0,film:0.0,collected:0.0}}
    fn heat()->Heat {Heat {feed:500.0,wall:500.0,conductance:0.0,heater:0.0}}
    #[test] fn closed_heating_is_exact() {
        let mut h=heat();h.heater=C*100.0;
        let (_,_,t,_)=step(state(),0.0,500.0,rates(),h,0.1).unwrap();
        assert!((t-510.0).abs()<1e-10);
    }
    #[test] fn closed_equilibrium_stays_at_wall_temperature() {
        let mut h=heat();h.conductance=C;
        let (_,_,t,_)=step(state(),0.0,500.0,rates(),h,0.1).unwrap();
        assert!((t-500.0).abs()<1e-10);
    }
    #[test] fn cold_feed_cools_and_mixing_heats() {
        let mut r=rates();r.feed=1.0;let mut h=heat();h.feed=100.0;
        let (_,_,cold,q)=step(state(),0.0,500.0,r,h,0.1).unwrap();
        let (_,_,hot,rotating)=step(state(),I0*1e5,500.0,r,h,0.1).unwrap();
        assert!(cold<500.0&&hot>cold&&rotating[8]>q[8]);
    }
    #[test] fn surface_return_uses_wall_temperature() {
        let mut r=rates();r.d=1.0;let mut s=state();s.bound=1.0;
        let mut h=heat();h.wall=1000.0;
        let (next,_,t,q)=step(s,0.0,500.0,r,h,0.1).unwrap();
        let expected=(C*500.0+C*1000.0*(1.0-next.bound)+q[8])/(C*next.gas);
        assert!((t-expected).abs()<1e-9&&t>500.0);
    }
    #[test] fn temperature_is_not_capped() {
        let mut h=heat();h.heater=C*1e8;
        assert!(step(state(),0.0,500.0,rates(),h,1.0).unwrap().2>1e7);
    }
    #[test] fn invalid_thermal_domains_fail() {
        assert!(step(state(),0.0,0.0,rates(),heat(),0.1).is_err());
        let mut h=heat();h.conductance=-C;
        assert!(step(state(),0.0,500.0,rates(),h,0.1).is_err());
        h=heat();h.heater=f64::NAN;
        assert!(step(state(),0.0,500.0,rates(),h,0.1).is_err());
    }
    #[test] fn total_energy_closes_without_heating_numerical_loss() {
        let r=Rates {feed:2.0,outlet:2.0,a:200.0,d:2.0,capacity:0.01,evap:2.0};
        let old=state();let l=I0*8500.0;
        let (s,nl,t,q)=step(old,l,500.0,r,heat(),0.03).unwrap();
        let residual=energy(s,nl,t).unwrap()-energy(old,l,500.0).unwrap()-q[0]+q[1]+q[2]+q[3]+q[4]+q[5]-q[6]-q[7];
        assert!(residual.abs()/EV<1e-10&&q[5]>0.0);
    }
}
