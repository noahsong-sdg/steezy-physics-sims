//! Fixed-window temporal refinement of the production spatial/common endpoint.
//! This diagnostic never changes the adaptive controller or admits app results.
#[path = "support/discharge_profile.rs"]
mod profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_coupled,
    discharge_electrons::ElasticTable,
    discharge_lookup::Lookup,
    discharge_state::{EV_J, KB},
    discharge_transient,
};
use std::{error::Error, fs, io::Write, path::Path, time::Instant};

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    if args.len() != 9 {
        return Err(
            "usage: hd_fixed_window ELASTIC PROFILE NR NZ DURATION_S DT_S WALL_S NEW_OUTPUT".into(),
        );
    }
    let grid = Grid::new(Geometry::PUBLISHED, args[3].parse()?, args[4].parse()?)?;
    let (start, mut cells) = profile::read_profile(Path::new(&args[2]), &grid)?;
    let table = ElasticTable::read(Path::new(&args[1]))?;
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let duration: f64 = args[5].parse()?;
    let dt: f64 = args[6].parse()?;
    let budget: f64 = args[7].parse()?;
    let steps = discharge_transient::step_count(duration, dt)?;
    if !budget.is_finite()
        || budget <= 0.
        || ((steps as f64 * dt - duration) / duration).abs() > 1e-12
    {
        return Err("positive wall budget and integral fixed-step window required".into());
    }
    let out = Path::new(&args[8]);
    fs::create_dir(out)?;
    fs::write(
        out.join("config.txt"),
        format!(
            "elastic={}\ninitial_profile={}\nnr={}\nnz={}\nstart_s={start:.17e}\nduration_s={duration:.17e}\ndt_s={dt:.17e}\nsteps={steps}\nwall_budget_s={budget}\nmodel=spatial\npeak_A=960\nB_T=0.5\nmixture_slip_walls=false\n",
            args[1], args[2], args[3], args[4]
        ),
    )?;
    let mut ledger = fs::File::create(out.join("ledger.csv"))?;
    writeln!(
        ledger,
        "step,time_s,nonlinear_iterations,supply_J,stored_change_J,raw_defect_J,source_BE_J,ion_viscosity_BE_J,thermal_force_work_J"
    )?;
    let clock = Instant::now();
    let mut accepted = 0;
    let mut totals = [0.; 7];
    let result: Result<(), Box<dyn Error>> = (|| {
        for k in 0..steps {
            if clock.elapsed().as_secs_f64() >= budget {
                return Err("fixed-window wall budget exceeded".into());
            }
            let current = discharge_transient::pulse(start + (k as f64 + 0.5) * dt, 960.)?;
            let report = discharge_coupled::advance_spatial(
                &grid,
                &mut cells,
                current,
                0.5,
                dt,
                false,
                |c| lookup.evaluate(c.coefficients_state(0.5), &table),
            )
            .map_err(|error| format!("fixed spatial stage: {error:?}"))?;
            for (sum, value) in totals.iter_mut().zip([
                report.source.boundary_energy_j,
                report.energy_change_j,
                report.physical_energy_defect_j,
                report.source.numerical_damping_j,
                report.ion_viscosity.numerical_damping_j,
                report.source.neutral_thermal_force_work_j,
                report.nonlinear_iterations as f64,
            ]) {
                *sum += value;
            }
            accepted = k + 1;
            writeln!(
                ledger,
                "{accepted},{:.17e},{},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                start + accepted as f64 * dt,
                report.nonlinear_iterations,
                totals[0],
                totals[1],
                totals[2],
                totals[3],
                totals[4],
                totals[5]
            )?;
        }
        Ok(())
    })();
    ledger.flush()?;
    let end = start + accepted as f64 * dt;
    profile::write_profile(&out.join("profile.csv"), &grid, &cells, end)?;
    fs::write(
        out.join("status.txt"),
        format!(
            "state={}\naccepted_steps={accepted}\naccepted_time_s={end:.17e}\nwall_seconds={:.6}\nerror={}\n",
            if result.is_ok() {
                "completed"
            } else {
                "failed"
            },
            clock.elapsed().as_secs_f64(),
            result
                .as_ref()
                .err()
                .map_or(String::new(), |e| e.to_string().replace(['\n', '\r'], " "))
        ),
    )?;
    result
}
