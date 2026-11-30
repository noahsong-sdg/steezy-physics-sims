//! Outer-wall capture and conditional ion power demands for the process study.
#[allow(dead_code)] #[path="coupled.rs"] mod coupled;
#[allow(dead_code)] #[path="outlet_regions.rs"] mod outlets;
#[allow(dead_code)] #[path="reference.rs"] mod transport;
use coupled::{Config,State,Ledger};
const K:f64=1.380649e-23;
const U:f64=1.66053906892e-27;
const R2:f64=0.0144;
const X:f64=0.0759;
const FRACTION:f64=0.01/0.99;
const NU:f64=1e4;
const ION_J:f64=5.391719*1.602176634e-19;
struct WallStep {state:State,ledger:Ledger,captured:[f64;2],angular:f64,energy:f64}
fn step(c:Config,old:&State,dt:f64,kappa:f64)->Result<WallStep,String> {
    if !kappa.is_finite()||kappa<0.0 {return Err("Capture must be finite and nonnegative.".into());}
    if kappa==0.0 {
        let (state,ledger)=coupled::step(c,old,dt)?;
        return Ok(WallStep {state,ledger,captured:[0.;2],angular:0.,energy:0.});
    }
    if c.diffusivity!=0.02 {return Err("The reused wall resistance requires diffusivity 0.02 m2/s.".into());}
    let old_i=coupled::inertia(c,old);let old_omega=old.l/old_i;
    let feed_i=c.feed*(X*c.masses[0]+(1.-X)*c.masses[1])*U*R2/2.;
    let target=old.l+dt*c.torque+dt*feed_i*c.feed_omega;
    let sign=if target<0. {-1.}else{1.};
    let evaluate=|speed:f64|->Result<(State,[f64;2],f64,f64),String> {
        let mut mass=[Vec::new(),Vec::new()];let mut captured=[0.;2];
        for j in 0..2 {
            let beta=c.masses[j]*U*speed*speed*R2/(2.*K*c.gas_t);
            let wall=outlets::wall_coefficient(beta,kappa,c.cells);
            mass[j]=transport::radial_boundary_step(&old.mass[j],beta,4.*c.diffusivity/R2,dt,
                c.feed*if j==0 {X}else{1.-X},c.sink,0.,wall)?;
            captured[j]=dt*wall*mass[j][c.cells-1];
        }
        let captured_i=(0..2).map(|j|captured[j]*c.masses[j]*U*R2).sum::<f64>();
        let mut state=State {mass,l:0.};let inertia=coupled::inertia(c,&state);
        state.l=sign*speed*inertia;
        let residual=speed*(inertia*(1.+dt*(c.sink+c.drag))+captured_i)-target.abs();
        Ok((state,captured,captured_i,residual))
    };
    let mut low=0.;let mut high=(target.abs()/old_i).max(1.);
    for _ in 0..64 {if evaluate(high)?.3>=0. {break;}high*=2.;}
    if evaluate(high)?.3<0. {return Err("No wall-momentum bracket.".into());}
    let mut chosen=evaluate(0.)?;
    for _ in 0..80 {
        if target==0. {break;}
        chosen=evaluate((low+high)/2.)?;
        if coupled::relative(chosen.3,target.abs())<1e-12 {break;}
        if chosen.3>0. {high=(low+high)/2.;}else{low=(low+high)/2.;}
    }
    if coupled::relative(chosen.3,target.abs())>=1e-12 {return Err("Wall momentum did not converge.".into());}
    let (state,captured,captured_i,_)=chosen;
    let new_i=coupled::inertia(c,&state);let omega=state.l/new_i;
    let mut ledger=Ledger::default();
    for j in 0..2 {
        ledger.product[j]=dt*c.sink*state.mass[j][..c.cells/2].iter().sum::<f64>();
        ledger.tails[j]=dt*c.sink*state.mass[j][c.cells/2..].iter().sum::<f64>();
    }
    ledger.drive_l=dt*c.torque;ledger.feed_l=dt*feed_i*c.feed_omega;
    ledger.out_l=dt*c.sink*state.l;ledger.drag_l=dt*c.drag*state.l;
    ledger.drive_w=dt*c.torque*omega;
    ledger.feed_e=dt*(1.5*K*c.feed_t*c.feed+0.5*feed_i*c.feed_omega.powi(2));
    ledger.out_e=dt*c.sink*coupled::energy(c,&state);ledger.drag_e=dt*c.drag*omega*state.l;
    let radial_i=new_i-old_i-dt*feed_i+dt*c.sink*new_i+captured_i;
    ledger.bath=dt*c.feed*1.5*K*(c.gas_t-c.feed_t)-0.5*omega.powi(2)*radial_i
        -0.5*dt*feed_i*(omega-c.feed_omega).powi(2);
    ledger.numerical=0.5*old_i*(omega-old_omega).powi(2);
    let energy=1.5*K*c.gas_t*captured.iter().sum::<f64>()+0.5*captured_i*omega.powi(2);
    Ok(WallStep {state,ledger,captured,angular:captured_i*omega,energy})
}
fn run(c:Config,strength:f64)->Result<Vec<f64>,String> {
    coupled::validate(c)?;
    let mut state=coupled::initial(c);let e0=coupled::energy(c,&state);let l0=state.l;
    let mut product=[0.;2];let mut tails=[0.;2];let mut wall=[0.;2];
    let (mut drive_l,mut out_l,mut drag_l,mut wall_l)=(0.,0.,0.,0.);
    let (mut drive_e,mut feed_e,mut out_e,mut drag_e,mut wall_e,mut bath,mut numerical)=(0.,0.,0.,0.,0.,0.,0.);
    let (mut slip,mut ion_seconds,mut max_slip)=(0.,0.,0.0_f64);
    let dt=c.duration/c.steps as f64;
    for _ in 0..c.steps {
        let delta=step(c,&state,dt,strength/c.tau)?;state=delta.state;let d=delta.ledger;
        for j in 0..2 {product[j]+=d.product[j];tails[j]+=d.tails[j];wall[j]+=delta.captured[j];}
        drive_l+=d.drive_l;out_l+=d.out_l;drag_l+=d.drag_l;wall_l+=delta.angular;
        drive_e+=d.drive_w;feed_e+=d.feed_e;out_e+=d.out_e;drag_e+=d.drag_e;
        wall_e+=delta.energy;bath+=d.bath;numerical+=d.numerical;
        let gamma=coupled::inertia(c,&state)*FRACTION*NU;
        slip+=dt*c.torque.powi(2)/gamma;ion_seconds+=dt*coupled::total(&state)*FRACTION;
        max_slip=max_slip.max((c.torque/gamma).abs());
    }
    let available=1.+c.feed*c.duration;
    let species=(0..2).map(|j| {
        let expected=available*if j==0 {X}else{1.-X};
        coupled::relative(state.mass[j].iter().sum::<f64>()+product[j]+tails[j]+wall[j]-expected,expected)
    }).fold(0.0_f64,f64::max);
    let momentum=coupled::relative(state.l-l0-drive_l+out_l+drag_l+wall_l,drive_l.abs());
    let energy=coupled::relative(coupled::energy(c,&state)-e0-drive_e-feed_e+out_e+drag_e+wall_e-bath+numerical,
        e0+drive_e.abs()+feed_e+out_e+drag_e+wall_e+bath.abs()+numerical);
    let n=10.*std::f64::consts::PI*R2*0.8/(K*500.);
    let current=c.torque*n/(0.5*R2*0.91/2.);
    let ohmic=current.powi(2)*(1.0_f64/0.3).ln()/(2.*std::f64::consts::PI*0.8);
    Ok(vec![product[0]/product.iter().sum::<f64>(),product[0]/(available*X),
        n*U*(c.masses[0]*product[0]+c.masses[1]*product[1])/c.duration,wall.iter().sum::<f64>()/available,
        wall[0]/(available*X),state.l/coupled::inertia(c,&state),n*drive_e/c.duration,
        n*slip/c.duration,ohmic,n*ion_seconds*ION_J/c.duration,max_slip,
        n*bath/c.duration,n*wall_e/c.duration,species,momentum,energy,
        coupled::relative(numerical,drive_e.abs()),coupled::total(&state)])
}
pub(crate) fn current_case(cells:usize,steps:usize,tau:f64,strength:f64,multiplier:f64)->Result<Vec<f64>,String> {
    if !multiplier.is_finite()||multiplier<=0. {
        return Err("Current multiplier must be finite and positive.".into());
    }
    let mut c=coupled::config(cells,steps,tau);
    c.torque*=multiplier;
    run(c,strength)
}
fn main()->Result<(),String> {
    println!("tau_s,wall_strength,cells,steps,purity,recovery,product_kg_s,wall_available_fraction,wall_light_fraction,omega_rad_s,neutral_drive_w,slip_w,ohmic_w,ion_floor_w_at_1s,max_slip_rad_s,bath_into_gas_w,wall_export_w,species_error,momentum_error,energy_error,numerical_fraction,remaining_inventory");
    for tau in [0.05,0.5,5.] {for wall in [0.,0.1,1.,10.] {
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            print!("{tau},{wall},{cells},{steps}");for v in run(coupled::config(cells,steps,tau),wall)? {print!(",{v:.15e}");}println!();
        }
    }}Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn zero_capture_preserves_the_original_step_exactly() {
        let c=coupled::config(16,128,0.5);let old=coupled::initial(c);
        let (expected,_)=coupled::step(c,&old,0.01).unwrap();let actual=step(c,&old,0.01,0.).unwrap();
        assert_eq!(actual.state.mass,expected.mass);assert_eq!(actual.state.l,expected.l);
    }
    #[test] fn wall_controls_close_all_balances() {
        for mode in [0,1,2] {
            let mut c=coupled::config(16,128,0.5);
            if mode==0 {c.torque=0.;}if mode==1 {c.masses=[6.,6.];}if mode==2 {c.torque = -c.torque;}
            let r=run(c,1.).unwrap();assert!(r[13]<1e-10&&r[14]<1e-10&&r[15]<1e-10);
            if mode<2 {assert!((r[0]-X).abs()<1e-12);}
        }
    }
    #[test] fn closed_capture_conserves_atoms_momentum_and_energy() {
        let mut c=coupled::config(16,128,0.5);c.feed=0.;c.sink=0.;c.torque=0.;c.initial_omega=8500.;
        let old=coupled::initial(c);let delta=step(c,&old,0.01,1.).unwrap();
        for j in 0..2 {assert!((delta.state.mass[j].iter().sum::<f64>()+delta.captured[j]-old.mass[j].iter().sum::<f64>()).abs()<1e-12);}
        assert!(coupled::relative(delta.state.l-old.l+delta.ledger.drag_l+delta.angular,old.l.abs())<1e-10);
        let residual=coupled::energy(c,&delta.state)-coupled::energy(c,&old)+delta.energy+delta.ledger.drag_e-delta.ledger.bath+delta.ledger.numerical;
        assert!(coupled::relative(residual,coupled::energy(c,&old))<1e-10);
    }
    #[test] fn reversed_drive_preserves_capture_and_product() {
        let c=coupled::config(16,128,0.5);let a=run(c,1.).unwrap();let mut reverse=c;reverse.torque = -c.torque;
        let b=run(reverse,1.).unwrap();for i in [0,1,2,3,4,6,7,8,9] {assert_eq!(a[i],b[i]);}assert_eq!(a[5],-b[5]);
    }
    #[test] fn negative_capture_is_rejected() {
        let c=coupled::config(16,128,0.5);assert!(step(c,&coupled::initial(c),0.01,-1.).is_err());
    }
    #[test] fn current_control_preserves_baseline_and_changes_product() {
        let c=coupled::config(16,128,0.5);
        assert_eq!(current_case(16,128,0.5,1.,1.).unwrap(),run(c,1.).unwrap());
        let a=current_case(16,128,0.5,1.,0.5).unwrap();
        let b=current_case(16,128,0.5,1.,2.).unwrap();
        assert!(b[0]>a[0]&&b[5]>a[5]);
        assert!((b[8]/a[8]-16.).abs()<1e-12);
        for bad in [0.,-1.,f64::NAN,f64::INFINITY] {assert!(current_case(16,128,0.5,1.,bad).is_err());}
    }
}
