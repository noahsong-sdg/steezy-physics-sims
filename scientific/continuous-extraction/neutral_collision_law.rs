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
pub(crate) fn cosine(alpha: f64, u: f64) -> Result<f64,String> {
    angular(alpha)?;
    if !u.is_finite() || !(0.0..=1.0).contains(&u) {return Err("Uniform sample must be in [0,1].".into());}
    Ok(2.0*u.powf(1.0/alpha)-1.0)
}

/// Equal-mass elastic scattering for the conditional VSS angular law.
pub(crate) fn scatter(v1: [f64;3], v2: [f64;3], alpha: f64, u: f64, w: f64)
    -> Result<([f64;3],[f64;3]),String> {
    if !v1.iter().chain(&v2).all(|x|x.is_finite()) {return Err("Velocities must be finite.".into());}
    let g=std::array::from_fn::<_,3,_>(|i|v1[i]-v2[i]);
    let rotated=rotate_relative(g,alpha,u,w)?;
    if g==[0.;3] {return Ok((v1,v2));}
    let center=std::array::from_fn::<_,3,_>(|i|v1[i]/2.0+v2[i]/2.0);
    let out1=std::array::from_fn(|i|center[i]+rotated[i]/2.0);
    let out2=std::array::from_fn(|i|center[i]-rotated[i]/2.0);
    if !out1.iter().chain(&out2).all(|x|x.is_finite()) {return Err("Scattered velocity is outside the finite range.".into());}
    Ok((out1,out2))
}

fn rotate_relative(g:[f64;3],alpha:f64,u:f64,w:f64)->Result<[f64;3],String>{
    let c=cosine(alpha,u)?;
    if !g.iter().all(|x|x.is_finite()) || !w.is_finite() || !(0.0..=1.0).contains(&w) {
        return Err("Velocities must be finite; azimuth sample must be in [0,1].".into());
    }
    let speed=g[0].hypot(g[1]).hypot(g[2]);
    if !speed.is_finite() {return Err("Relative speed is outside the finite range.".into());}
    if speed==0.0 {return Ok(g);}
    let d=g.map(|x|x/speed);
    let axis=(0..3).min_by(|&i,&j|d[i].abs().total_cmp(&d[j].abs())).unwrap();
    let mut unit=[0.0;3];unit[axis]=1.0;
    let cross=|a:[f64;3],b:[f64;3]|[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    let transverse=cross(d,unit);
    let norm=transverse[0].hypot(transverse[1]).hypot(transverse[2]);
    let e1=transverse.map(|x|x/norm);let e2=cross(d,e1);
    let sine=((1.0-c)*(1.0+c)).sqrt();
    let phi=std::f64::consts::TAU*w;
    let rotated=std::array::from_fn::<_,3,_>(|i|speed*(c*d[i]+sine*(e1[i]*phi.cos()+e2[i]*phi.sin())));
    Ok(rotated)
}

/// Unequal-mass elastic kinematics; the angular law remains a study input.
pub(crate) fn scatter_mass(v1:[f64;3],v2:[f64;3],m1:f64,m2:f64,alpha:f64,u:f64,w:f64)
 ->Result<([f64;3],[f64;3]),String>{
 if [m1,m2].iter().any(|m|!m.is_finite()||*m<=0.) || !v1.iter().chain(&v2).all(|v|v.is_finite()){
  return Err("Masses must be finite and positive; velocities must be finite.".into());
 }
 let scale=m1.max(m2);let a=m1/scale;let b=m2/scale;let f1=a/(a+b);let f2=b/(a+b);
 if f1==0.||f2==0.{return Err("Mass ratio is outside the representable domain.".into());}
 let g=std::array::from_fn::<_,3,_>(|i|v1[i]-v2[i]);let rotated=rotate_relative(g,alpha,u,w)?;
 let first=std::array::from_fn(|i|v1[i]+f2*(rotated[i]-g[i]));
 let second=std::array::from_fn(|i|v2[i]-f1*(rotated[i]-g[i]));
 if !first.iter().chain(&second).all(|v|v.is_finite()){return Err("Scattered velocity is outside the finite range.".into());}
 Ok((first,second))
}

pub(crate) fn rate(speed: f64, alpha: f64) -> Result<f64,String> {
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

#[cfg(test)] mod elastic_tests {
    use super::*;
    #[test] fn zero_relative_speed_preserves_both_velocities() {
        let v=[12.0,-7.0,3.0];assert_eq!(scatter(v,v,2.0,0.4,0.2).unwrap(),(v,v));
    }
    #[test] fn invalid_samples_fail_even_at_zero_relative_speed() {
        for (a,u,w) in [(0.0,0.5,0.5),(1.0,-0.1,0.5),(1.0,0.5,f64::NAN),(1.0,0.5,1.1)] {
            assert!(scatter([0.0;3],[0.0;3],a,u,w).is_err());
        }
        assert!(scatter([f64::NAN,0.0,0.0],[0.0;3],1.0,0.5,0.5).is_err());
    }
    #[test] fn momentum_and_energy_survive_axes_and_generic_directions() {
        for v in [[1.0,0.0,0.0],[0.0,1.0,0.0],[0.0,0.0,1.0],[1.0,2.0,3.0]] {
            for a in [1.0,1.5,2.0] {for u in [0.0,0.3,1.0] {
                let (x,y)=scatter(v,[0.0;3],a,u,0.7).unwrap();
                for i in 0..3 {assert!((x[i]+y[i]-v[i]).abs()<1e-13);}
                let energy:f64=x.iter().chain(&y).map(|z|z*z).sum();
                assert!((energy-v.iter().map(|z|z*z).sum::<f64>()).abs()<1e-12);
            }}
        }
    }
    #[test] fn common_drift_does_not_change_relative_scattering() {
        let v1=[1.0,2.0,3.0];let v2=[-4.0,0.0,1.0];let drift=[100.0,-50.0,20.0];
        let (x,y)=scatter(v1,v2,1.5,0.4,0.7).unwrap();
        let shifted=|v:[f64;3]|std::array::from_fn(|i|v[i]+drift[i]);
        let (sx,sy)=scatter(shifted(v1),shifted(v2),1.5,0.4,0.7).unwrap();
        for i in 0..3 {assert!((sx[i]-x[i]-drift[i]).abs()<1e-12);assert!((sy[i]-y[i]-drift[i]).abs()<1e-12);}
    }
}
