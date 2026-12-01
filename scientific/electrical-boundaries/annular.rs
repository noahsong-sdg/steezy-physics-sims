//! Signed annular electrical power and Hall-force quadrature reference.
use std::f64::consts::PI;
const RI:f64=0.036;
const RO:f64=0.12;
const LENGTH:f64=0.8;
const E:f64=1.602176634e-19;
const ME:f64=9.1093837139e-31;

fn integrate(current:f64,omega:f64,b:f64,sigma0:f64,n:usize)->Result<[f64;6],String> {
    if [current,omega,b,sigma0].iter().any(|v|!v.is_finite()) || b<0. || sigma0<=0. || n<2 || n%2!=0 {
        return Err("Invalid annular parameters or Simpson interval count.".into());
    }
    let beta=E*b/(ME*1e10);let p=sigma0/(1.+beta*beta);let h=(RO-RI)/n as f64;
    let mut out=[0.;6];
    for i in 0..=n {
        let r=if i==n {RO} else {RI+i as f64*h};
        let jr=current/(2.*PI*r*LENGTH);let ep=jr/p;let er=ep-omega*r*b;
        let volume_per_dr=2.*PI*r*LENGTH;
        let torque_per_dr=-r*jr*b*volume_per_dr;
        let values=[er,jr*ep*volume_per_dr,torque_per_dr,omega*torque_per_dr,beta*jr*b,0.];
        let weight=if i==0 || i==n {1.} else if i%2==0 {2.} else {4.};
        for j in 0..5 {out[j]+=weight*h/3.*values[j];}
    }
    out[5]=current*out[0]-out[1]-out[3];
    if out.iter().any(|v|!v.is_finite()) {return Err("Nonfinite annular result.".into());}
    Ok(out)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("The declared annular campaign takes no arguments.".into());}
    println!("current_a,omega_rad_s,magnetic_t,sigma0_s_m,intervals,voltage_v,heat_w,torque_nm,mechanical_w,hall_pressure_pa,power_residual_w");
    for current in [-0.03,0.,0.03] {for omega in [-10000.,0.,10000.] {for b in [0.,0.05,0.5] {for sigma0 in [0.1,1.,10.] {for n in [32,128,512] {
        let v=integrate(current,omega,b,sigma0,n)?;
        println!("{current},{omega},{b},{sigma0},{n},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",v[0],v[1],v[2],v[3],v[4],v[5]);
    }}}}}
    Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn open_circuit_is_a_voltage_not_resistive_heat() {
        let v=integrate(0.,10000.,0.5,1.,128).unwrap();
        assert!((v[0]+10000.*0.5*(RO*RO-RI*RI)/2.).abs()<1e-12);
        assert_eq!(&v[1..],&[0.;5]);
    }
    #[test] fn generator_and_motor_keep_signed_power() {
        let generator=integrate(0.03,10000.,0.5,1.,512).unwrap();
        let motor=integrate(-0.03,10000.,0.5,1.,512).unwrap();
        assert!(generator[3]<0. && generator[0]*0.03<0. && generator[1]>0.);
        assert!(motor[3]>0. && motor[0]*(-0.03)>0. && motor[1]>0.);
        assert!(generator[5].abs()<1e-12 && motor[5].abs()<1e-12);
    }
    #[test] fn hall_pressure_reverses_with_current() {
        let a=integrate(0.03,0.,0.5,1.,128).unwrap();let z=integrate(-0.03,0.,0.5,1.,128).unwrap();
        assert!(a[4]>0.);assert_eq!(a[4],-z[4]);
        assert_eq!(integrate(0.03,0.,0.,1.,128).unwrap()[4],0.);
    }
    #[test] fn reject_invalid_domains() {
        assert!(integrate(1.,0.,0.,0.,2).is_err());assert!(integrate(1.,0.,-1.,1.,2).is_err());
        assert!(integrate(f64::NAN,0.,0.,1.,2).is_err());assert!(integrate(1.,0.,0.,1.,3).is_err());
    }
}
