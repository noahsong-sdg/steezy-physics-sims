//! Conditional end-wall charge and electron-energy requirement.
const E:f64=1.602176634e-19;
const ME:f64=9.1093837139e-31;
const U:f64=1.66053906892e-27;
const CHI:f64=5.391719;
fn neutral_inventory()->f64 {10.*std::f64::consts::PI*0.12_f64.powi(2)*0.8/(1.380649e-23*500.)}
fn current0()->f64 {
    let moment=(0.0759*6.+0.9241*7.)*U*0.12_f64.powi(2)/2.;
    2.*moment*8500.*neutral_inventory()/(0.5*(0.12_f64.powi(2)-0.036_f64.powi(2))/2.)
}
struct Account {current:f64,ohmic:f64,speed:f64,drop:f64,rate:f64,lifetime:Option<f64>,
    birth:f64,electron:f64,ion:f64,total:f64,required_lifetime:f64,max_edge:f64,one_second:f64}
fn account(multiplier:f64,te:f64,mass:f64,fraction:f64,edge:f64)->Result<Account,String> {
    if [multiplier,te,mass,fraction,edge].iter().any(|v|!v.is_finite())
        ||multiplier<=0.||te<=0.||mass<=0.||fraction<=0.||fraction>=1.||edge<0. {
        return Err("Use finite physical current, temperature, mass, charge fraction, and edge ratio.".into());
    }
    let ni=neutral_inventory()*fraction/(1.-fraction);
    let current=multiplier*current0();
    let ohmic=current.powi(2)*(1.0_f64/0.3).ln()/(2.*std::f64::consts::PI*0.8);
    let speed=(E*te/(mass*U)).sqrt();
    let drop=0.5*te*(mass*U/(2.*std::f64::consts::PI*ME)).ln();
    if drop<=0. {return Err("The assumed repelling sheath requires a positive potential drop.".into());}
    let frequency=edge*speed*2./0.8;
    let rate=ni*frequency;
    let birth=E*rate*CHI;
    let electron=E*rate*(2.*te+drop);
    let ion=E*rate*te/2.;
    let one_second=E*ni*(CHI+2.*te+drop);
    let required_lifetime=one_second/ohmic;
    Ok(Account {current,ohmic,speed,drop,rate,lifetime:if frequency>0. {Some(1./frequency)}else{None},
        birth,electron,ion,total:birth+electron+ion,required_lifetime,
        max_edge:0.8/(2.*speed*required_lifetime),one_second})
}
fn main()->Result<(),String> {
    println!("current_multiplier,te_ev,mass_u,ion_fraction,edge_ratio,current_a,ohmic_w,bohm_speed_m_s,sheath_drop_v,ion_loss_rate_s,ion_lifetime_s,birth_w,electron_removed_w,ion_entrance_w,total_wall_w,required_lifetime_s,max_edge_ratio,one_second_charge_electron_w");
    for m in [1.,64.] {for te in [1.,5.,20.] {for mass in [6.,7.] {for f in [0.005,0.01,0.02] {for h in [1e-4,1e-3,1e-2,1.] {
        let a=account(m,te,mass,f,h)?;
        print!("{m},{te},{mass},{f},{h}");
        for v in [a.current,a.ohmic,a.speed,a.drop,a.rate,a.lifetime.unwrap(),a.birth,a.electron,a.ion,a.total,a.required_lifetime,a.max_edge,a.one_second] {print!(",{v:.17e}");}
        println!();
    }}}}}Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn zero_loss_is_not_a_zero_lifetime() {
        let a=account(1.,1.,7.,0.01,0.).unwrap();
        assert_eq!(a.rate,0.);assert_eq!(a.total,0.);assert!(a.lifetime.is_none());
    }
    #[test] fn current_squared_supply_and_edge_scaled_loss() {
        let a=account(1.,5.,7.,0.01,0.001).unwrap();
        let b=account(2.,5.,7.,0.01,0.002).unwrap();
        assert_eq!(b.ohmic,4.*a.ohmic);assert_eq!(b.total,2.*a.total);
    }
    #[test] fn equality_boundary_and_no_double_sheath_energy() {
        let a=account(64.,1.,7.,0.01,0.01).unwrap();
        let b=account(64.,1.,7.,0.01,a.max_edge).unwrap();
        assert!(((b.birth+b.electron)/b.ohmic-1.).abs()<1e-14);
        assert!((a.total/(E*a.rate*(CHI+2.5+ a.drop))-1.).abs()<1e-14);
    }
    #[test] fn invalid_physical_inputs_are_rejected() {
        for value in [f64::NAN,f64::INFINITY,-1.,0.] {assert!(account(value,1.,7.,0.01,1.).is_err());}
        assert!(account(1.,1.,7.,1.,1.).is_err());assert!(account(1.,1.,7.,0.01,-1.).is_err());
    }
}
