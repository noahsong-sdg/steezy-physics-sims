//! Shared-cell field/momentum component study with frozen populations and rates.
//! No reactions, neutral advection, temperature exchange or spatial stress.
#[path = "support/discharge_profile.rs"]
mod discharge_profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_dynamic_grid,
    discharge_electrons::ElasticTable,
    discharge_lookup::Lookup,
    discharge_state::{Cell, EV_J, KB},
    discharge_transient,
};
use std::{error::Error, path::Path};
fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    if !(9..=10).contains(&args.len()) {
        return Err("usage: hd_shared PRIVATE_MORGAN nr nz dt_s duration_s current_A NEW_PROFILE_CSV frozen [CHECKPOINT_CSV]".into());
    }
    let table = ElasticTable::read(Path::new(&args[1]))?;
    let grid = Grid::new(Geometry::PUBLISHED, args[2].parse()?, args[3].parse()?)?;
    let dt: f64 = args[4].parse()?;
    let duration: f64 = args[5].parse()?;
    let current: f64 = args[6].parse()?;
    let steps = discharge_transient::step_count(duration, dt)?;
    if !current.is_finite() {
        return Err("finite imposed current required".into());
    }
    let output = Path::new(&args[7]);
    if output.exists() {
        return Err("profile output already exists".into());
    }
    // Argument 8 explicitly selects the coefficient policy, not a hidden default.
    if args[8] != "frozen" {
        return Err("this component study requires the frozen coefficient policy".into());
    }
    let (start, mut cells) = if let Some(path) = args.get(9) {
        discharge_profile::read_profile(Path::new(path), &grid)?
    } else {
        (0., vec![Cell::published_cold(); grid.centers.len()])
    };
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let coefficients = cells
        .iter()
        .map(|c| lookup.evaluate(c.coefficients_state(0.5), &table))
        .collect::<Result<Vec<_>, _>>()?;
    let initial = discharge_transient::inventory(&grid, &cells);
    let mut supply = 0.;
    let mut heat = 0.;
    let mut parallel = 0.;
    let mut kinetic = 0.;
    let mut damping = 0.;
    let mut residual = 0.;
    let mut max_residual: f64 = 0.;
    let mut cell_current: f64 = 0.;
    let mut junction_current: f64 = 0.;
    let mut asymmetry: f64 = 0.;
    let mut angular_residual: f64 = 0.;
    let mut iterations = 0;
    eprintln!(
        "SHARED-CELL COMPONENT: constant imposed current, fixed populations/collision rates, dynamic perpendicular momenta and physical pair heat; legacy passive axial heating. No spatial transport, stress, reactions, thermal equilibration or experimental validation."
    );
    let began = std::time::Instant::now();
    for k in 0..steps {
        let t = k as f64 * dt;
        let h = dt.min(duration - t);
        let report =
            discharge_dynamic_grid::advance(&grid, &mut cells, &coefficients, h, current, 1e-10)?;
        supply += report.boundary_energy_j;
        heat += report.heat_j.iter().sum::<f64>();
        parallel += report.parallel_heat_j;
        kinetic += report.kinetic_change_j;
        damping += report.numerical_damping_j;
        residual += report.energy_residual_j;
        max_residual = max_residual.max(report.relative_residual);
        cell_current = cell_current.max(report.max_cell_current_residual_a);
        junction_current = junction_current.max(report.max_junction_current_residual_a);
        asymmetry = asymmetry.max(report.schur_relative_asymmetry);
        angular_residual = angular_residual.max(report.angular_momentum_residual_kg_m2_s.abs());
        iterations += report.iterations;
    }
    let final_inventory = discharge_transient::inventory(&grid, &cells);
    let stored = final_inventory.1 - initial.1;
    println!(
        "nr,nz,cells,steps,max_dt_s,duration_s,current_A,boundary_J,physical_heat_J,parallel_heat_J,kinetic_change_J,BE_damping_J,stored_change_J,total_balance_J,step_ledger_sum_J,max_relative_current_residual,max_cell_current_residual_A,max_junction_current_residual_A,max_relative_schur_asymmetry,max_angular_residual_kg_m2_s,heavy_relative_residual,iterations,wall_seconds"
    );
    println!(
        "{},{},{},{steps},{dt:.17e},{duration:.17e},{current:.17e},{supply:.17e},{heat:.17e},{parallel:.17e},{kinetic:.17e},{damping:.17e},{stored:.17e},{:.17e},{residual:.17e},{max_residual:.17e},{cell_current:.17e},{junction_current:.17e},{asymmetry:.17e},{angular_residual:.17e},{:.17e},{iterations},{:.6}",
        grid.nr,
        grid.nz,
        cells.len(),
        stored + damping - supply,
        (final_inventory.0 - initial.0) / initial.0,
        began.elapsed().as_secs_f64()
    );
    discharge_profile::write_profile(output, &grid, &cells, start + duration)?;
    Ok(())
}
