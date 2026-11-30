//! First-hit survival and kinetic energy in a collisionless absorbing cylinder.
use std::f64::consts::PI;
struct Moments {survival:f64,energy:f64}
fn overlap(distance:f64)->f64 {
    if distance>=2.0 {return 0.0;}
    (2.0*(distance/2.0).acos()-distance*(4.0-distance*distance).sqrt()/2.0)/PI
}
fn moments(q:f64,ell:f64,points:usize)->Result<Moments,String> {
    if !q.is_finite()||q<0.0||!ell.is_finite()||ell<=0.0||points==0 {
        return Err("Time must be finite and nonnegative; aspect ratio and midpoint count must be positive.".into());
    }
    if q==0.0 {return Ok(Moments {survival:1.0,energy:1.5});}
    let radial_limit=(2.0/q).min(12.0);let axial_limit=(ell/q).min(12.0);
    let dr=radial_limit/points as f64;let dz=axial_limit/points as f64;
    let (mut sr,mut mr,mut sz,mut mz)=(0.0,0.0,0.0,0.0);
    for i in 0..points {
        let u=(i as f64+0.5)*dr;
        let radial=u*(-u*u/2.0).exp()*overlap(q*u)*dr;
        sr+=radial;mr+=u*u*radial;
        let v=(i as f64+0.5)*dz;
        let axial=(2.0/PI).sqrt()*(-v*v/2.0).exp()*(1.0-v*q/ell)*dz;
        sz+=axial;mz+=v*v*axial;
    }
    Ok(Moments {survival:sr*sz,energy:(mr*sz+sr*mz)/2.0})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("aspect_ratio,time_scaled,midpoints,survival,surviving_energy_per_initial_kt,maxwellian_survival");
    for ell in [1.0,20.0/3.0] {for q in [0.0,0.01,0.1,0.5,1.0,2.0,5.0,10.0,100.0] {for points in [128,512,2048] {
        let m=moments(q,ell,points)?;
        let reference=(-(2.0+2.0/ell)*q/(2.0*PI).sqrt()).exp();
        println!("{ell},{q},{points},{:.15e},{:.15e},{reference:.15e}",m.survival,m.energy);
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn disk_overlap_has_the_required_geometric_limits() {
        assert_eq!(overlap(0.0),1.0);assert_eq!(overlap(2.0),0.0);assert_eq!(overlap(3.0),0.0);
        assert!(overlap(0.5)>overlap(1.0));
    }
    #[test] fn initial_distribution_has_three_thermal_degrees_of_freedom() {
        let m=moments(0.0,20.0/3.0,128).unwrap();assert_eq!(m.survival,1.0);assert_eq!(m.energy,1.5);
    }
    #[test] fn initial_loss_slope_and_crossing_energy_match_local_wall_moments() {
        for ell in [1.0,20.0/3.0] {
            let a=moments(0.0001,ell,8192).unwrap();let b=moments(0.0002,ell,8192).unwrap();
            let slope=(b.survival-a.survival)/0.0001;
            let expected=-(2.0+2.0/ell)/(2.0*PI).sqrt();
            assert!((slope/expected-1.0).abs()<0.005);
            assert!(((b.energy-a.energy)/(b.survival-a.survival)/2.0-1.0).abs()<0.005);
        }
    }
    #[test] fn survivors_lose_the_initial_maxwellian_mean_energy() {
        for ell in [1.0,20.0/3.0] {
            let m=moments(2.0,ell,2048).unwrap();assert!(m.energy/m.survival<1.0);
        }
    }
    #[test] fn invalid_inputs_fail() {
        for q in [-1.0,f64::NAN,f64::INFINITY] {assert!(moments(q,1.0,128).is_err());}
        for ell in [0.0,-1.0,f64::NAN] {assert!(moments(1.0,ell,128).is_err());}
        assert!(moments(1.0,1.0,0).is_err());
    }
}
