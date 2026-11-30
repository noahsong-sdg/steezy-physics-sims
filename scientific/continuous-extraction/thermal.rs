//! Open neutral temperature evolution with explicit heater and wall exchange.
#[allow(dead_code)]
#[path="coupled.rs"]
mod coupled;
use coupled::{Config,State,Ledger};
const KB:f64=1.380649e-23;
const C0:f64=1.5*KB;
const X:f64=0.0759;
#[derive(Clone,Copy)]
struct Heat {heater:f64,conductance:f64,wall:f64,drag_fraction:f64,root_tolerance:f64}
struct Output {temperature:f64,omega:f64,purity:f64,recovery:f64,rate:f64,
    species_error:f64,momentum_error:f64,energy_error:f64,numerical_fraction:f64,
    heater:f64,cooling:f64,drive:f64,drag_return:f64,drag_export:f64,peak_t:f64,
    integrated_purity:f64,average_mass:f64}
fn step(c:Config,old:&State,old_t:f64,heat:Heat,dt:f64)->Result<(State,Ledger,f64,f64),String> {
    let capacity=C0*coupled::total(old);
    let scale=capacity*old_t+dt*(heat.heater+heat.conductance*heat.wall);
    let evaluate=|temperature:f64|->Result<(State,Ledger,f64),String> {
        let mut trial=c;trial.gas_t=temperature;
        let (state,ledger)=coupled::step(trial,old,dt)?;
        let residual=ledger.bath+capacity*(temperature-old_t)
            -dt*(heat.heater-heat.conductance*(temperature-heat.wall))-heat.drag_fraction*ledger.drag_e;
        Ok((state,ledger,residual))
    };
    let mut low=old_t/2.0;let mut high=old_t*2.0;
    let mut left=evaluate(low)?;let mut right=evaluate(high)?;
    for _ in 0..64 {
        if left.2<=0.0&&right.2>=0.0 {break;}
        if left.2>0.0 {low/=2.0;left=evaluate(low)?;}
        if right.2<0.0 {high*=2.0;right=evaluate(high)?;}
    }
    if left.2>0.0||right.2<0.0||!left.2.is_finite()||!right.2.is_finite() {
        return Err("No finite positive temperature bracket.".into());
    }
    let mut f_low=left.2;let mut f_high=right.2;let mut side=0;
    for _ in 0..80 {
        let mut temperature=(low*f_high-high*f_low)/(f_high-f_low);
        if !temperature.is_finite()||temperature<=low||temperature>=high {temperature=(low+high)/2.0;}
        let (state,ledger,residual)=evaluate(temperature)?;
        if coupled::relative(residual,scale)<=heat.root_tolerance {
            return Ok((state,ledger,temperature,dt*heat.conductance*(temperature-heat.wall)));
        }
        if residual>0.0 {
            high=temperature;f_high=residual;if side==1 {f_low*=0.5;}side=1;
        }else{
            low=temperature;f_low=residual;if side == -1 {f_high*=0.5;}side = -1;
        }
    }
    Err("Temperature endpoint did not converge.".into())
}
fn run(c:Config,heat:Heat)->Result<Output,String> {
    coupled::validate(c)?;
    if !heat.heater.is_finite()||heat.heater<0.0||!heat.conductance.is_finite()||heat.conductance<0.0
        ||!heat.root_tolerance.is_finite()||heat.root_tolerance<=0.||heat.root_tolerance>1e-10
        ||!heat.drag_fraction.is_finite()||!(0.0..=1.0).contains(&heat.drag_fraction)
        ||!heat.wall.is_finite()||heat.wall<=0.0||!c.gas_t.is_finite()||c.gas_t<=0.0 {
        return Err("Heat inputs must be finite and within their physical domains.".into());
    }
    let mut state=coupled::initial(c);let mut temperature=c.gas_t;
    let e0=coupled::energy(c,&state);let l0=state.l;let mut led=Ledger::default();
    let dt=c.duration/c.steps as f64;let mut cooling=0.0;let mut peak_t=temperature;
    for _ in 0..c.steps {
        let (next,delta,new_t,removed)=step(c,&state,temperature,heat,dt)?;
        state=next;temperature=new_t;cooling+=removed;peak_t=peak_t.max(temperature);
        for j in 0..2 {led.product[j]+=delta.product[j];led.tails[j]+=delta.tails[j];}
        led.drive_l+=delta.drive_l;led.feed_l+=delta.feed_l;led.out_l+=delta.out_l;led.drag_l+=delta.drag_l;
        led.drive_w+=delta.drive_w;led.feed_e+=delta.feed_e;led.out_e+=delta.out_e;led.drag_e+=delta.drag_e;
        led.numerical+=delta.numerical;
    }
    let species_error=(0..2).map(|j| {
        let available=(1.0+c.feed*c.duration)*if j==0 {X}else{1.0-X};
        coupled::relative(state.mass[j].iter().sum::<f64>()+led.product[j]+led.tails[j]-available,available)
    }).fold(0.0_f64,f64::max);
    let momentum_error=coupled::relative(state.l-l0-led.drive_l-led.feed_l+led.out_l+led.drag_l,
        l0.abs()+led.drive_l.abs()+led.feed_l.abs()+led.out_l.abs()+led.drag_l.abs());
    let heater=heat.heater*c.duration;let mut endpoint=c;endpoint.gas_t=temperature;
    let returned=heat.drag_fraction*led.drag_e;
    let energy_error=coupled::relative(coupled::energy(endpoint,&state)-e0-led.drive_w-led.feed_e+led.out_e+led.drag_e-returned-heater+cooling+led.numerical,
        e0.abs()+led.drive_w.abs()+led.feed_e.abs()+led.out_e.abs()+led.drag_e.abs()+heater+cooling.abs()+led.numerical);
    let rates=[c.sink*state.mass[0][..c.cells/2].iter().sum::<f64>(),c.sink*state.mass[1][..c.cells/2].iter().sum::<f64>()];
    Ok(Output {temperature,omega:state.l/coupled::inertia(c,&state),purity:rates[0]/(rates[0]+rates[1]),
        recovery:led.product[0]/((1.0+c.feed*c.duration)*X),rate:rates[0]+rates[1],species_error,momentum_error,energy_error,
        numerical_fraction:coupled::relative(led.numerical,led.drive_w.abs()),heater,cooling,drive:led.drive_w,drag_return:returned,drag_export:led.drag_e-returned,peak_t,
        integrated_purity:led.product[0]/(led.product[0]+led.product[1]),
        average_mass:(6.*led.product[0]+7.*led.product[1])*1.66053906892e-27/c.duration})
}
pub(crate) fn current_case(cells:usize,steps:usize,multiplier:f64,fraction:f64,conductance_w_k:f64)->Result<Vec<f64>,String> {
    if !multiplier.is_finite()||multiplier<=0. {return Err("Use a positive finite current multiplier.".into());}
    let mut c=coupled::config(cells,steps,0.5);c.torque*=multiplier;
    let n=10.*std::f64::consts::PI*0.0144*0.8/(KB*500.);
    let r=run(c,Heat {heater:0.,conductance:conductance_w_k/n,wall:500.,drag_fraction:fraction,root_tolerance:1e-12})?;
    Ok(vec![r.temperature,r.peak_t,r.omega,r.integrated_purity,r.recovery,n*r.average_mass,
        n*r.drive/c.duration,n*r.drag_return/c.duration,n*r.drag_export/c.duration,n*r.cooling/c.duration,
        r.species_error,r.momentum_error,r.energy_error,r.numerical_fraction])
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared reference takes no arguments.".into());}
    println!("tau_s,heater_factor,cells,steps,temperature_k,omega_rad_s,instant_purity,light_recovery,product_rate,species_error,momentum_error,energy_error,numerical_fraction,heater_j,cooling_j,drive_j");
    for tau in [0.05,0.5,5.0] {for heater in [0.0,1.0] {
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            let r=run(coupled::config(cells,steps,tau),Heat {heater:heater*C0*50.0,conductance:C0/2.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14})?;
            println!("{tau},{heater},{cells},{steps},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",
                r.temperature,r.omega,r.purity,r.recovery,r.rate,r.species_error,r.momentum_error,r.energy_error,r.numerical_fraction,r.heater,r.cooling,r.drive);
        }
    }}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn no_drive_uniform_thermal_equilibrium_is_preserved() {
        let mut c=coupled::config(16,128,0.5);c.torque=0.0;
        let r=run(c,Heat {heater:0.0,conductance:C0/2.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14}).unwrap();
        assert!((r.temperature-500.0).abs()<1e-10);assert_eq!(r.omega,0.0);
        assert!((r.purity-X).abs()<1e-12&&r.energy_error<1e-10);
    }
    #[test] fn closed_heating_has_analytic_temperature() {
        let mut c=coupled::config(16,128,0.5);c.feed=0.0;c.sink=0.0;c.drag=0.0;c.torque=0.0;
        let r=run(c,Heat {heater:C0*50.0,conductance:0.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14}).unwrap();
        assert!((r.temperature-(500.0+50.0*c.duration)).abs()<1e-8);
        assert!(r.energy_error<1e-10);
    }
    #[test] fn colder_feed_cools_the_open_inventory() {
        let mut c=coupled::config(16,128,0.5);c.torque=0.0;c.feed_t=300.0;
        let r=run(c,Heat {heater:0.0,conductance:0.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14}).unwrap();
        let exact=300.0+200.0*(1.0+c.duration/(c.steps as f64*c.tau)).powi(-(c.steps as i32));
        assert!((r.temperature-exact).abs()<1e-8&&r.energy_error<1e-10);
    }
    #[test] fn invalid_base_configuration_is_rejected() {
        let mut c=coupled::config(16,0,0.5);
        let heat=Heat {heater:0.0,conductance:0.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14};
        assert!(run(c,heat).is_err());c.steps=128;c.cells=15;
        assert!(run(c,heat).is_err());c.cells=16;c.feed = -1.0;
        assert!(run(c,heat).is_err());
    }
    #[test] fn invalid_heat_inputs_are_rejected() {
        for heat in [Heat {heater:-1.0,conductance:0.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14},
            Heat {heater:0.0,conductance:-1.0,wall:500.0,drag_fraction:0.0,root_tolerance:1e-14},Heat {heater:0.0,conductance:0.0,wall:f64::NAN,drag_fraction:0.0,root_tolerance:1e-14}] {
            assert!(run(coupled::config(16,128,0.5),heat).is_err());
        }
    }
    #[test] fn closed_drag_conversion_preserves_total_energy() {
        let mut c=coupled::config(16,128,0.5);c.feed=0.;c.sink=0.;c.torque=0.;c.initial_omega=8500.;c.diffusivity=0.;
        let full=run(c,Heat {heater:0.,conductance:0.,wall:500.,drag_fraction:1.,root_tolerance:1e-14}).unwrap();
        assert_eq!(full.drag_export,0.);assert!(full.drag_return>0.&&full.energy_error<1e-10);
        let before=coupled::energy(c,&coupled::initial(c));
        assert!(full.drag_return<before);
        let none=run(c,Heat {heater:0.,conductance:0.,wall:500.,drag_fraction:0.,root_tolerance:1e-14}).unwrap();
        assert_eq!(none.drag_return,0.);assert!(none.drag_export>0.);
        assert!(full.temperature>none.temperature);
        let dt=c.duration/c.steps as f64;let decay=1./(1.+dt*c.drag);
        let inertia=coupled::inertia(c,&coupled::initial(c));
        let expected=dt*c.drag*inertia*c.initial_omega.powi(2)*decay.powi(2)
            *(1.-decay.powi(2*c.steps as i32))/(1.-decay.powi(2));
        assert!((full.drag_return/expected-1.).abs()<1e-10);
        assert!((full.temperature/(500.+expected/C0)-1.).abs()<1e-10);
    }
    #[test] fn invalid_drag_partition_is_rejected() {
        for fraction in [-0.1,1.1,f64::NAN] {assert!(current_case(16,128,1.,fraction,1.).is_err());}
    }
}
