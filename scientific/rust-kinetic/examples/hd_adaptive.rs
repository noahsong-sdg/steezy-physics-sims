//! Adaptive shared-cell frozen-rate qualification on the historical pilot grid.
#[path = "support/discharge_profile.rs"]
mod discharge_profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_adaptive::{self, Options},
    discharge_electrons::ElasticTable,
    discharge_lookup::Lookup,
    discharge_state::{EV_J, KB},
    discharge_transient,
};
use std::{error::Error, io::Write, path::Path};
fn main() -> Result<(), Box<dyn Error>> {
    let a: Vec<_> = std::env::args().collect();
    if a.len() != 9 {
        return Err("usage: hd_adaptive PRIVATE_MORGAN CHECKPOINT RTOL ABS_K ABS_V DURATION_S INITIAL_DT_S NEW_OUTPUT_DIR".into());
    }
    let dir = Path::new(&a[8]);
    std::fs::create_dir(dir)?;
    std::fs::write(dir.join("status.txt"), "running\n")?;
    let result = study(&a, dir);
    std::fs::write(
        dir.join("status.txt"),
        if result.is_ok() {
            "completed\n"
        } else {
            "failed; partial diagnostics only\n"
        },
    )?;
    result
}
fn study(a: &[String], dir: &Path) -> Result<(), Box<dyn Error>> {
    let table = ElasticTable::read(Path::new(&a[1]))?;
    let grid = Grid::new(Geometry::PUBLISHED, 72, 34)?;
    let (start, mut cells) = discharge_profile::read_profile(Path::new(&a[2]), &grid)?;
    let current = 960. * (start / 0.003) * (1. - start / 0.003).exp();
    let options = Options {
        relative_tolerance: a[3].parse()?,
        temperature_absolute_k: a[4].parse()?,
        velocity_absolute_m_s: a[5].parse()?,
        duration_s: a[6].parse()?,
        initial_dt_s: a[7].parse()?,
        field_tolerance: 1e-10,
        max_trials: 10000,
    };
    std::fs::write(
        dir.join("config.txt"),
        format!(
            "grid=72x34; frozen rates, populations, current\nstart_s={start:.17e}\ncurrent_A={current:.17e}\nrtol={}\nabs_K={}\nabs_m_s={}\nduration_s={}\ninitial_dt_s={}\nfield_tol=1e-10\nmax_trials=10000\n",
            a[3], a[4], a[5], a[6], a[7]
        ),
    )?;
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let coeff = cells
        .iter()
        .map(|c| lookup.evaluate(c.coefficients_state(0.5), &table))
        .collect::<Result<Vec<_>, _>>()?;
    let initial = discharge_transient::inventory(&grid, &cells);
    let probe = grid
        .centers
        .iter()
        .enumerate()
        .min_by(|(_, a), (_, b)| {
            let distance = |p: &[f64; 2]| (p[0] - 0.00125).powi(2) + (p[1] - 0.20625).powi(2);
            distance(a).total_cmp(&distance(b))
        })
        .unwrap()
        .0;
    let mut trace = std::io::BufWriter::new(std::fs::File::create(dir.join("trace.csv"))?);
    writeln!(
        trace,
        "time_s,dt_s,scaled_error,cell,r_m,z_m,Te_eV,Ti_eV,TH_eV,TD_eV,perp_ei_J,perp_eH_J,perp_eD_J,perp_iH_J,perp_iD_J,parallel_ei_J,parallel_eH_J,parallel_eD_J,parallel_iH_J,parallel_iD_J,BE_J"
    )?;
    let began = std::time::Instant::now();
    let report = discharge_adaptive::run(
        &grid,
        &mut cells,
        &coeff,
        current,
        options,
        |t, h, state, reports, error| {
            let c = state[probe];
            write!(trace,"{t:.17e},{h:.17e},{error:.17e},{probe},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",grid.centers[probe][0],grid.centers[probe][1],c.electron_temperature_ev,c.ion_temperature_ev,c.neutrals[0].temperature_ev,c.neutrals[1].temperature_ev).map_err(|e|e.to_string())?;
            for parallel in [false, true] {
                for pair in 0..5 {
                    let sum: f64 = reports
                        .iter()
                        .map(|r| {
                            if parallel {
                                r.cell_dissipation[probe].parallel_pair_heat_j[pair]
                            } else {
                                r.cell_dissipation[probe].perpendicular_pair_heat_j[pair]
                            }
                        })
                        .sum();
                    write!(trace, ",{sum:.17e}").map_err(|e| e.to_string())?;
                }
            }
            let damping: f64 = reports
                .iter()
                .map(|r| r.cell_dissipation[probe].numerical_damping_j)
                .sum();
            writeln!(trace, ",{damping:.17e}").map_err(|e| e.to_string())
        },
    )?;
    trace.flush()?;
    let final_inventory = discharge_transient::inventory(&grid, &cells);
    let stored = final_inventory.1 - initial.1;
    let csv = format!(
        "rtol,accepted,rejected,time_s,boundary_J,heat_J,parallel_J,kinetic_J,BE_J,stored_J,balance_J,step_balance_J,max_accepted_error,iterations,max_cumulative_T_defect_K,max_cell_current_A,max_junction_current_A,wall_seconds\n{},{},{},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{stored:.17e},{:.17e},{:.17e},{:.17e},{},{:.17e},{:.17e},{:.17e},{:.6}\n",
        a[3],
        report.accepted_steps,
        report.rejected_steps,
        report.final_time_s,
        report.boundary_energy_j,
        report.heat_j.iter().sum::<f64>(),
        report.parallel_heat_j,
        report.kinetic_change_j,
        report.numerical_damping_j,
        stored + report.numerical_damping_j - report.boundary_energy_j,
        report.energy_residual_j,
        report.max_accepted_error,
        report.solver_iterations,
        report.max_cumulative_temperature_defect_k,
        report.max_cell_current_residual_a,
        report.max_junction_current_residual_a,
        began.elapsed().as_secs_f64()
    );
    std::fs::write(dir.join("summary.csv"), &csv)?;
    print!("{csv}");
    discharge_profile::write_profile(
        &dir.join("profile.csv"),
        &grid,
        &cells,
        start + report.final_time_s,
    )?;
    Ok(())
}
