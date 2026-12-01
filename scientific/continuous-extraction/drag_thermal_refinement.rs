//! Resolve the three cooled high-current thermal comparisons.
#[allow(dead_code)] #[path="thermal.rs"] mod thermal;
fn main()->Result<(),String> {
    println!("current_multiplier,drag_fraction,conductance_w_k,cells,steps,temperature_k,peak_temperature_k,omega_rad_s,purity,recovery,product_kg_s,neutral_drive_w,returned_drag_w,exported_drag_w,wall_cooling_w,species_error,momentum_error,energy_error,numerical_fraction");
    for fraction in [0.,0.5,1.] {for (cells,steps) in [(128,8192),(256,4096),(256,8192)] {
        let row=thermal::current_case(cells,steps,64.,fraction,1.)?;
        print!("64,{fraction},1,{cells},{steps}");
        for v in row {print!(",{v:.15e}");}println!();
    }}Ok(())
}
