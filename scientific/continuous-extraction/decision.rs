//! Integrated charge demand on retained prescribed neutral trajectories.
use std::{collections::BTreeMap,env,fs};
const G0:f64=0.01/0.99;
const CHI:f64=5.391719*1.602176634e-19;
const U:f64=1.66053906892e-27;
fn inventory()->f64 {10.*std::f64::consts::PI*0.0144*0.8/(1.380649e-23*500.)}
#[derive(Clone,Copy)]
struct Inputs {fraction:f64,collision:f64,conductivity:f64,lifetime:f64}
struct Account {growth:f64,stationary:f64,birth:f64,slip:f64,supply:f64,minimum_lifetime:f64}
fn account(floor:f64,remaining:f64,duration:f64,slip:f64,ohmic:f64,p:Inputs)->Result<Account,String> {
    if [floor,remaining,duration,slip,ohmic,p.fraction,p.collision,p.conductivity,p.lifetime].iter().any(|v|!v.is_finite())
        ||floor<=0.||remaining<0.||duration<=0.||slip<0.||ohmic<=0.||p.fraction<=0.||p.fraction>=1.
        ||p.collision<=0.||p.conductivity<=0.||p.lifetime<=0. {
        return Err("Use finite physical charge and power inputs.".into());
    }
    let g=p.fraction/(1.-p.fraction);
    let growth=CHI*inventory()*g*(remaining-1.)/duration;
    let numerator=floor*g/G0;
    let supply=ohmic/p.conductivity;
    if supply<=growth {return Err("No finite lifetime can supply the prescribed inventory growth.".into());}
    let stationary=numerator/p.lifetime;
    Ok(Account {growth,stationary,birth:growth+stationary,slip:slip*G0*1e4/(g*p.collision),supply,
        minimum_lifetime:numerator/(supply-growth)})
}
fn main()->Result<(),String> {
    let args:Vec<_>=env::args().collect();
    if args.len()!=2 {return Err("Supply the retained separator CSV path.".into());}
    let source=fs::read_to_string(&args[1]).map_err(|e|e.to_string())?;
    let mut lines=source.lines();let header:Vec<_>=lines.next().ok_or("Missing header")?.split(',').collect();
    println!("tau_s,wall_strength,cells,steps,fraction,collision_hz,conductivity_s_m,lifetime_s,inventory_change_w,stationary_w,birth_w,slip_w,supply_w,electron_gap_w,minimum_lifetime_s,production_only_possible,supply_not_excluded,partial_input_w,j_per_light_atom,purity,recovery,product_kg_s");
    for line in lines {
        let fields:Vec<_>=line.split(',').collect();if fields.len()!=header.len() {return Err("Stale CSV shape.".into());}
        let values:BTreeMap<_,_>=header.iter().zip(fields).map(|(key,value)|Ok((*key,value.parse::<f64>().map_err(|e|e.to_string())?))).collect::<Result<_,String>>()?;
        let get=|name:&str|values.get(name).copied().ok_or_else(||format!("Missing {name}"));
        for fraction in [0.005,0.01,0.02] {for collision in [5000.,10000.,20000.] {for conductivity in [0.5,1.,2.] {for lifetime in [0.01,0.1,1.] {
            let a=account(get("ion_floor_w_at_1s")?,get("remaining_inventory")?,5.*get("tau_s")?,get("slip_w")?,get("ohmic_w")?,Inputs {fraction,collision,conductivity,lifetime})?;
            let purity=get("purity")?;
            let light_rate=get("product_kg_s")?/(U*(6.*purity+7.*(1.-purity)))*purity;
            let partial=get("neutral_drive_w")?+a.slip+a.supply;
            let outputs=[get("tau_s")?,get("wall_strength")?,get("cells")?,get("steps")?,fraction,collision,conductivity,lifetime,
                a.growth,a.stationary,a.birth,a.slip,a.supply,a.birth-a.supply,a.minimum_lifetime,
                if a.birth>=0. {1.}else{0.},if a.birth>=0.&&a.birth<=a.supply {1.}else{0.},partial,partial/light_rate,
                purity,get("recovery")?,get("product_kg_s")?];
            println!("{}",outputs.iter().map(|v|format!("{v:.15e}")).collect::<Vec<_>>().join(","));
        }}}}
    }Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    fn base()->Inputs {Inputs {fraction:0.01,collision:1e4,conductivity:1.,lifetime:1.}}
    #[test] fn stationary_inventory_has_no_growth_term() {
        let a=account(2.,1.,5.,3.,4.,base()).unwrap();assert_eq!(a.growth,0.);assert_eq!(a.birth,2.);assert_eq!(a.slip,3.);assert_eq!(a.minimum_lifetime,0.5);
    }
    #[test] fn declining_inventory_can_require_removal_not_birth() {
        let a=account(0.001,0.,1.,3.,4.,base()).unwrap();assert!(a.growth<0.&&a.birth<0.);
    }
    #[test] fn same_combinations_do_not_identify_charge_parameters() {
        let p=base();let g=0.02/0.98;let transformed=Inputs {fraction:0.02,collision:p.collision*G0/g,lifetime:p.lifetime*g/G0,..p};
        let a=account(2.,1.,5.,3.,4.,p).unwrap();let b=account(2.,1.,5.,3.,4.,transformed).unwrap();
        assert!((a.birth-b.birth).abs()<1e-12);assert!((a.slip-b.slip).abs()<1e-12);
    }
    #[test] fn threshold_and_invalid_domains() {
        let p=base();let a=account(2.,1.,5.,3.,4.,p).unwrap();let b=account(2.,1.,5.,3.,4.,Inputs {lifetime:a.minimum_lifetime,..p}).unwrap();assert_eq!(b.birth,b.supply);
        assert!(account(2.,1.,0.,3.,4.,p).is_err());assert!(account(2.,1.,5.,3.,4.,Inputs {fraction:1.,..p}).is_err());
        assert!(account(2.,2.,1.,3.,1e-30,p).is_err());
    }
}
