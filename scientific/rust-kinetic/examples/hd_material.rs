//! Frozen-state, small-current electrical response; not an evolving pulse.
//! Runtime Morgan table is user supplied and is never embedded/redistributed.
use plasma_kinetic::{
    discharge::{Electrical, Geometry, Grid},
    discharge_coefficients::{self, State},
    discharge_electrons::ElasticTable,
};
use std::{error::Error, path::Path};
fn main() -> Result<(), Box<dyn Error>> {
    let filename = std::env::args()
        .nth(1)
        .ok_or("supply the private Morgan atomic-H ELASTIC file")?;
    let table = ElasticTable::read(Path::new(&filename))?;
    let neutral_species = 0.3 * (101325. / 760.) / (1.380649e-23 * 300.);
    // Published fill/seed ne,Te,B. Ti=300 K is a declared cold diagnostic choice.
    let cold_ev = 1.380649e-23 * 300. / 1.602176634e-19;
    println!(
        "te_ev,nr,nz,nu_en_s,nu_in_s,sigma_p_S_m,sigma_parallel_S_m,da_parallel_m2_s,da_perp_m2_s,resistance_ohm,torque_per_amp_Nm_A,kernel_coverage,current_residual"
    );
    for te in [0.25, 1., 5., 10.] {
        let c = discharge_coefficients::evaluate(
            State {
                ion_h_fraction:0.5,
                electron_density_m3: 1e18,
                electron_temperature_ev: te,
                ion_temperature_ev: cold_ev,
                neutral_density_m3: [neutral_species; 2],
                neutral_temperature_ev: [cold_ev; 2],
                magnetic_field_t: 0.5,
            },
            &table,
        )?;
        for level in [1, 2, 4] {
            let grid = Grid::new(Geometry::PUBLISHED, 72 * level, 34 * level)?;
            let n = grid.centers.len();
            let s = Electrical::assemble(
                grid,
                &vec![c.conductivity.pedersen; n],
                &vec![c.conductivity.parallel; n],
                &vec![0.; n],
                0.5,
                1.,
            )?
            .solve(1e-10, 100000)?;
            println!(
                "{te},{},{},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e}",
                72 * level,
                34 * level,
                c.material.nu_en_s,
                c.material.nu_in_s,
                c.conductivity.pedersen,
                c.conductivity.parallel,
                c.ambipolar_diffusion_m2_s[0],
                c.ambipolar_diffusion_m2_s[1],
                s.boundary_power_w,
                s.torque_nm,
                c.electron_rate_kernel_coverage,
                s.relative_residual
            );
        }
    }
    Ok(())
}
