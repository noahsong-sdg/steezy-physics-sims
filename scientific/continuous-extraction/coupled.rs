//! Open neutral angular momentum with an explicit isothermal bath ledger.
#[allow(dead_code)]
#[path="reference.rs"]
mod reference;
const KB:f64=1.380649e-23;
const U:f64=1.66053906892e-27;
const R2:f64=0.0144;
const T:f64=500.0;
const X:f64=0.0759;

#[derive(Clone,Copy)]
pub(crate) struct Config {
    pub(crate) cells:usize,pub(crate) steps:usize,pub(crate) tau:f64,pub(crate) duration:f64,
    pub(crate) feed:f64,pub(crate) sink:f64,pub(crate) drag:f64,pub(crate) torque:f64,
    pub(crate) feed_omega:f64,pub(crate) feed_t:f64,pub(crate) initial_omega:f64,
    pub(crate) gas_t:f64,pub(crate) masses:[f64;2],pub(crate) diffusivity:f64,
}
pub(crate) struct State {pub(crate) mass:[Vec<f64>;2],pub(crate) l:f64}
#[derive(Default)]
pub(crate) struct Ledger {
    pub(crate) product:[f64;2],pub(crate) tails:[f64;2],
    pub(crate) drive_l:f64,pub(crate) feed_l:f64,pub(crate) out_l:f64,pub(crate) drag_l:f64,
    pub(crate) drive_w:f64,pub(crate) feed_e:f64,pub(crate) out_e:f64,pub(crate) drag_e:f64,
    pub(crate) bath:f64,pub(crate) numerical:f64,
}
struct Output {omega:f64,purity:f64,recovery:f64,rate:f64,species_error:f64,
    momentum_error:f64,energy_error:f64,numerical_fraction:f64,bath:f64,drive:f64}
pub(crate) fn total(s:&State)->f64 {s.mass.iter().flatten().sum()}
pub(crate) fn inertia(c:Config,s:&State)->f64 {
    s.mass.iter().enumerate().map(|(j,values)|values.iter().enumerate()
        .map(|(i,n)|n*c.masses[j]*U*R2*(i as f64+0.5)/c.cells as f64).sum::<f64>()).sum()
}
fn feed_inertia(c:Config)->f64 {c.feed*(X*c.masses[0]+(1.0-X)*c.masses[1])*U*R2/2.0}
pub(crate) fn energy(c:Config,s:&State)->f64 {1.5*KB*c.gas_t*total(s)+s.l*s.l/(2.0*inertia(c,s))}
pub(crate) fn relative(error:f64,scale:f64)->f64 {
    if scale>0.0 {error.abs()/scale}else if error==0.0 {0.0}else{f64::INFINITY}
}
pub(crate) fn config(cells:usize,steps:usize,tau:f64)->Config {
    let uniform=(X*6.0+(1.0-X)*7.0)*U*R2/2.0;
    Config {cells,steps,tau,duration:5.0*tau,feed:1.0/tau,sink:1.0/tau,drag:2.0,
        torque:2.0*uniform*8500.0,feed_omega:0.0,feed_t:T,initial_omega:0.0,gas_t:T,masses:[6.0,7.0],diffusivity:0.02}
}
pub(crate) fn initial(c:Config)->State {
    let mut s=State {mass:[vec![X/c.cells as f64;c.cells],vec![(1.0-X)/c.cells as f64;c.cells]],l:0.0};
    s.l=inertia(c,&s)*c.initial_omega;s
}
pub(crate) fn step(c:Config,old:&State,dt:f64)->Result<(State,Ledger),String> {
    let old_i=inertia(c,old);let old_omega=old.l/old_i;
    let input_i=feed_inertia(c);let feed_l=dt*input_i*c.feed_omega;
    let l=(old.l+dt*c.torque+feed_l)/(1.0+dt*(c.sink+c.drag));
    let sign=if l<0.0 {-1.0}else{1.0};
    let next_mass=(0..2).map(|j| {
        let fraction=if j==0 {X}else{1.0-X};
        c.masses[j]*U*(old.mass[j].iter().sum::<f64>()+dt*c.feed*fraction)/(1.0+dt*c.sink)
    }).sum::<f64>();
    let min_i=next_mass*R2/(2.0*c.cells as f64);
    let mut low=0.0;let mut high=l.abs()/min_i;
    let evaluate=|speed:f64|->Result<State,String> {
        let mut mass=[Vec::new(),Vec::new()];
        for j in 0..2 {
            let beta=c.masses[j]*U*speed*speed*R2/(2.0*KB*c.gas_t);
            mass[j]=reference::radial_step(&old.mass[j],beta,4.0*c.diffusivity/R2,dt,
                c.feed*if j==0 {X}else{1.0-X},c.sink)?;
        }
        Ok(State {mass,l})
    };
    let mut next=evaluate(high)?;let mut chosen=high;
    for iteration in 0..65 {
        let residual=chosen*inertia(c,&next)-l.abs();
        if relative(residual,l.abs())<=1e-12 {break;}
        if iteration==64 {return Err("Endpoint rotation did not converge.".into());}
        if residual>0.0 {high=chosen;}else{low=chosen;}
        chosen=(low+high)/2.0;next=evaluate(chosen)?;
    }
    let new_i=inertia(c,&next);let omega=next.l/new_i;
    if relative(omega-sign*chosen,omega.abs())>2e-12 {return Err("Endpoint speed is inconsistent.".into());}
    let mut ledger=Ledger::default();
    for j in 0..2 {
        ledger.product[j]=dt*c.sink*next.mass[j][..c.cells/2].iter().sum::<f64>();
        ledger.tails[j]=dt*c.sink*next.mass[j][c.cells/2..].iter().sum::<f64>();
    }
    ledger.drive_l=dt*c.torque;ledger.feed_l=feed_l;
    ledger.out_l=dt*c.sink*next.l;ledger.drag_l=dt*c.drag*next.l;
    ledger.drive_w=dt*c.torque*omega;
    ledger.feed_e=dt*(1.5*KB*c.feed_t*c.feed+0.5*input_i*c.feed_omega*c.feed_omega);
    ledger.out_e=dt*c.sink*energy(c,&next);ledger.drag_e=dt*c.drag*omega*next.l;
    let radial_i=new_i-old_i-dt*input_i+dt*c.sink*new_i;
    ledger.bath=dt*c.feed*1.5*KB*(c.gas_t-c.feed_t)-0.5*omega*omega*radial_i
        -0.5*dt*input_i*(omega-c.feed_omega).powi(2);
    ledger.numerical=0.5*old_i*(omega-old_omega).powi(2);
    Ok((next,ledger))
}
pub(crate) fn validate(c:Config)->Result<(),String> {
    if c.cells<2||c.cells%2!=0||c.steps==0||!c.tau.is_finite()||c.tau<=0.0
        ||!c.duration.is_finite()||c.duration<=0.0||c.masses.iter().any(|v|!v.is_finite()||*v<=0.0)
        ||[c.feed,c.sink,c.drag,c.diffusivity].iter().any(|v|!v.is_finite()||*v<0.0)
        ||[c.torque,c.feed_omega,c.initial_omega].iter().any(|v|!v.is_finite())
        ||!c.feed_t.is_finite()||c.feed_t<=0.0||!c.gas_t.is_finite()||c.gas_t<=0.0 {return Err("Invalid open momentum reference.".into());}
    Ok(())
}
fn run(c:Config)->Result<Output,String> {
    validate(c)?;
    let mut state=initial(c);let e0=energy(c,&state);let l0=state.l;
    let mut led=Ledger::default();let dt=c.duration/c.steps as f64;
    for _ in 0..c.steps {
        let (next,delta)=step(c,&state,dt)?;state=next;
        for j in 0..2 {led.product[j]+=delta.product[j];led.tails[j]+=delta.tails[j];}
        led.drive_l+=delta.drive_l;led.feed_l+=delta.feed_l;led.out_l+=delta.out_l;led.drag_l+=delta.drag_l;
        led.drive_w+=delta.drive_w;led.feed_e+=delta.feed_e;led.out_e+=delta.out_e;led.drag_e+=delta.drag_e;
        led.bath+=delta.bath;led.numerical+=delta.numerical;
    }
    let species_error=(0..2).map(|j| {
        let available=(1.0+c.feed*c.duration)*if j==0 {X}else{1.0-X};
        relative(state.mass[j].iter().sum::<f64>()+led.product[j]+led.tails[j]-available,available)
    }).fold(0.0_f64,f64::max);
    let momentum_error=relative(state.l-l0-led.drive_l-led.feed_l+led.out_l+led.drag_l,
        l0.abs()+led.drive_l.abs()+led.feed_l.abs()+led.out_l.abs()+led.drag_l.abs());
    let energy_error=relative(energy(c,&state)-e0-led.drive_w-led.feed_e+led.out_e+led.drag_e-led.bath+led.numerical,
        e0.abs()+led.drive_w.abs()+led.feed_e.abs()+led.out_e.abs()+led.drag_e.abs()+led.bath.abs()+led.numerical);
    let rates=[c.sink*state.mass[0][..c.cells/2].iter().sum::<f64>(),c.sink*state.mass[1][..c.cells/2].iter().sum::<f64>()];
    Ok(Output {omega:state.l/inertia(c,&state),purity:rates[0]/(rates[0]+rates[1]),
        recovery:led.product[0]/((1.0+c.feed*c.duration)*X),rate:rates[0]+rates[1],species_error,
        momentum_error,energy_error,numerical_fraction:relative(led.numerical,led.drive_w.abs()),bath:led.bath,drive:led.drive_w})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared reference takes no arguments.".into());}
    println!("tau_s,cells,steps,omega_rad_s,instant_purity,light_recovery,product_rate,species_error,momentum_error,energy_error,numerical_fraction,bath_j,drive_j");
    for tau in [0.05,0.5,5.0] {for cells in [32,64,128] {for steps in [512,1024,2048] {
        let r=run(config(cells,steps,tau))?;
        println!("{tau},{cells},{steps},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",
            r.omega,r.purity,r.recovery,r.rate,r.species_error,r.momentum_error,r.energy_error,r.numerical_fraction,r.bath,r.drive);
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn zero_drive_and_equal_masses_preserve_composition() {
        for equal in [false,true] {
            let mut c=config(16,128,0.5);if equal {c.masses=[6.0,6.0];}else{c.torque=0.0;}
            let r=run(c).unwrap();assert!((r.purity-X).abs()<1e-12);
            if !equal {assert_eq!(r.omega,0.0);}
            assert!(r.energy_error<1e-10&&r.momentum_error<1e-10&&r.species_error<1e-10);
        }
    }
    #[test] fn reversed_torque_reverses_rotation_only() {
        let c=config(16,128,0.5);let positive=run(c).unwrap();
        let mut reversed=c;reversed.torque = -c.torque;let negative=run(reversed).unwrap();
        assert_eq!(positive.omega,-negative.omega);assert_eq!(positive.purity,negative.purity);
        assert_eq!(positive.bath,negative.bath);assert_eq!(positive.drive,negative.drive);
    }
    #[test] fn closed_drag_free_inventory_conserves_momentum_and_energy_ledger() {
        let mut c=config(16,128,0.5);c.feed=0.0;c.sink=0.0;c.drag=0.0;c.torque=0.0;c.initial_omega=8500.0;
        let old=initial(c);let (new,delta)=step(c,&old,0.01).unwrap();
        assert_eq!(new.l,old.l);assert_eq!(delta.product,[0.0;2]);
        let residual=energy(c,&new)-energy(c,&old)-delta.bath+delta.numerical;
        assert!(relative(residual,energy(c,&old))<1e-12);
        assert!(inertia(c,&new)>inertia(c,&old));
    }
    #[test] fn invalid_open_configuration_is_rejected() {
        let mut c=config(15,128,0.5);assert!(run(c).is_err());
        c.cells=16;c.feed=f64::NAN;assert!(run(c).is_err());
        c.feed=2.0;c.feed_t=0.0;assert!(run(c).is_err());
    }
    #[test] fn rotating_feed_carries_momentum_and_energy() {
        let mut c=config(16,128,0.5);c.feed_omega=4000.0;c.feed_t=300.0;c.drag=0.0;c.torque=0.0;
        let old=initial(c);let dt=0.01;let (new,delta)=step(c,&old,dt).unwrap();
        assert!(new.l>0.0&&delta.feed_e>0.0);
        assert!(relative(new.l-old.l-delta.feed_l+delta.out_l,delta.feed_l)<1e-12);
        assert!(relative(energy(c,&new)-energy(c,&old)-delta.feed_e+delta.out_e-delta.bath+delta.numerical,energy(c,&old))<1e-12);
    }
}
