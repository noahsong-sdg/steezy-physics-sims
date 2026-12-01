//! Conditional product and electrical accounts using the existing neutral solver.
#[allow(dead_code)]
#[path="coupled.rs"] mod coupled;
use coupled::{Config,Ledger};
const KB:f64=1.380649e-23;
const U:f64=1.66053906892e-27;
const X:f64=0.0759;
fn inventory()->f64 {10.0*std::f64::consts::PI*0.12_f64.powi(2)*0.8/(KB*500.0)}
fn electrical(c:Config,sigma:f64)->(f64,f64) {
    let current=c.torque*inventory()/(0.5*0.12_f64.powi(2)*(1.0-0.3_f64.powi(2))/2.0);
    let resistance=(1.0_f64/0.3).ln()/(2.0*std::f64::consts::PI*0.8*sigma);
    (current,current*current*resistance)
}
struct ResultRow {values:Vec<f64>}
fn run(c:Config,sigma:f64)->Result<ResultRow,String> {
    coupled::validate(c)?;
    if !sigma.is_finite()||sigma<=0.0 {return Err("Conductivity must be finite and positive.".into());}
    let mut state=coupled::initial(c);let initial_energy=coupled::energy(c,&state);let initial_l=state.l;
    let mut sum=Ledger::default();let dt=c.duration/c.steps as f64;
    for _ in 0..c.steps {
        let (next,d)=coupled::step(c,&state,dt)?;state=next;
        for j in 0..2 {sum.product[j]+=d.product[j];sum.tails[j]+=d.tails[j];}
        sum.drive_l+=d.drive_l;sum.feed_l+=d.feed_l;sum.out_l+=d.out_l;sum.drag_l+=d.drag_l;
        sum.drive_w+=d.drive_w;sum.feed_e+=d.feed_e;sum.out_e+=d.out_e;sum.drag_e+=d.drag_e;
        sum.bath+=d.bath;sum.numerical+=d.numerical;
    }
    let rates:[f64;2]=std::array::from_fn(|j|c.sink*state.mass[j][..c.cells/2].iter().sum::<f64>());
    let product=sum.product.iter().sum::<f64>();let rate=rates.iter().sum::<f64>();
    let species_error=(0..2).map(|j| {
        let available=(1.0+c.feed*c.duration)*if j==0 {X}else{1.0-X};
        coupled::relative(state.mass[j].iter().sum::<f64>()+sum.product[j]+sum.tails[j]-available,available)
    }).fold(0.0_f64,f64::max);
    let momentum_error=coupled::relative(state.l-initial_l-sum.drive_l-sum.feed_l+sum.out_l+sum.drag_l,
        initial_l.abs()+sum.drive_l.abs()+sum.feed_l.abs()+sum.out_l.abs()+sum.drag_l.abs());
    let energy_error=coupled::relative(coupled::energy(c,&state)-initial_energy-sum.drive_w-sum.feed_e+sum.out_e+sum.drag_e-sum.bath+sum.numerical,
        initial_energy.abs()+sum.drive_w.abs()+sum.feed_e.abs()+sum.out_e.abs()+sum.drag_e.abs()+sum.bath.abs()+sum.numerical);
    let n=inventory();let (current,ohmic)=electrical(c,sigma);
    let account_j=sum.drive_w*n+ohmic*c.duration;
    Ok(ResultRow {values:vec![c.gas_t,c.diffusivity,c.drag,c.torque*n,sigma,c.duration,
        state.l/coupled::inertia(c,&state),sum.product[0]/product,
        sum.product[0]/((1.0+c.feed*c.duration)*X),rates[0]/rate,rates[0]/(c.feed*X),
        product*n/c.duration,rate*n,
        n*U*(sum.product[0]*c.masses[0]+sum.product[1]*c.masses[1])/c.duration,
        n*U*(rates[0]*c.masses[0]+rates[1]*c.masses[1]),current,ohmic,
        sum.drive_w*n/c.duration,sum.bath*n/c.duration,account_j/(sum.product[0]*n),
        species_error,momentum_error,energy_error,coupled::relative(sum.numerical,sum.drive_w.abs()),
        sum.product[0]*n,sum.product[1]*n,state.mass.iter().flatten().sum::<f64>()*n,
        sum.drive_l*n,sum.out_l*n,sum.drag_l*n,state.l*n,sum.numerical*n]})
}
fn scenario(cells:usize,steps:usize,tau:f64,name:&str)->(Config,f64) {
    let mut c=coupled::config(cells,steps,tau);let mut sigma=1.0;
    match name {
        "torque-half"=>c.torque*=0.5,"torque-double"=>c.torque*=2.0,
        "drag-half"=>c.drag*=0.5,"drag-double"=>c.drag*=2.0,
        "diffusion-half"=>c.diffusivity*=0.5,"diffusion-double"=>c.diffusivity*=2.0,
        "temperature-400"=>{c.gas_t=400.0;c.feed_t=400.0;},
        "temperature-600"=>{c.gas_t=600.0;c.feed_t=600.0;},
        "conductivity-half"=>sigma=0.5,"conductivity-double"=>sigma=2.0,
        "baseline"=>(),_=>panic!("Undeclared scenario"),
    }
    (c,sigma)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared study takes no arguments.".into());}
    println!("case,tau_s,cells,steps,temperature_k,diffusivity_m2_s,drag_hz,torque_nm,conductivity_s_m,duration_s,omega_rad_s,integrated_purity,available_light_recovery,endpoint_purity,endpoint_feed_light_recovery,average_product_atoms_s,endpoint_product_atoms_s,average_product_kg_s,endpoint_product_kg_s,current_a,ohmic_w,average_drive_w,average_bath_into_gas_w,account_j_per_collected_light_atom,species_error,momentum_error,energy_error,numerical_fraction,product_light_atoms,product_heavy_atoms,remaining_atoms,drive_angular_impulse,outlet_angular_impulse,drag_angular_impulse,final_angular_momentum,numerical_loss_j");
    for tau in [0.05,0.5,5.0] {for name in ["baseline","torque-half","torque-double","drag-half","drag-double","diffusion-half","diffusion-double","temperature-400","temperature-600","conductivity-half","conductivity-double"] {
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            let (c,sigma)=scenario(cells,steps,tau,name);let row=run(c,sigma)?;
            print!("{name},{tau},{cells},{steps}");for value in row.values {print!(",{value:.15e}");}println!();
        }
    }}Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn current_and_resistance_follow_the_declared_geometry() {
        let c=coupled::config(16,128,0.5);let (i,p)=electrical(c,1.0);
        assert!((i*0.5*0.0144*0.91/2.0-c.torque*inventory()).abs()<1e-16);
        assert_eq!(electrical(c,0.5).1,2.0*p);assert_eq!(electrical(c,2.0).1,p/2.0);
    }
    #[test] fn integrated_product_definitions_close_the_inventory() {
        let mut c=coupled::config(16,128,0.5);c.torque=0.0;let r=run(c,1.0).unwrap().values;
        assert!((r[7]-X).abs()<1e-12);assert!((r[9]-X).abs()<1e-12);
        assert!((r[8]-5.0/12.0).abs()<1e-12);assert!((r[10]-0.5).abs()<1e-12);
        assert!(coupled::relative(2.0*(r[24]+r[25])+r[26]-6.0*inventory(),6.0*inventory())<1e-12);
        assert_eq!(r[19],0.0);
    }
    #[test] fn invalid_diffusion_is_rejected() {
        for d in [-1.0,f64::NAN] {let mut c=coupled::config(16,128,0.5);c.diffusivity=d;assert!(run(c,1.0).is_err());}
    }
}
