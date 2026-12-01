//! Restricted stationary charge balance and optimistic electron-energy ceiling.
#[allow(dead_code)]
#[path="lithium_rates.rs"]
mod rates;
const E:f64=1.602176634e-19;
const U:f64=1.66053906892e-27;
const ME:f64=9.1093837139e-31;
const N0:f64=10./(1.380649e-23*500.);
const L:f64=0.8;
fn volume()->f64 {std::f64::consts::PI*0.12_f64.powi(2)*L}
fn current0()->f64 {
    let moment=(0.0759*6.+0.9241*7.)*U*0.12_f64.powi(2)/2.;
    2.*moment*8500.*N0*volume()/(0.5*(0.12_f64.powi(2)-0.036_f64.powi(2))/2.)
}
fn root(mut residual:impl FnMut(f64)->Result<f64,String>)->Result<Option<f64>,String> {
    let (mut a,mut b)=(0.5,20.);
    let (mut fa,fb)=(residual(a)?,residual(b)?);
    if !fa.is_finite()||!fb.is_finite() {return Err("Nonfinite bracket residual.".into());}
    if fa==0. {return Ok(Some(a));}if fb==0. {return Ok(Some(b));}
    if fa.signum()==fb.signum() {return Ok(None);}
    for _ in 0..80 {
        let t=(a+b)/2.;let f=residual(t)?;
        if !f.is_finite() {return Err("Nonfinite root residual.".into());}
        if f.abs()<1e-12 {return Ok(Some(t));}
        if f.signum()==fa.signum() {a=t;fa=f;}else{b=t;}
    }
    Err("Stationary bracket did not converge.".into())
}
fn ceiling(power:f64,frequency:f64,cost:f64)->Result<(f64,f64),String> {
    if [power,frequency,cost].iter().any(|v|!v.is_finite()||*v<=0.) {return Err("Use positive finite power, loss, and cost.".into());}
    let ni=power/(E*frequency*cost);
    Ok((ni,ni/(N0*volume()+ni)))
}
fn solve(multiplier:f64,sigma:f64,factor:f64,mass:f64,h:f64,n:usize,upper:f64)->Result<Option<Vec<f64>>,String> {
    if [multiplier,sigma,factor,mass,h].iter().any(|v|!v.is_finite()||*v<=0.)||h>1. {
        return Err("Use positive finite inputs and a depleted-edge ratio at most one.".into());
    }
    let speed=|te:f64|(E*te/(mass*U)).sqrt();
    let rate=|te:f64|rates::scaled_lithium_rates(te,upper,n).map(|v|factor*v[0]).map_err(str::to_string);
    let Some(te)=root(|t|Ok((N0*rate(t)?/(2.*h*speed(t)/L)).ln()))? else{return Ok(None);};
    let k=rate(te)?;let frequency=2.*h*speed(te)/L;
    let drop=0.5*te*(mass*U/(2.*std::f64::consts::PI*ME)).ln();
    if drop<=0. {return Err("The declared sheath must repel electrons.".into());}
    let cost=5.391719+2.*te+drop;
    let power=(multiplier*current0()).powi(2)*(1.0_f64/0.3).ln()/(2.*std::f64::consts::PI*L*sigma);
    let (ni,f)=ceiling(power,frequency,cost)?;
    Ok(Some(vec![te,k,1./frequency,f,power,cost,(N0*k/frequency-1.).abs(),(E*ni*frequency*cost/power-1.).abs()]))
}
fn main()->Result<(),String> {
    println!("current_multiplier,sigma_s_m,rate_factor,mass_u,edge_ratio,intervals,upper_ev,branch,te_ev,rate_m3_s,lifetime_s,ion_fraction_ceiling,ohmic_w,cost_ev,number_residual,energy_residual");
    for m in [1.,64.] {for sigma in [0.5,1.,2.] {for factor in [0.5,1.,2.] {for mass in [6.,7.] {for h in [0.001,0.01,0.1,0.3,1.] {
        for (n,upper) in [(512,2000.),(1024,1000.),(1024,2000.)] {
            print!("{m},{sigma},{factor},{mass},{h},{n},{upper},");
            match solve(m,sigma,factor,mass,h,n,upper)? {
                Some(values)=>{print!("bracketed");for v in values {print!(",{v:.17e}");}},
                None=>print!("unbracketed,,,,,,,,"),
            }println!();
        }
    }}}}}Ok(())
}
#[cfg(test)]mod tests {
    use super::*;
    #[test]fn analytic_particle_balance_has_known_root() {
        let t=root(|x|Ok((x.powf(1.5)/8.).ln())).unwrap().unwrap();
        assert!((t/4.-1.).abs()<1e-12);
        assert_eq!(root(|x|Ok(x+1.)).unwrap(),None);
        assert_eq!(root(|x|Ok(x-0.5)).unwrap(),Some(0.5));
        assert!(root(|_|Ok(f64::NAN)).is_err());
    }
    #[test]fn power_sets_ion_odds_not_fraction_linearly() {
        let (ni,a)=ceiling(1.,100.,8.).unwrap();let (nj,b)=ceiling(4.,100.,8.).unwrap();
        assert_eq!(nj,4.*ni);
        assert!(((b/(1.-b))/(a/(1.-a))-4.).abs()<1e-12);
        assert!((E*ni*100.*8.-1.).abs()<1e-14);
    }
    #[test]fn input_boundaries_are_explicit() {
        for v in [0.,-1.,f64::NAN,f64::INFINITY] {
            assert!(solve(v,1.,1.,7.,1.,512,2000.).is_err());
            assert!(ceiling(1.,v,8.).is_err());
        }
        assert!(solve(1.,1.,1.,7.,1.01,512,2000.).is_err());
        assert!(solve(1.,1.,1.,7.,1.,3,2000.).is_err());
    }
}
