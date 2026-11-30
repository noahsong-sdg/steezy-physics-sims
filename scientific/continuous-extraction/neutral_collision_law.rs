//! Conditional VSS models with identical fitted viscosity.
const K: f64 = 1.380649e-23;
const MASS: f64 = 7.0 * 1.66053906660e-27;
const OMEGA: f64 = 0.863;
// Derived from the declared viscosity fit and Gamma(4.5-omega).
const ISOTROPIC_SIGMA_REF: f64 = 1.145768138822692e-18;
fn angular(alpha: f64) -> Result<(f64, f64), String> {
    if !alpha.is_finite() || alpha <= 0.0 {return Err("Alpha must be finite and positive.".into());}
    Ok((2.0/(alpha+1.0), 4.0*alpha/((alpha+1.0)*(alpha+2.0))))
}
fn cosine(alpha: f64, u: f64) -> Result<f64,String> {
    angular(alpha)?;
    if !u.is_finite() || !(0.0..=1.0).contains(&u) {return Err("Uniform sample must be in [0,1].".into());}
    Ok(2.0*u.powf(1.0/alpha)-1.0)
}
fn rate(speed: f64, alpha: f64) -> Result<f64,String> {
    let (_,a2)=angular(alpha)?;
    if !speed.is_finite() || speed<=0.0 {return Err("Relative speed must be finite and positive.".into());}
    let energy=MASS*speed*speed/4.0;
    Ok(ISOTROPIC_SIGMA_REF*(2.0/3.0)/a2*(energy/(K*500.0)).powf(0.5-OMEGA)*speed)
}
fn row(t: f64,alpha: f64)->Result<[f64;5],String> {
    if !t.is_finite() || !(100.0..=3000.0).contains(&t) {return Err("Temperature must be in [100,3000] K.".into());}
    let (a1,a2)=angular(alpha)?;
    let speed=(4.0*K*t/MASS).sqrt();
    Ok([a1,a2,rate(speed,alpha)?/speed,rate(speed,alpha)?,3.14e-8*t.powf(OMEGA)])
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This campaign takes no arguments.".into());}
    println!("temperature_k,alpha,momentum_weight,viscosity_weight,sigma_m2,rate_m3_s,viscosity_pa_s");
    for t in [100.0,500.0,1000.0,3000.0] {for alpha in [1.0,1.5,2.0] {
        let r=row(t,alpha)?;
        println!("{t},{alpha},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",r[0],r[1],r[2],r[3],r[4]);
    }}
    Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn isotropic_law_and_endpoints() {
        assert_eq!(cosine(1.0,0.0).unwrap(),-1.0);
        assert_eq!(cosine(1.0,0.5).unwrap(),0.0);
        assert_eq!(cosine(1.0,1.0).unwrap(),1.0);
    }
    #[test] fn rate_has_declared_speed_power() {
        for alpha in [1.0,1.5,2.0] {
            assert!((rate(200.0,alpha).unwrap()/rate(100.0,alpha).unwrap()/2.0_f64.powf(2.0-2.0*OMEGA)-1.0).abs()<1e-13);
        }
    }
    #[test] fn angular_moments_match_midpoint_sampling() {
        let n=65536;
        for alpha in [1.0,1.5,2.0] {
            let mut sum=[0.0;2];
            for i in 0..n {
                let c=cosine(alpha,(i as f64+0.5)/n as f64).unwrap();
                sum[0]+=(1.0-c)/n as f64;sum[1]+=(1.0-c*c)/n as f64;
            }
            let (a,b)=angular(alpha).unwrap();
            // The square-root endpoint at alpha=2 limits midpoint convergence.
            assert!((sum[0]-a).abs()<1e-7);assert!((sum[1]-b).abs()<1e-7);
        }
    }
    #[test] fn invalid_inputs_fail() {
        for x in [0.0,-1.0,f64::NAN,f64::INFINITY] {
            assert!(angular(x).is_err());assert!(rate(x,1.0).is_err());
        }
        for t in [99.0,3001.0,f64::NAN] {assert!(row(t,1.0).is_err());}
        for u in [-0.1,1.1,f64::NAN] {assert!(cosine(1.0,u).is_err());}
    }
}
