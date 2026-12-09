//! Actual evolving coupling pilot. Read module limitations before interpreting alpha.
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_electrons::ElasticTable,
    discharge_lookup::Lookup,
    discharge_state::{Cell, EV_J, KB},
    discharge_transient,
};
use std::{error::Error, path::Path};
fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    if !(8..=10).contains(&args.len()) {
        return Err("usage: hd_transient PRIVATE_MORGAN dt_s stop_s nr nz peak_A save_every_steps [new_profile.csv] [adiabatic|mixture-slip]".into());
    }
    let walls = match args.get(9).map(String::as_str).unwrap_or("adiabatic") {
        "adiabatic" => false,
        "mixture-slip" => true,
        _ => return Err("unknown gas wall closure".into()),
    };
    let table = ElasticTable::read(Path::new(&args[1]))?;
    let dt: f64 = args[2].parse()?;
    let stop: f64 = args[3].parse()?;
    let nr: usize = args[4].parse()?;
    let nz: usize = args[5].parse()?;
    let peak: f64 = args[6].parse()?;
    let save: usize = args[7].parse()?;
    if !dt.is_finite() || dt <= 0. || !stop.is_finite() || stop <= 0. || save == 0 {
        return Err("invalid run duration/cadence".into());
    }
    discharge_transient::pulse(0., peak)?;
    let grid = Grid::new(Geometry::PUBLISHED, nr, nz)?;
    let mut cells = vec![Cell::published_cold(); grid.centers.len()];
    // Numerical cache extent, independently checked against direct quadrature.
    // The neutral Bruno-table domain is checked separately by gas transport.
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    eprintln!(
        "CX numerical temperature-sum cache: 100 K to 1000 eV; interpolation checked to 1e-4; not physical calibration"
    );
    let initial = discharge_transient::inventory(&grid, &cells);
    let mut time: f64 = 0.;
    let mut step = 0;
    let mut proposal = dt;
    let mut outer_rejections = 0;
    let (mut supply, mut defect, mut hall, mut sheath, mut boundary_mismatch) =
        (0., 0., 0., 0., 0.);
    let (
        mut thermal_force,
        mut gas_wall,
        mut angular_damping,
        mut radial_damping,
        mut recombination_thermal,
    ) = (0., 0., 0., 0., 0.);
    let (
        mut ion_viscous_heat,
        mut ion_viscous_dissipation,
        mut ion_viscous_damping,
        mut ion_wall_torque_integral,
    ) = (0., 0., 0., 0.);
    let (
        mut angular_constitutive,
        mut angular_friction,
        mut radial_temporal,
        mut radial_source_residual,
    ) = (0., 0., 0., 0.);
    let mut rejected = 0;
    let mut max_courant: f64 = 0.;
    eprintln!(
        "UNQUALIFIED COUPLING PILOT: atomic model; initial Ti=300K choice; Bruno gas conduction/thermal force/angular viscosity and ion conduction active; meridional viscosity and Dufour closure omitted; conservative ion stress and heat return extend the printed equations. No physical validation claim."
    );
    eprintln!("mixture_slip_walls={walls}; mixture mean free path is an explicit approximation");
    println!(
        "time_s,current_a,alpha_midplane,ne_mean_m3,te_max_eV,gas_Tmax_K,gas_speed_max_m_s,heavy_count_relative_error,supply_J,physical_energy_defect_J,hall_work_J,sheath_J,boundary_mechanical_mismatch_J,electrical_residual,midplane_rotation_peak_m_s,thermal_force_work_J,neutral_wall_heat_J,angular_damping_J,radial_damping_J,recombination_thermal_removal_J,transport_rejections,max_accepted_CFL,accepted_dt_s,outer_rejections,ion_viscous_heat_J,ion_viscous_dissipation_J,ion_viscous_damping_J,ion_wall_angular_momentum_kg_m2_s,angular_constitutive_work_mismatch_J,angular_friction_dissipation_J,radial_temporal_work_mismatch_J,radial_source_work_residual_J"
    );
    while time < stop {
        let h = proposal.min(stop - time);
        let report = discharge_transient::advance_pulse_with(
            &grid,
            &mut cells,
            time,
            h,
            peak,
            0.5,
            walls,
            |c| lookup.evaluate(c.coefficients_state(0.5), &table),
        );
        let r = match report {
            Ok(r) => r,
            Err(e) => {
                eprintln!(
                    "REJECTED at completed_time_s={time:.12e}, attempted_dt_s={h:.12e}: {e}; last completed state preserved"
                );
                if let Some(path) = args.get(8) {
                    profile(path, &grid, &cells, time)?;
                }
                return Err(e.into());
            }
        };
        let accepted_dt = r.dt_s;
        outer_rejections += r.rejected;
        time = if accepted_dt == stop - time {
            stop
        } else {
            time + accepted_dt
        };
        proposal = (2. * accepted_dt).min(dt);
        let r = r.report;
        let current = r.current_a;
        step += 1;
        supply += r.electrical_energy_j;
        defect += r.physical_energy_defect_j;
        hall += r.hall_work_j;
        angular_constitutive += r.angular_constitutive_work_mismatch_j;
        angular_friction += r.angular_friction_dissipation_j;
        radial_temporal += r.radial_temporal_work_mismatch_j;
        radial_source_residual += r.radial_source_work_residual_j;
        sheath += r.sheath_heat_j;
        boundary_mismatch += r.boundary_mechanical_mismatch_j;
        thermal_force += r.neutral_thermal_force_work_j;
        gas_wall +=
            r.neutral_diffusion.wall_conductive_heat_j + r.neutral_diffusion.wall_slip_energy_j;
        angular_damping += r.angular_numerical_damping_j;
        radial_damping += r.radial_numerical_damping_j;
        recombination_thermal += r.plasma.recombination_electron_thermal_removal_j;
        ion_viscous_heat += r.ion_viscosity.ion_heat_j;
        ion_viscous_dissipation += r.ion_viscosity.physical_dissipation_j;
        ion_viscous_damping += r.ion_viscosity.numerical_damping_j;
        ion_wall_torque_integral += r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s;
        rejected += r.neutral_rejected_substeps;
        max_courant = max_courant.max(r.neutral_max_courant);
        if step % save == 0 || time >= stop {
            let volume: f64 = (0..cells.len()).map(|i| grid.volume(i)).sum();
            let ne: f64 = cells
                .iter()
                .enumerate()
                .map(|(i, c)| c.electron_density_m3 * grid.volume(i))
                .sum::<f64>()
                / volume;
            let te = cells
                .iter()
                .map(|c| c.electron_temperature_ev)
                .fold(0., f64::max);
            let temp = cells
                .iter()
                .flat_map(|c| c.neutrals)
                .map(|s| s.temperature_ev * EV_J / KB)
                .fold(0., f64::max);
            let speed = cells
                .iter()
                .map(|c| c.gas_velocity().iter().map(|v| v * v).sum::<f64>().sqrt())
                .fold(0., f64::max);
            let rotation = (0..grid.nr)
                .filter_map(|j| grid.index(j, grid.nz - 1))
                .map(|i| cells[i].gas_velocity()[1].abs())
                .fold(0., f64::max);
            let inv = discharge_transient::inventory(&grid, &cells);
            println!(
                "{time:.12e},{current:.12e},{:.12e},{ne:.12e},{te:.12e},{temp:.12e},{speed:.12e},{:.12e},{supply:.12e},{defect:.12e},{hall:.12e},{sheath:.12e},{boundary_mismatch:.12e},{:.12e},{rotation:.12e},{thermal_force:.12e},{gas_wall:.12e},{angular_damping:.12e},{radial_damping:.12e},{recombination_thermal:.12e},{rejected},{max_courant:.12e},{accepted_dt:.12e},{outer_rejections},{ion_viscous_heat:.12e},{ion_viscous_dissipation:.12e},{ion_viscous_damping:.12e},{ion_wall_torque_integral:.12e},{angular_constitutive:.12e},{angular_friction:.12e},{radial_temporal:.12e},{radial_source_residual:.12e}",
                discharge_transient::separation(&grid, &cells)?,
                (inv.0 - initial.0) / initial.0,
                r.electrical_relative_residual
            );
        }
    }
    if let Some(path) = args.get(8) {
        profile(path, &grid, &cells, time)?;
    }
    eprintln!("completed_steps={step}; completed_time_s={time:.12e}");
    Ok(())
}

fn profile(path: &str, grid: &Grid, cells: &[Cell], time: f64) -> Result<(), Box<dyn Error>> {
    use std::io::Write;
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)?;
    writeln!(
        file,
        "time_s,r_m,z_m,ne_m3,Te_eV,Ti_eV,ui_theta_m_s,nH_m3,TH_eV,uH_r,uH_theta,uH_z,nD_m3,TD_eV,uD_r,uD_theta,uD_z"
    )?;
    for (i, c) in cells.iter().enumerate() {
        write!(
            file,
            "{time:.16e},{:.16e},{:.16e},{:.16e},{:.16e},{:.16e},{:.16e}",
            grid.centers[i][0],
            grid.centers[i][1],
            c.electron_density_m3,
            c.electron_temperature_ev,
            c.ion_temperature_ev,
            c.ion_azimuthal_velocity_m_s
        )?;
        for s in c.neutrals {
            write!(
                file,
                ",{:.16e},{:.16e},{:.16e},{:.16e},{:.16e}",
                s.number_density_m3,
                s.temperature_ev,
                s.velocity_m_s[0],
                s.velocity_m_s[1],
                s.velocity_m_s[2]
            )?;
        }
        writeln!(file)?;
    }
    Ok(())
}
