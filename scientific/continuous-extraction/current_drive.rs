//! Current and neutral transport change together; charge remains prescribed.
#[allow(dead_code)] #[path="losses.rs"] mod losses;
fn main()->Result<(),String> {
    println!("current_multiplier,tau_s,wall_strength,cells,steps,purity,recovery,product_kg_s,wall_available_fraction,wall_light_fraction,omega_rad_s,neutral_drive_w,slip_w,ohmic_w,ion_floor_w_at_1s,max_slip_rad_s,bath_into_gas_w,wall_export_w,species_error,momentum_error,energy_error,numerical_fraction,remaining_inventory");
    for multiplier in [0.5,1.,4.,16.,64.] {for tau in [0.5,5.] {for wall in [0.,1.] {
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            let result=losses::current_case(cells,steps,tau,wall,multiplier)?;
            print!("{multiplier},{tau},{wall},{cells},{steps}");
            for v in result {print!(",{v:.15e}");}println!();
        }
    }}}Ok(())
}
