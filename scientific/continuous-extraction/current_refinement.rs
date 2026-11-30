//! Refine only the retained current-driven energy candidates.
#[allow(dead_code)] #[path="losses.rs"] mod losses;
fn main()->Result<(),String> {
    println!("current_multiplier,tau_s,wall_strength,cells,steps,purity,recovery,product_kg_s,wall_available_fraction,wall_light_fraction,omega_rad_s,neutral_drive_w,slip_w,ohmic_w,ion_floor_w_at_1s,max_slip_rad_s,bath_into_gas_w,wall_export_w,species_error,momentum_error,energy_error,numerical_fraction,remaining_inventory");
    for tau in [0.5,5.] {
        for (cells,steps) in [(128,4096),(128,8192),(128,16384),(256,16384),(512,8192),(512,16384)] {
            let result=losses::current_case(cells,steps,tau,0.,64.)?;
            print!("64,{tau},0,{cells},{steps}");
            for v in result {print!(",{v:.15e}");}println!();
        }
    }Ok(())
}
