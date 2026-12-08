//! Fixed-window temporal refinement of the experimental propagated extrapolation candidate.
//! This candidate never changes the baseline controller or admits app results.
#[path = "support/discharge_profile.rs"]
mod profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_electrons::ElasticTable,
    discharge_extrapolated,
    discharge_lookup::Lookup,
    discharge_state::{EV_J, KB},
    discharge_transient,
};
use std::{error::Error, fs, io::Write, path::Path, time::Instant};

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    let heat_limit = args.len() == 10 && args[9] == "--heat-limit";
    if args.len() != 9 && !heat_limit {
        return Err(
            "usage: hd_extrapolated_window ELASTIC PROFILE NR NZ DURATION_S DT_S WALL_S NEW_OUTPUT [--heat-limit]"
                .into(),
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
            "elastic={}\ninitial_profile={}\nnr={}\nnz={}\nstart_s={start:.17e}\nduration_s={duration:.17e}\ndt_s={dt:.17e}\nsteps={steps}\nwall_budget_s={budget}\nmodel=conservative-extrapolated-spatial\npeak_A=960\nB_T=0.5\nmixture_slip_walls=false\n",
            args[1], args[2], args[3], args[4]
        ),
    )?;
    {
        use std::fs::OpenOptions;
        writeln!(
            OpenOptions::new()
                .append(true)
                .open(out.join("config.txt"))?,
            "mode={}",
            if heat_limit { "heat-limited" } else { "strict" }
        )?;
        if heat_limit {
            writeln!(
                OpenOptions::new()
                    .append(true)
                    .open(out.join("config.txt"))?,
                "limiter=whole-step-common-theta\nrounding_repair_ulps=64"
            )?;
        }
    }
    let mut ledger = fs::File::create(out.join("ledger.csv"))?;
    write!(
        ledger,
        "step,time_s,nonlinear_iterations,supply_J,stored_change_J,raw_defect_J,source_BE_J,ion_viscosity_BE_thermalized_J,thermal_force_work_J,applied_angular_impulse_kg_m2_s,wall_angular_impulse_kg_m2_s,physical_heat_e_J,physical_heat_i_J,physical_heat_H_J,physical_heat_D_J,ion_viscous_physical_J,radiation_J,sheath_J,population_wall_J,neutral_conduction_wall_J,angular_wall_J,affine_energy_error_J,affine_energy_bound_J,affine_angular_error_kg_m2_s,affine_angular_bound_kg_m2_s,max_branch_residual,weighted_thermal_residual_J,weighted_chemistry_residual_J,weighted_ion_viscosity_residual_J"
    )?;
    if heat_limit {
        write!(
            ledger,
            ",step_theta,cumulative_limited_steps,cumulative_min_theta,cumulative_angular_residual_kg_m2_s,cumulative_H_change_particles,cumulative_D_change_particles,step_H_affine_error_particles,step_D_affine_error_particles,step_H_affine_bound_particles,step_D_affine_bound_particles,cumulative_reaction_constraint_r_kg_m_s,cumulative_reaction_constraint_z_kg_m_s,limiting_channel,limiting_component,limiting_cell"
        )?;
    }
    writeln!(ledger)?;
    let mut limited_steps = 0;
    let mut min_theta = 1.0_f64;
    let mut angular_residual = 0.0;
    let mut isotope_change = [0.0; 2];
    let mut reaction_constraint = [0.0; 2];
    let clock = Instant::now();
    let mut accepted = 0;
    let mut totals = [0.; 19];
    let mut stage_residuals = [0.; 3];
    let result: Result<(), Box<dyn Error>> = (|| {
        for k in 0..steps {
            if clock.elapsed().as_secs_f64() >= budget {
                return Err("fixed-window wall budget exceeded".into());
            }
            let advance = if heat_limit {
                discharge_extrapolated::advance_heat_limited
            } else {
                discharge_extrapolated::advance
            };
            let report = advance(
                &grid,
                &mut cells,
                start + k as f64 * dt,
                dt,
                960.,
                0.5,
                false,
                |c: &plasma_kinetic::discharge_state::Cell| {
                    lookup.evaluate(c.coefficients_state(0.5), &table)
                },
            )
            .map_err(|error| format!("extrapolated spatial stage: {error:?}"))?;
            for (sum, value) in totals.iter_mut().zip([
                report.ledger.supply_j,
                report.energy_change_j,
                report.raw_energy_defect_j,
                report.ledger.source_numerical_damping_removed_j,
                report.ledger.ion_viscous_numerical_damping_thermalized_j,
                report.ledger.thermal_force_work_j,
                report.nonlinear_iterations as f64,
                report.ledger.applied_angular_impulse_kg_m2_s,
                report.ledger.wall_angular_impulse_kg_m2_s,
                report.ledger.source_physical_heat_j[0],
                report.ledger.source_physical_heat_j[1],
                report.ledger.source_physical_heat_j[2],
                report.ledger.source_physical_heat_j[3],
                report.ledger.ion_viscous_physical_dissipation_j,
                report.ledger.radiation_j,
                report.ledger.sheath_j,
                report.ledger.population_wall_j,
                report.ledger.neutral_conduction_wall_j,
                report.ledger.angular_wall_energy_j,
            ]) {
                *sum += value;
            }
            for (sum, value) in stage_residuals.iter_mut().zip((0..3).map(|channel| {
                let residual = |r: &discharge_transient::SharedReport| match channel {
                    0 => r.coupled_thermal_residual_j,
                    1 => r.chemistry_source_residual_j,
                    _ => r.ion_viscosity.energy_residual_j,
                };
                (1. + report.theta)
                    * (residual(&report.branches[1]) + residual(&report.branches[2]))
                    - report.theta * residual(&report.branches[0])
            })) {
                *sum += value;
            }
            accepted = k + 1;
            write!(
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
            for value in &totals[7..] {
                write!(ledger, ",{value:.17e}")?;
            }
            write!(
                ledger,
                ",{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                report.affine_energy_identity_error_j,
                report.affine_energy_roundoff_bound_j,
                report.affine_angular_identity_error_kg_m2_s,
                report.affine_angular_roundoff_bound_kg_m2_s,
                report.maximum_normalized_residual,
                stage_residuals[0],
                stage_residuals[1],
                stage_residuals[2]
            )?;
            if heat_limit {
                limited_steps += usize::from(report.theta < 1.0);
                min_theta = min_theta.min(report.theta);
                angular_residual += report.angular_residual_kg_m2_s;
                for s in 0..2 {
                    isotope_change[s] += report.isotope_change_particles[s];
                    reaction_constraint[s] += report.ledger.reaction_constraint_impulse_kg_m_s[s];
                }
                write!(
                    ledger,
                    ",{:.17e},{limited_steps},{min_theta:.17e},{angular_residual:.17e}",
                    report.theta
                )?;
                for value in isotope_change
                    .into_iter()
                    .chain(report.affine_isotope_identity_error_particles)
                    .chain(report.affine_isotope_roundoff_bound_particles)
                    .chain(reaction_constraint)
                {
                    write!(ledger, ",{value:.17e}")?;
                }
                if let Some(limit) = report.limiting_heat {
                    write!(
                        ledger,
                        ",{},{},{}",
                        limit.channel,
                        limit.component,
                        limit.cell.map_or(String::new(), |i| i.to_string())
                    )?;
                } else {
                    write!(ledger, ",,,")?;
                }
            }
            writeln!(ledger)?;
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
