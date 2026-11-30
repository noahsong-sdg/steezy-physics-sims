//! Current-driven neutral temperature with a declared drag-work partition.
#[allow(dead_code)] #[path="thermal.rs"] mod thermal;
fn main()->Result<(),String> {
    println!("current_multiplier,drag_fraction,conductance_w_k,cells,steps,temperature_k,peak_temperature_k,omega_rad_s,purity,recovery,product_kg_s,neutral_drive_w,returned_drag_w,exported_drag_w,wall_cooling_w,species_error,momentum_error,energy_error,numerical_fraction");
    for multiplier in [1.,64.] {for fraction in [0.,0.5,1.] {for conductance in [0.,1.] {
        if multiplier==1.&&conductance==0. {continue;}
        for (cells,steps) in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)] {
            let row=thermal::current_case(cells,steps,multiplier,fraction,conductance)?;
            print!("{multiplier},{fraction},{conductance},{cells},{steps}");
            for v in row {print!(",{v:.15e}");}println!();
        }
    }}}Ok(())
}
