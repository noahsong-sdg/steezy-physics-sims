//! Match the final time resolution for an independent spatial comparison.
#[allow(dead_code)] #[path="losses.rs"] mod losses;
fn main()->Result<(),String> {
    println!("current_multiplier,tau_s,wall_strength,cells,steps,purity,recovery,product_kg_s,wall_available_fraction,wall_light_fraction,omega_rad_s,neutral_drive_w,slip_w,ohmic_w,ion_floor_w_at_1s,max_slip_rad_s,bath_into_gas_w,wall_export_w,species_error,momentum_error,energy_error,numerical_fraction,remaining_inventory");
    let result=losses::current_case(256,65536,5.,0.,64.)?;
    print!("64,5,0,256,65536");
    for v in result {print!(",{v:.15e}");}println!();Ok(())
}
