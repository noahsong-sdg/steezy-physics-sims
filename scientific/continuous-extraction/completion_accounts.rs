//! Conditional external-power account on the existing conservative neutral path.
#[allow(dead_code)] #[path="coupled.rs"] mod coupled;
use coupled::{config,initial,inertia,total,energy,relative,step};
const E:f64=1.602176634e-19;
const U:f64=1.66053906892e-27;
const KB:f64=1.380649e-23;
const X:f64=0.0759;
fn ports(q:f64,pe:f64,pn:f64,ps:f64)->[f64;4] {
    let extra=(pe-q).max(0.);let unused=(q-pe).max(0.);
    let input=pn+ps+q+extra;
    [extra,unused,input,relative(input-pn-ps-pe-unused,input)]
}
fn run(n:usize,steps:usize,tau:f64,mult:f64,te:f64,cost:f64)->Result<(),String> {
    let mut c=config(n,steps,tau);c.torque*=mult;
    let mut s=initial(c);let e0=energy(c,&s);
    let atoms=10.*std::f64::consts::PI*0.12_f64.powi(2)*0.8/(KB*500.);
    let torque=c.torque*atoms;
    let current=torque/(0.5*(0.12_f64.powi(2)-0.036_f64.powi(2))/2.);
    let q=current.powi(2)*(1.0_f64/0.3).ln()/(2.*std::f64::consts::PI*0.8);
    let lambda=2.*(E*te/(7.*U)).sqrt()/0.8;
    let dt=c.duration/steps as f64;
    let(mut product,mut tails)=([0.;2],[0.;2]);
    let(mut drive,mut feed,mut out,mut drag,mut bath,mut numerical)=(0.,0.,0.,0.,0.,0.);
    let(mut drive_l,mut out_l,mut drag_l)=(0.,0.,0.);
    let mut number_error=0.0_f64;
    for _ in 0..steps {
        let (next,d)=step(c,&s,dt)?;s=next;
        for j in 0..2 {product[j]+=d.product[j];tails[j]+=d.tails[j];}
        drive+=d.drive_w;feed+=d.feed_e;out+=d.out_e;drag+=d.drag_e;bath+=d.bath;numerical+=d.numerical;
        drive_l+=d.drive_l;out_l+=d.out_l;drag_l+=d.drag_l;
        number_error=number_error.max((total(&s)-1.).abs());
    }
    let species=(0..2).map(|j|relative(s.mass[j].iter().sum::<f64>()+product[j]+tails[j]
        -(1.+c.feed*c.duration)*if j==0 {X}else{1.-X},1.)).fold(0.0_f64,f64::max);
    let momentum=relative(s.l-drive_l+out_l+drag_l,drive_l);
    let err=relative(energy(c,&s)-e0-drive-feed+out+drag-bath+numerical,
        e0+drive.abs()+feed+out+drag+bath.abs()+numerical);
    let pn=atoms*drive/c.duration;
    for f in [1e-6,1e-4,0.01] {
        let ni=atoms*f/(1.-f);
        let gamma=ni*7.*U*0.12_f64.powi(2)/2.*1e4;
        let slip=torque/gamma;let ps=torque*slip;
        let pe=E*ni*lambda*cost;let p=ports(q,pe,pn,ps);
        let ionization=E*ni*lambda*5.391719;
        let values=[product[0]/(product[0]+product[1]),product[0]/((1.+c.feed*c.duration)*X),
            atoms*U*(6.*product[0]+7.*product[1])/c.duration,pn,ps,q,pe,p[0],p[1],p[2],
            ionization,pe-ionization,atoms*drag/c.duration,atoms*bath/c.duration,
            slip*0.12/(2.*KB*500./(7.*U)).sqrt(),slip*0.12/299792458.,
            species,momentum,err,number_error,p[3],s.l/inertia(c,&s)];
        if values.iter().any(|v|!v.is_finite()) {return Err("Nonfinite account.".into());}
        print!("{mult},{tau},{f},{n},{steps}");for v in values {print!(",{v:0.17e}");}println!();
    }Ok(())
}
fn main()->Result<(),String> {
    let a:Vec<String>=std::env::args().collect();
    if a.len()!=3 {return Err("Supply stationary temperature and electron-channel cost.".into());}
    let te:f64=a[1].parse().map_err(|_|"Invalid temperature.")?;
    let cost:f64=a[2].parse().map_err(|_|"Invalid cost.")?;
    if !te.is_finite()||te<=0.||!cost.is_finite()||cost<=5.391719 {return Err("Invalid stationary inputs.".into());}
    println!("current_multiplier,tau_s,ion_fraction,cells,steps,purity,recovery,product_kg_s,neutral_work_w,slip_w,ohmic_w,electron_channel_w,external_electron_w,unused_electron_w,total_input_w,ionization_export_w,electron_wall_w,neutral_drag_w,bath_into_gas_w,slip_over_thermal,slip_over_c,species_error,momentum_error,energy_error,number_error,port_error,omega_rad_s");
    for mult in [1.,4.] {for tau in [0.5,5.] {for (n,steps) in [(32,2048),(64,4096),(128,8192)] {
        run(n,steps,tau,mult,te,cost)?;
    }}}Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn electron_supply_is_counted_once() {
        assert_eq!(&ports(2.,5.,3.,7.)[..3],&[3.,0.,15.]);
        assert_eq!(&ports(5.,2.,3.,7.)[..3],&[0.,3.,15.]);
        assert_eq!(ports(2.,5.,3.,7.)[3],0.);
    }
}
