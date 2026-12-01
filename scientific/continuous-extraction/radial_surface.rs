//! Conditional side-wall exchange with a finite isotope surface inventory.
#[allow(dead_code)]
#[path="reference.rs"]
mod reference;
const X:f64=0.0759;
fn step(gas:&[f64],surface:f64,beta:f64,dt:f64,feed:f64,sink:f64,a:f64,d:f64)->Result<(Vec<f64>,f64),String> {
    if !surface.is_finite()||surface<0.0||[a,d].iter().any(|x|!x.is_finite()||*x<0.0) {
        return Err("Surface inventory and transfer rates must be finite and nonnegative.".into());
    }
    let adsorption=gas.len() as f64*a;
    let denominator=1.0+dt*d;
    let next=reference::radial_boundary_step(gas,beta,4.0*0.02/0.12_f64.powi(2),dt,feed,sink,
        d*surface/denominator,adsorption/denominator)?;
    let stored=(surface+dt*adsorption*next[next.len()-1])/denominator;
    if !stored.is_finite()||stored<0.0 {return Err("Surface inventory is outside its finite nonnegative domain.".into());}
    Ok((next,stored))
}
struct ResultRow {gas:[f64;2],surface:[f64;2],product:[f64;2],tails:[f64;2],rate:[f64;2],balance:f64}
fn run(tau:f64,a_tau:f64,d_tau:f64,cells:usize,steps:usize,omega:f64)->Result<ResultRow,String> {
    if !tau.is_finite()||tau<=0.0||cells<2||cells%2!=0||steps==0||!omega.is_finite() {
        return Err("Invalid radial surface configuration.".into());
    }
    let dt=5.0*tau/steps as f64;
    let mut result=ResultRow {gas:[0.0;2],surface:[0.0;2],product:[0.0;2],tails:[0.0;2],rate:[0.0;2],balance:0.0};
    for (j,(mass,fraction)) in [(6.0,X),(7.0,1.0-X)].iter().enumerate() {
        let beta=mass*1.66053906892e-27*omega*omega*0.12_f64.powi(2)/(2.0*1.380649e-23*500.0);
        let mut gas=vec![fraction/cells as f64;cells];let mut surface=0.0;
        for _ in 0..steps {
            (gas,surface)=step(&gas,surface,beta,dt,(1.0/tau)*fraction,1.0/tau,a_tau/tau,d_tau/tau)?;
            result.product[j]+=dt*(1.0/tau)*gas[..cells/2].iter().sum::<f64>();
            result.tails[j]+=dt*(1.0/tau)*gas[cells/2..].iter().sum::<f64>();
        }
        result.gas[j]=gas.iter().sum();result.surface[j]=surface;
        result.rate[j]=(1.0/tau)*gas[..cells/2].iter().sum::<f64>();
        result.balance=result.balance.max((result.gas[j]+surface+result.product[j]+result.tails[j]-6.0*fraction).abs()/(6.0*fraction));
    }
    Ok(result)
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared campaign takes no arguments.".into());}
    println!("tau_s,adsorb_tau,desorb_tau,cells,steps,gas_light,gas_heavy,surface_light,surface_heavy,product_light,product_heavy,tails_light,tails_heavy,instant_purity,integrated_purity,light_recovery,product_rate,balance");
    for tau in [0.05,0.5,5.0] {for a in [0.0,1.0,100.0] {for d in [0.0,1.0] {
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            let r=run(tau,a,d,cells,steps,8500.0)?;
            println!("{tau},{a},{d},{cells},{steps},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",
                r.gas[0],r.gas[1],r.surface[0],r.surface[1],r.product[0],r.product[1],r.tails[0],r.tails[1],
                r.rate[0]/r.rate.iter().sum::<f64>(),r.product[0]/r.product.iter().sum::<f64>(),
                r.product[0]/(6.0*X),r.rate.iter().sum::<f64>(),r.balance);
        }
    }}}
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn zero_boundary_preserves_original_step_exactly() {
        let gas=vec![0.1;16];
        let old=reference::radial_step(&gas,2.0,4.0*0.02/0.12_f64.powi(2),0.01,2.0,1.0).unwrap();
        let (new,surface)=step(&gas,0.0,2.0,0.01,2.0,1.0,0.0,100.0).unwrap();
        assert_eq!(new,old);assert_eq!(surface,0.0);
    }
    #[test] fn closed_surface_transfer_conserves_atoms() {
        let mut gas=vec![1.0/32.0;32];let mut surface=0.0;
        for _ in 0..100 {
            (gas,surface)=step(&gas,surface,2.0,0.01,0.0,0.0,100.0,1.0).unwrap();
            assert!((gas.iter().sum::<f64>()+surface-1.0).abs()<1e-12);
        }
        assert!(surface>0.0&&gas.iter().all(|x|*x>=0.0));
    }
    #[test] fn empty_surface_cannot_supply_empty_gas() {
        let (gas,surface)=step(&[0.0;16],0.0,0.0,0.01,0.0,0.0,1.0,100.0).unwrap();
        assert!(gas.iter().all(|x|*x==0.0));assert_eq!(surface,0.0);
    }
    #[test] fn zero_rotation_has_no_isotope_selectivity() {
        let r=run(0.5,100.0,1.0,32,256,0.0).unwrap();
        for pair in [r.gas,r.surface,r.product,r.tails,r.rate] {
            assert!((pair[0]/pair.iter().sum::<f64>()-X).abs()<1e-12);
        }
    }
    #[test] fn invalid_boundary_inputs_are_rejected() {
        for value in [-1.0,f64::NAN,f64::INFINITY] {
            assert!(step(&[0.1;16],0.0,0.0,0.01,0.0,0.0,value,1.0).is_err());
            assert!(step(&[0.1;16],value,0.0,0.01,0.0,0.0,1.0,1.0).is_err());
        }
        assert!(run(0.0,1.0,1.0,32,256,0.0).is_err());
        assert!(run(0.5,1.0,1.0,31,256,0.0).is_err());
    }
}
