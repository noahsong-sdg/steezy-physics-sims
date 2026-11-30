//! Assumed-Maxwellian rate reference. No electron-energy or chemistry closure.
#[allow(dead_code)]
#[path = "lithium_ionization.rs"]
mod ionization;
const ELECTRON_MASS: f64 = 9.1093837139e-31;
const EV_J: f64 = 1.602176634e-19;

fn simpson(f: impl Fn(f64)->f64, a:f64, b:f64, n:usize)->Result<f64,&'static str> {
    if n<2 || n%2!=0 || !a.is_finite() || !b.is_finite() || a<0.0 || b<=a {
        return Err("Use finite ordered nonnegative bounds and a positive even interval count.");
    }
    let h=(b-a)/n as f64;
    let mut sum=f(a)+f(b);
    for i in 1..n { sum+=if i%2==0 {2.0} else {4.0} *f(a+i as f64*h); }
    let result=sum*h/3.0;
    if !result.is_finite() { return Err("Nonfinite integral."); }
    Ok(result)
}

/// E and temperature use eV; sigma uses m²; the resulting rate uses m³/s.
fn rate(sigma:impl Fn(f64)->f64, temperature:f64, a:f64,b:f64,n:usize)->Result<f64,&'static str> {
    if !temperature.is_finite() || temperature<=0.0 { return Err("Use a finite positive electron temperature in eV."); }
    let integral=simpson(|energy|sigma(energy)*energy*(-energy/temperature).exp(),a,b,n)?;
    let value=(8.0*EV_J/(std::f64::consts::PI*ELECTRON_MASS)).sqrt()/temperature.powf(1.5)*integral;
    if !value.is_finite() || value<0.0 {return Err("Rate is outside the finite nonnegative domain.");}
    Ok(value)
}

fn lithium_rates(temperature:f64,upper:f64,n:usize)->Result<[f64;3],&'static str> {
    let mut values=[0.0;3];
    for (a,b) in [(5.393,10.0),(10.0,64.9),(64.9,upper)] {
        for shell in 0..2 {
            let value=rate(|energy|ionization::cross_sections(energy).unwrap()[shell],temperature,a,b,n)?;
            values[shell]+=value;
            if a==5.393 && shell==0 {values[2]=value;}
        }
    }
    Ok(values)
}

/// Resolve the thermal energy scale above each threshold without changing the fit.
fn scaled_rate(sigma:impl Fn(f64)->f64,temperature:f64,threshold:f64,upper:f64,n:usize)->Result<f64,&'static str> {
    if !temperature.is_finite() || temperature<=0.0 || !threshold.is_finite() || threshold<0.0 || !upper.is_finite() || upper<=threshold {
        return Err("Use positive temperature and finite ordered threshold/upper energies.");
    }
    let xmax=(upper-threshold)/temperature;
    if !xmax.is_finite() {return Err("Scaled energy range is nonfinite.");}
    let mut points=vec![0.0];
    for x in [1.0,5.0,20.0,50.0] {if x<xmax {points.push(x);}}
    points.push(xmax);
    let mut integral=0.0;
    for bounds in points.windows(2) {
        integral+=simpson(|x| {
            let energy=threshold+temperature*x;
            sigma(energy)*energy*(-x).exp()*temperature
        },bounds[0],bounds[1],n)?;
    }
    let value=(8.0*EV_J/(std::f64::consts::PI*ELECTRON_MASS)).sqrt()/temperature.powf(1.5)*(-threshold/temperature).exp()*integral;
    if !value.is_finite() || value<0.0 || (integral>0.0 && value==0.0) {
        return Err("Positive rate is outside the representable domain.");
    }
    Ok(value)
}

pub(crate) fn scaled_lithium_rates(temperature:f64,upper:f64,n:usize)->Result<[f64;3],&'static str> {
    let valence=|energy|ionization::cross_sections(energy).unwrap()[0];
    Ok([scaled_rate(valence,temperature,5.393,upper,n)?,
        scaled_rate(|energy|ionization::cross_sections(energy).unwrap()[1],temperature,64.9,upper,n)?,
        scaled_rate(valence,temperature,5.393,10.0,n)?])
}

fn main()->Result<(),String> {
    let args=std::env::args().skip(1).collect::<Vec<_>>();
    let scaled=match args.as_slice() {
        []=>false,
        [flag] if flag=="--scaled"=>true,
        _=>return Err("Use no argument for the retained uniform grid, or --scaled.".into()),
    };
    println!("temperature_ev,upper_ev,intervals_per_segment,rate_2s_m3_s,rate_1s_m3_s,rate_2s_below_10ev_m3_s");
    for temperature in [0.5,1.0,2.0,5.0,10.0,20.0,50.0] {
        for upper in [1000.0,2000.0] {
            for n in [256,512,1024] {
                let values=if scaled {scaled_lithium_rates(temperature,upper,n)} else {lithium_rates(temperature,upper,n)}.map_err(str::to_string)?;
                println!("{temperature},{upper},{n},{:.12e},{:.12e},{:.12e}",values[0],values[1],values[2]);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cubic_polynomials_integrate_exactly() {
        for power in 0..=3 {
            let expected=(3.0_f64.powi(power+1)-1.0)/(power+1) as f64;
            assert!((simpson(|x|x.powi(power),1.0,3.0,8).unwrap()-expected).abs()<1e-12);
        }
    }
    #[test]
    fn constant_cross_section_has_the_correct_speed_normalization() {
        let t=5.0;let a=2.0;let b=100.0;let sigma=2e-20;
        let expected=sigma*(8.0*EV_J*t/(std::f64::consts::PI*ELECTRON_MASS)).sqrt()*((1.0+a/t)*(-a/t).exp()-(1.0+b/t)*(-b/t).exp());
        let actual=rate(|_|sigma,t,a,b,4096).unwrap();
        assert!((actual/expected-1.0).abs()<1e-10);
    }
    #[test]
    fn scaled_low_temperature_inner_shell_matches_analytic_integral() {
        for temperature in [0.5,1.0,5.0,50.0] {
            let threshold=64.9;let upper=2000.0;let sigma=2e-20;
            let expected=sigma*(8.0*EV_J*temperature/(std::f64::consts::PI*ELECTRON_MASS)).sqrt()*
                ((1.0+threshold/temperature)*(-threshold/temperature).exp()-(1.0+upper/temperature)*(-upper/temperature).exp());
            let actual=scaled_rate(|_|sigma,temperature,threshold,upper,1024).unwrap();
            assert!((actual/expected-1.0).abs()<1e-9);
        }
        let uniform=rate(|_|2e-20,0.5,64.9,2000.0,1024).unwrap();
        let scaled=scaled_rate(|_|2e-20,0.5,64.9,2000.0,1024).unwrap();
        assert!((uniform/scaled-1.0).abs()>0.01);
    }
    #[test]
    fn scaled_domain_and_underflow_are_explicit() {
        assert!(scaled_rate(|_|1.0,1.0,2.0,1.0,8).is_err());
        assert!(scaled_rate(|_|1.0,0.001,64.9,2000.0,8).is_err());
        assert!(scaled_rate(|_|1.0,1.0,0.0,2.0,3).is_err());
    }
    #[test]
    fn invalid_quadrature_and_temperature_are_rejected() {
        for n in [0,1,3] {assert!(simpson(|x|x,0.0,1.0,n).is_err());}
        for temperature in [0.0,-1.0,f64::NAN,f64::INFINITY] {assert!(rate(|_|1.0,temperature,0.0,1.0,8).is_err());}
        assert!(simpson(|_|f64::NAN,0.0,1.0,8).is_err());
    }
}
