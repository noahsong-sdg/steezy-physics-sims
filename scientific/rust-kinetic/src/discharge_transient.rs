//! Coupled discharge pilot, not a qualified reproduction of the published case.
//! Operator splitting and boundary/closure omissions require refinement studies.
use crate::{
    discharge::{Electrical, Grid},
    discharge_coefficients::{self, Coefficients},
    discharge_electrons::ElasticTable,
    discharge_neutral, discharge_plasma, discharge_sources,
    discharge_state::{Cell, EV_J},
};
#[derive(Debug, Default)]
pub struct Report {
    pub ion_conduction: crate::discharge_ion_heat::Report,
    pub ion_viscosity: crate::discharge_ion_viscosity::Report,
    pub neutral_diffusion: crate::discharge_neutral_diffusion::Report,
    pub current_a: f64,
    pub electrical_energy_j: f64,
    pub joule_energy_j: f64,
    pub boundary_mechanical_mismatch_j: f64,
    pub angular_numerical_damping_j: f64,
    pub radial_numerical_damping_j: f64,
    /// Implicit endpoint full-force work minus frozen electrical radial work.
    pub radial_temporal_work_mismatch_j: f64,
    /// Frozen Hall-drive work only; full radial work is reported separately.
    pub hall_work_j: f64,
    pub frozen_angular_work_j: f64,
    pub frozen_radial_work_j: f64,
    /// Delta Kr plus BE damping minus implicit endpoint force work.
    pub radial_source_work_residual_j: f64,
    pub angular_friction_dissipation_j: f64,
    pub angular_endpoint_work_j: f64,
    /// Endpoint species work minus frozen common work minus friction;
    /// equivalently Delta Ktheta + BE damping minus frozen common work.
    /// Combines constitutive and endpoint/frozen time discrepancies; it is not
    /// a measurement of purely physical closure incompatibility.
    pub angular_constitutive_work_mismatch_j: f64,
    pub radiation_source_j: f64,
    pub sheath_heat_j: f64,
    pub energy_change_j: f64,
    /// Actual stored-energy change minus electrical supply plus modeled losses.
    /// This is NOT closed by adding measured storage changes to the source side.
    pub physical_energy_defect_j: f64,
    pub heavy_particle_relative_residual: f64,
    pub electrical_relative_residual: f64,
    pub plasma: discharge_plasma::Report,
    pub neutral_substeps: usize,
    pub neutral_diffusion_steps: usize,
    pub neutral_rejected_substeps: usize,
    pub neutral_max_courant: f64,
    pub neutral_thermal_force_work_j: f64,
}
pub fn pulse(time_s: f64, peak_a: f64) -> Result<f64, String> {
    if !time_s.is_finite() || time_s < 0. || !peak_a.is_finite() || peak_a < 0. {
        return Err("finite nonnegative pulse time and peak required".into());
    }
    Ok(peak_a * (time_s / 0.003) * (1. - time_s / 0.003).exp())
}
/// Avoid a vanishing extra step from roundoff at an exact-duration endpoint.
pub fn step_count(stop: f64, dt: f64) -> Result<usize, String> {
    let ratio = stop / dt;
    if !stop.is_finite()
        || stop <= 0.
        || !dt.is_finite()
        || dt <= 0.
        || !ratio.is_finite()
        || ratio >= usize::MAX as f64
    {
        return Err("invalid finite step schedule".into());
    }
    let rounded = ratio.round();
    Ok(
        if (ratio - rounded).abs() <= 8. * f64::EPSILON * ratio.abs() {
            rounded as usize
        } else {
            ratio.ceil() as usize
        }
        .max(1),
    )
}
pub fn inventory(grid: &Grid, cells: &[Cell]) -> (f64, f64) {
    cells.iter().enumerate().fold((0., 0.), |(n, e), (i, c)| {
        (
            n + c.heavy_particles_m3() * grid.volume(i),
            e + c.energy_j_m3() * grid.volume(i),
        )
    })
}
#[derive(Debug)]
struct RadialImpulse {
    frozen_work_j_m3: f64,
    endpoint_work_j_m3: f64,
    damping_j_m3: f64,
    residual_j_m3: f64,
}
/// Equal acceleration preserves species relative drift. The full tensor brake
/// is implicit because its demonstrated relaxation time is shorter than dt.
/// Endpoint/frozen work mismatch is diagnostic and never compensating heat.
fn radial_impulse(
    cell: &mut Cell,
    drive: f64,
    drag: f64,
    dt: f64,
) -> Result<RadialImpulse, String> {
    if !drive.is_finite() || !drag.is_finite() || drag < 0.0 || !dt.is_finite() || dt < 0.0 {
        return Err("invalid radial impulse".into());
    }
    let rho = cell.mass_density();
    let old = cell.gas_velocity()[0];
    let new = (old + dt * drive / rho) / (1.0 + dt * drag / rho);
    let delta = new - old;
    let frozen_work = dt * (drive - drag * old) * old;
    // Algebraically equal to drive-drag*new, without subtracting two large
    // balanced forces in the stiff limit.
    let endpoint_force = (drive - drag * old) / (1.0 + dt * drag / rho);
    let endpoint_work = dt * endpoint_force * new;
    let kinetic_change = 0.5 * rho * delta * (new + old);
    let damping = 0.5 * rho * delta * delta;
    if !kinetic_change.is_finite() || !damping.is_finite() {
        return Err("unrepresentable radial impulse".into());
    }
    for neutral in &mut cell.neutrals {
        neutral.velocity_m_s[0] += delta;
    }
    Ok(RadialImpulse {
        frozen_work_j_m3: frozen_work,
        endpoint_work_j_m3: endpoint_work,
        damping_j_m3: damping,
        residual_j_m3: kinetic_change + damping - endpoint_work,
    })
}
/// A supported accepted state can produce an unsupported unaccepted source
/// candidate. Only that numerical trial is retryable; an unsupported input is
/// a terminal model-domain error, independently of timestep.
fn check_exchange_candidate(
    grid: &Grid,
    accepted: &[Cell],
    candidate: &[Cell],
) -> Result<(), StepError> {
    if !discharge_neutral::supports_exchange(grid, accepted)? {
        return Err(StepError::Model(
            "accepted neutral state exceeds Bruno temperature fit domain".into(),
        ));
    }
    if !discharge_neutral::supports_exchange(grid, candidate)? {
        return Err(StepError::StepTooLarge);
    }
    Ok(())
}
/// No empirical enrichment, temperature, or rotation is imposed. Each failed
/// split leaves the input state unchanged. Coefficients are refreshed per step.
pub fn advance(
    grid: &Grid,
    cells: &mut [Cell],
    table: &ElasticTable,
    current_a: f64,
    b: f64,
    dt: f64,
) -> Result<Report, String> {
    advance_with(grid, cells, current_a, b, dt, |cell| {
        discharge_coefficients::evaluate(cell.coefficients_state(b), table)
    })
}
pub fn advance_with<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current_a: f64,
    b: f64,
    dt: f64,
    coefficients: F,
) -> Result<Report, String>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_with_walls(grid, cells, current_a, b, dt, false, coefficients)
}
/// The optional wall closure uses the paper's mixture mean-free-path diagnostic
/// for both species; this approximation is a sensitivity choice, not recovered
/// author input. False selects insulating/free-slip walls with bulk transport.
pub fn advance_with_walls<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current_a: f64,
    b: f64,
    dt: f64,
    mixture_slip_walls: bool,
    coefficients: F,
) -> Result<Report, String>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_with_walls_checked(
        grid,
        cells,
        current_a,
        b,
        dt,
        mixture_slip_walls,
        coefficients,
    )
    .map_err(String::from)
}
#[derive(Debug)]
pub enum StepError {
    StepTooLarge,
    Model(String),
}
impl From<String> for StepError {
    fn from(s: String) -> Self {
        Self::Model(s)
    }
}
impl From<&str> for StepError {
    fn from(s: &str) -> Self {
        Self::Model(s.into())
    }
}
impl From<StepError> for String {
    fn from(e: StepError) -> Self {
        match e {
            StepError::StepTooLarge => "neutral source split requires a smaller outer step".into(),
            StepError::Model(s) => s,
        }
    }
}
pub fn advance_with_walls_checked<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current_a: f64,
    b: f64,
    dt: f64,
    mixture_slip_walls: bool,
    mut coefficients: F,
) -> Result<Report, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    if cells.len() != grid.centers.len()
        || !dt.is_finite()
        || dt <= 0.
        || !b.is_finite()
        || !current_a.is_finite()
    {
        return Err("invalid coupled grid, fields, or positive timestep".into());
    }
    for cell in cells.iter() {
        cell.validate()?;
    }
    if !discharge_neutral::supports_exchange(grid, cells)? {
        return Err(StepError::Model(
            "accepted neutral state exceeds Bruno temperature fit domain".into(),
        ));
    }
    let before = inventory(grid, cells);
    let mut next = cells.to_vec();
    let c: Vec<_> = cells
        .iter()
        .map(&mut coefficients)
        .collect::<Result<_, _>>()?;
    let field = Electrical::assemble_full(
        grid.clone(),
        &c,
        &cells
            .iter()
            .map(|c| c.gas_velocity()[0])
            .collect::<Vec<_>>(),
        &cells
            .iter()
            .map(|c| c.gas_velocity()[1])
            .collect::<Vec<_>>(),
        b,
        current_a,
    )?;
    let solution = field.solve(1e-10, 100000)?;
    let deposition = field.deposition(&solution, &c)?;
    let mut r = Report {
        current_a,
        electrical_energy_j: solution.boundary_power_w * dt,
        joule_energy_j: solution.joule_power_w * dt,
        electrical_relative_residual: solution.relative_residual,
        boundary_mechanical_mismatch_j: deposition.mechanical_mismatch_w * dt,
        ..Report::default()
    };
    let qe = deposition.electron_joule_w_m3.clone();
    for i in 0..next.len() {
        let cell = &mut next[i];
        let cv_i = 1.5 * cell.electron_density_m3 * EV_J;
        let qi = deposition.ion_joule_w_m3[i];
        let nu = c[i].ion_neutral_momentum_frequency_s;
        // Paper Eq35: half the ion-neutral drift dissipation heats the neutrals.
        cell.ion_temperature_ev += 0.5 * qi * dt / cv_i;
        for s in 0..2 {
            cell.neutrals[s].temperature_ev += 0.5 * nu[s] / nu.iter().sum::<f64>() * qi * dt
                / (1.5 * cell.neutrals[s].number_density_m3 * EV_J);
        }
        let angular = discharge_sources::angular_exchange(
            cell,
            &c[i],
            deposition.ion_lab_radial_current_a_m2[i],
            deposition.electron_lab_radial_current_a_m2[i],
            b,
            dt,
        )?;
        let volume = grid.volume(i);
        r.angular_numerical_damping_j += angular.numerical_dissipation_j_m3 * volume;
        r.angular_friction_dissipation_j += angular.friction_dissipation_j_m3 * volume;
        let theta_work = dt * deposition.azimuthal_force_n_m3[i] * cells[i].gas_velocity()[1];
        r.frozen_angular_work_j += theta_work * volume;
        r.angular_endpoint_work_j += angular.external_work_j_m3 * volume;
        r.angular_constitutive_work_mismatch_j +=
            (angular.external_work_j_m3 - theta_work - angular.friction_dissipation_j_m3) * volume;
        // Full frozen Hall/Pedersen force already includes radial magnetic drag;
        // its full tensor Joule heat was deposited above. Adding B²ur² heat here
        // would count the same electrical dissipation twice.
        let radial = radial_impulse(
            cell,
            deposition.hall_radial_force_n_m3[i],
            deposition.radial_drag_kg_m3_s[i],
            dt,
        )?;
        r.radial_numerical_damping_j += radial.damping_j_m3 * volume;
        r.radial_temporal_work_mismatch_j +=
            (radial.endpoint_work_j_m3 - radial.frozen_work_j_m3) * volume;
        r.frozen_radial_work_j += radial.frozen_work_j_m3 * volume;
        r.radial_source_work_residual_j += radial.residual_j_m3 * volume;
        r.hall_work_j +=
            dt * deposition.hall_radial_force_n_m3[i] * cells[i].gas_velocity()[0] * volume;
    }
    r.plasma = discharge_plasma::advance(grid, &mut next, &c, &qe, dt)?;
    r.radiation_source_j = r.plasma.radiation_source_j;
    r.sheath_heat_j = r.plasma.sheath_heat_j;
    let updated_coefficients: Vec<_> = next
        .iter()
        .map(&mut coefficients)
        .collect::<Result<_, _>>()?;
    r.ion_conduction =
        crate::discharge_ion_heat::advance(grid, &mut next, &updated_coefficients, dt)?;
    r.ion_viscosity =
        crate::discharge_ion_viscosity::advance(grid, &mut next, &updated_coefficients, dt)?;
    check_exchange_candidate(grid, cells, &next)?;
    // Diffusion follows each accepted acoustic/exchange step. Keep ledgers
    // private to this outer trial, so a rejected split cannot leak accounting.
    let mut gas_transport = crate::discharge_neutral_diffusion::Report::default();
    let mut diffusion_steps = 0;
    let neutral = discharge_neutral::advance_with_thermal_force_and_substep_checked(
        grid,
        &mut next,
        dt,
        &mut |stage, h| {
            let paths = if mixture_slip_walls {
                Some(crate::discharge_neutral_diffusion::mixture_mean_free_paths(
                    stage,
                )?)
            } else {
                None
            };
            let q = crate::discharge_neutral_diffusion::advance(grid, stage, h, paths.as_deref())?;
            gas_transport.viscous_heat_j += q.viscous_heat_j;
            gas_transport.wall_conductive_heat_j += q.wall_conductive_heat_j;
            gas_transport.wall_slip_energy_j += q.wall_slip_energy_j;
            gas_transport.wall_angular_momentum_kg_m2_s += q.wall_angular_momentum_kg_m2_s;
            gas_transport.energy_change_j += q.energy_change_j;
            gas_transport.energy_balance_residual_j += q.energy_balance_residual_j;
            gas_transport.angular_momentum_balance_residual_kg_m2_s +=
                q.angular_momentum_balance_residual_kg_m2_s;
            gas_transport.max_diffusion_relative_residual = gas_transport
                .max_diffusion_relative_residual
                .max(q.max_diffusion_relative_residual);
            diffusion_steps += 1;
            Ok(())
        },
    );
    let neutral = match neutral {
        Ok(r) => r,
        Err(discharge_neutral::Error::StepTooLarge) => return Err(StepError::StepTooLarge),
        Err(discharge_neutral::Error::Domain(s)) => return Err(StepError::Model(s)),
    };
    r.neutral_substeps = neutral.substeps;
    r.neutral_diffusion_steps = diffusion_steps;
    r.neutral_rejected_substeps = neutral.rejected_substeps;
    r.neutral_max_courant = neutral.max_courant;
    r.neutral_thermal_force_work_j = neutral.thermal_force_work_j;
    r.neutral_diffusion = gas_transport;
    for cell in &next {
        cell.validate()?;
    }
    let after = inventory(grid, &next);
    r.energy_change_j = after.1 - before.1;
    r.physical_energy_defect_j = r.energy_change_j - r.electrical_energy_j
        + r.radiation_source_j
        + r.sheath_heat_j
        + r.neutral_diffusion.wall_conductive_heat_j
        + r.neutral_diffusion.wall_slip_energy_j;
    r.heavy_particle_relative_residual = (after.0 - before.0) / before.0;
    cells.copy_from_slice(&next);
    Ok(r)
}
/// Lie-split shared-source bridge. Physical pair heat is installed once by
/// the dynamic source; its BE damping remains an explicit numerical sink.
#[derive(Debug, Default)]
pub struct SharedReport {
    /// Whole-stage angular account on the coupled/spatial paths, including
    /// reactions, population transport and ion stress. Legacy path is unscored.
    pub angular_momentum_change_kg_m2_s: f64,
    pub applied_angular_impulse_kg_m2_s: f64,
    pub wall_angular_momentum_outflow_kg_m2_s: f64,
    pub angular_momentum_residual_kg_m2_s: f64,
    pub spatial: crate::discharge_spatial::Report,
    pub nonlinear_iterations: usize,
    pub population_wall_energy_j: f64,
    pub population: crate::discharge_population_transport::Report,
    pub coupled_thermal_residual_j: f64,
    pub chemistry_source_residual_j: f64,
    /// Electrical-only raw defect minus explicitly supplied thermal-force work.
    /// Residual of the declared model; Dufour closure is still absent.
    pub modeled_energy_residual_j: f64,
    pub isotope_inventory_change_particles: [f64;2],
    pub mass_change_kg: f64,
    pub source: crate::discharge_dynamic_grid::Report,
    pub plasma: discharge_plasma::Report,
    pub ion_conduction: crate::discharge_ion_heat::Report,
    pub ion_viscosity: crate::discharge_ion_viscosity::Report,
    pub neutral: discharge_neutral::Report,
    pub neutral_diffusion: crate::discharge_neutral_diffusion::Report,
    pub neutral_diffusion_steps: usize,
    pub current_a: f64,
    pub energy_change_j: f64,
    pub physical_energy_defect_j: f64,
    pub heavy_particle_relative_residual: f64,
}
/// Refresh coefficients at each declared split stage. This bridge does not
/// by itself establish convergence of the evolving-rate operator split.
pub fn advance_shared_with_walls_checked<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current_a: f64,
    b: f64,
    dt: f64,
    mixture_slip_walls: bool,
    mut coefficients: F,
) -> Result<SharedReport, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    if cells.len() != grid.centers.len()
        || !dt.is_finite()
        || dt <= 0.
        || !b.is_finite()
        || !current_a.is_finite()
    {
        return Err("invalid coupled grid, fields, or positive timestep".into());
    }
    for cell in cells.iter() {
        cell.validate()?;
    }
    if !discharge_neutral::supports_exchange(grid, cells)? {
        return Err(StepError::Model(
            "accepted neutral state exceeds Bruno temperature fit domain".into(),
        ));
    }
    let mut evaluate = |state: &[Cell]| -> Result<Vec<Coefficients>, String> {
        state
            .iter()
            .map(|cell| {
                let c = coefficients(cell)?;
                if !c.material.magnetic_field_t.is_finite() || c.material.magnetic_field_t != b {
                    return Err(
                        "shared transient coefficient magnetic field differs from imposed field"
                            .into(),
                    );
                }
                Ok(c)
            })
            .collect()
    };
    let before = inventory(grid, cells);
    let mut next = cells.to_vec();
    let c = evaluate(cells)?;
    let step = crate::discharge_dynamic_grid::solve(grid, &next, &c, dt, current_a, 1e-10)?;
    step.apply(&mut next)?;
    let mut r = SharedReport {
        source: step.report,
        current_a,
        ..SharedReport::default()
    };
    let c = evaluate(&next)?;
    r.plasma = discharge_plasma::advance(grid, &mut next, &c, &vec![0.; cells.len()], dt)?;
    let c = evaluate(&next)?;
    r.ion_conduction = crate::discharge_ion_heat::advance(grid, &mut next, &c, dt)?;
    let c = evaluate(&next)?;
    r.ion_viscosity = crate::discharge_ion_viscosity::advance(grid, &mut next, &c, dt)?;
    check_exchange_candidate(grid, cells, &next)?;
    // Diffusion follows each accepted acoustic/exchange step. Keep ledgers
    // private to this outer trial, so a rejected split cannot leak accounting.
    let mut gas_transport = crate::discharge_neutral_diffusion::Report::default();
    let mut diffusion_steps = 0;
    let neutral = discharge_neutral::advance_with_thermal_force_and_substep_checked(
        grid,
        &mut next,
        dt,
        &mut |stage, h| {
            let paths = if mixture_slip_walls {
                Some(crate::discharge_neutral_diffusion::mixture_mean_free_paths(
                    stage,
                )?)
            } else {
                None
            };
            let q = crate::discharge_neutral_diffusion::advance(grid, stage, h, paths.as_deref())?;
            gas_transport.viscous_heat_j += q.viscous_heat_j;
            gas_transport.wall_conductive_heat_j += q.wall_conductive_heat_j;
            gas_transport.wall_slip_energy_j += q.wall_slip_energy_j;
            gas_transport.wall_angular_momentum_kg_m2_s += q.wall_angular_momentum_kg_m2_s;
            gas_transport.energy_change_j += q.energy_change_j;
            gas_transport.energy_balance_residual_j += q.energy_balance_residual_j;
            gas_transport.angular_momentum_balance_residual_kg_m2_s +=
                q.angular_momentum_balance_residual_kg_m2_s;
            gas_transport.max_diffusion_relative_residual = gas_transport
                .max_diffusion_relative_residual
                .max(q.max_diffusion_relative_residual);
            diffusion_steps += 1;
            Ok(())
        },
    );
    let neutral = match neutral {
        Ok(r) => r,
        Err(discharge_neutral::Error::StepTooLarge) => return Err(StepError::StepTooLarge),
        Err(discharge_neutral::Error::Domain(s)) => return Err(StepError::Model(s)),
    };
    r.neutral = neutral;
    r.neutral_diffusion_steps = diffusion_steps;
    r.neutral_diffusion = gas_transport;
    for cell in &next {
        cell.validate()?;
    }
    let after = inventory(grid, &next);
    r.energy_change_j = after.1 - before.1;
    r.physical_energy_defect_j = r.energy_change_j - r.source.boundary_energy_j
        + r.plasma.radiation_source_j
        + r.plasma.sheath_heat_j
        + r.neutral_diffusion.wall_conductive_heat_j
        + r.neutral_diffusion.wall_slip_energy_j;
    r.modeled_energy_residual_j = r.physical_energy_defect_j-r.neutral.thermal_force_work_j;
    r.heavy_particle_relative_residual = (after.0 - before.0) / before.0;
    if !r.energy_change_j.is_finite()
        || !r.physical_energy_defect_j.is_finite()
        || !r.heavy_particle_relative_residual.is_finite()
    {
        return Err("nonfinite shared transient inventory".into());
    }
    cells.copy_from_slice(&next);
    Ok(r)
}
#[derive(Debug)]
pub struct AcceptedStep {
    pub dt_s: f64,
    pub rejected: usize,
    pub report: Report,
}
fn accept_step<F>(time: f64, mut dt: f64, mut trial: F) -> Result<AcceptedStep, String>
where
    F: FnMut(f64) -> Result<Report, StepError>,
{
    if !time.is_finite() || time < 0. || !dt.is_finite() || dt <= 0. {
        return Err("invalid adaptive time interval".into());
    }
    let mut rejected = 0;
    loop {
        if time + dt == time {
            return Err("outer timestep cannot advance physical time".into());
        }
        match trial(dt) {
            Ok(report) => {
                return Ok(AcceptedStep {
                    dt_s: dt,
                    rejected,
                    report,
                });
            }
            Err(StepError::StepTooLarge) => {
                dt *= 0.5;
                rejected += 1;
            }
            Err(StepError::Model(s)) => return Err(s),
        }
    }
}
/// Retry only a typed numerical split rejection. The state is transactional,
/// and the prescribed current is reevaluated at each trial's own midpoint.
pub fn advance_pulse_with<F>(
    grid: &Grid,
    cells: &mut [Cell],
    time_s: f64,
    dt_s: f64,
    peak_a: f64,
    b: f64,
    mixture_slip_walls: bool,
    mut coefficients: F,
) -> Result<AcceptedStep, String>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    pulse(time_s, peak_a)?;
    accept_step(time_s, dt_s, |h| {
        advance_with_walls_checked(
            grid,
            cells,
            pulse(time_s + 0.5 * h, peak_a)?,
            b,
            h,
            mixture_slip_walls,
            &mut coefficients,
        )
    })
}
/// Linear interpolation at the experimental midplane; no nearest-cell switch.
pub fn separation(grid: &Grid, cells: &[Cell]) -> Result<f64, String> {
    let ratio = |radius: f64| -> Result<f64, String> {
        let f = radius / grid.dr - 0.5;
        let j = f.floor() as usize;
        let w = f - j as f64;
        if f < 0. || j + 1 >= grid.nr {
            return Err("probe outside resolved midplane".into());
        }
        let a = grid.index(j, grid.nz - 1).ok_or("probe in electrode")?;
        let b = grid.index(j + 1, grid.nz - 1).ok_or("probe in electrode")?;
        let ns = |s: usize| {
            (1. - w) * cells[a].neutrals[s].number_density_m3
                + w * cells[b].neutrals[s].number_density_m3
        };
        Ok(ns(1) / ns(0))
    };
    Ok(ratio(0.17)? / ratio(0.08)?)
}
#[cfg(test)]
mod tests {
    use super::*;
    fn shared_fixture() -> (Grid, Vec<Cell>) {
        let grid = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.,
                cathode_length: 0.,
            },
            2,
            2,
        )
        .unwrap();
        let mut cells = vec![Cell::published_cold(); grid.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.electron_density_m3 = 1e18;
            c.electron_temperature_ev = 2.;
            c.ion_temperature_ev = 0.1 + i as f64 * 0.01;
            c.ion_azimuthal_velocity_m_s = 100.;
            c.neutrals[0].velocity_m_s[1] = -10.;
            c.neutrals[0].velocity_m_s[2] = 3.;
            c.neutrals[1].velocity_m_s[2] = -2.;
        }
        (grid, cells)
    }
    #[test]
    fn shared_refreshes_each_split_stage_and_installs_source_heat_once() {
        let (g, initial) = shared_fixture();
        let table = elastic();
        let dt = 1e-9;
        let eval = |c: &Cell| discharge_coefficients::evaluate(c.coefficients_state(0.), &table);
        let coeff = |s: &[Cell]| s.iter().map(&eval).collect::<Result<Vec<_>, _>>().unwrap();
        let mut expected = initial.clone();
        let source = crate::discharge_dynamic_grid::advance(
            &g,
            &mut expected,
            &coeff(&initial),
            dt,
            0.,
            1e-10,
        )
        .unwrap();
        assert!(source.heat_j.iter().sum::<f64>() > 0.);
        let source_state = expected.clone();
        let c = coeff(&expected);
        discharge_plasma::advance(&g, &mut expected, &c, &vec![0.; initial.len()], dt).unwrap();
        let plasma_state = expected.clone();
        let c = coeff(&expected);
        crate::discharge_ion_heat::advance(&g, &mut expected, &c, dt).unwrap();
        let conduction_state = expected;
        let mut seen = Vec::new();
        let mut cells = initial.clone();
        let report = advance_shared_with_walls_checked(&g, &mut cells, 0., 0., dt, false, |c| {
            seen.push(*c);
            eval(c)
        })
        .unwrap();
        let n = initial.len();
        assert_eq!(seen.len(), 4 * n);
        assert_eq!(&seen[..n], &initial);
        assert_eq!(&seen[n..2 * n], &source_state);
        assert_eq!(&seen[2 * n..3 * n], &plasma_state);
        assert_eq!(&seen[3 * n..], &conduction_state);
        assert!(
            plasma_state
                .iter()
                .zip(&source_state)
                .any(|(a, b)| a.electron_density_m3 != b.electron_density_m3
                    || a.neutrals[0].number_density_m3 != b.neutrals[0].number_density_m3)
        );
        assert_ne!(
            source_state[0].electron_temperature_ev,
            initial[0].electron_temperature_ev
        );
        assert_eq!(report.plasma.joule_j, 0.);
        assert_eq!(report.source.heat_j, source.heat_j);
        assert_eq!(
            report.source.numerical_damping_j,
            source.numerical_damping_j
        );
        assert_eq!(report.neutral_diffusion_steps, report.neutral.substeps);
        assert!(report.neutral.substeps > 0);
        assert!(report.neutral.friction_heat_j > 0.);
        assert!(report.heavy_particle_relative_residual.abs() < 1e-12);
        let raw = report.energy_change_j - report.source.boundary_energy_j
            + report.plasma.radiation_source_j
            + report.plasma.sheath_heat_j
            + report.neutral_diffusion.wall_conductive_heat_j
            + report.neutral_diffusion.wall_slip_energy_j;
        assert_eq!(report.physical_energy_defect_j, raw);
    }
    #[test]
    fn shared_unsupported_candidate_is_retryable_and_transactional() {
        let (g, mut cells) = shared_fixture();
        let table = elastic();
        for c in &mut cells {
            c.electron_density_m3 = 1e19;
            c.ion_azimuthal_velocity_m_s = 1e6;
            for n in &mut c.neutrals {
                n.number_density_m3 = 1e19;
                n.velocity_m_s = [0.; 3];
            }
        }
        let initial = cells.clone();
        assert!(discharge_neutral::supports_exchange(&g, &cells).unwrap());
        let result = advance_shared_with_walls_checked(&g, &mut cells, 0., 0., 1e-7, false, |c| {
            discharge_coefficients::evaluate(c.coefficients_state(0.), &table)
        });
        assert!(matches!(result, Err(StepError::StepTooLarge)), "{result:?}");
        assert_eq!(cells, initial);
    }
    #[test]
    fn shared_errors_preserve_cells_and_do_not_hide_field_conflicts() {
        let (g, initial) = shared_fixture();
        let table = elastic();
        let mut cells = initial.clone();
        let mut calls = 0;
        let result = advance_shared_with_walls_checked(&g, &mut cells, 0., 0.5, 1e-9, false, |c| {
            calls += 1;
            discharge_coefficients::evaluate(c.coefficients_state(0.), &table)
        });
        assert!(matches!(result,Err(StepError::Model(s)) if s.contains("magnetic field")));
        assert_eq!(cells, initial);
        assert_eq!(calls, 1);
        let result = advance_shared_with_walls_checked(&g, &mut cells, 0., 0., 1e-9, false, |c| {
            let mut q = discharge_coefficients::evaluate(c.coefficients_state(0.), &table)?;
            q.material.electron_density_m3 *= 2.;
            Ok(q)
        });
        assert!(matches!(result, Err(StepError::Model(_))));
        assert_eq!(cells, initial);
        let mut evaluations = 0;
        let result = advance_shared_with_walls_checked(&g, &mut cells, 0., 0., 1e-9, false, |c| {
            evaluations += 1;
            if evaluations == initial.len() + 1 {
                return Err("post-source coefficient failure".into());
            }
            discharge_coefficients::evaluate(c.coefficients_state(0.), &table)
        });
        assert!(matches!(result,Err(StepError::Model(s)) if s=="post-source coefficient failure"));
        assert_eq!(evaluations, initial.len() + 1);
        assert_eq!(cells, initial);
        for c in &mut cells {
            for n in &mut c.neutrals {
                n.temperature_ev = 70000. * crate::discharge_state::KB / EV_J;
            }
        }
        let old = cells.clone();
        let mut called = false;
        let result = advance_shared_with_walls_checked(&g, &mut cells, 0., 0., 1e-9, false, |_| {
            called = true;
            Err("must preflight".into())
        });
        assert!(matches!(result,Err(StepError::Model(s)) if s.contains("accepted neutral")));
        assert!(!called);
        assert_eq!(cells, old);
    }
    #[test]
    fn common_radial_impulse_has_exact_work_and_no_duplicate_heat() {
        let mut cell = Cell::published_cold();
        cell.neutrals[0].velocity_m_s[0] = 7.0;
        cell.neutrals[1].velocity_m_s[0] = -3.0;
        let old = cell;
        let force = -2.3;
        let dt = 1e-7;
        let kinetic = |c: &Cell| {
            c.neutrals
                .iter()
                .zip(crate::discharge_state::MASSES)
                .map(|(s, m)| 0.5 * m * s.number_density_m3 * s.velocity_m_s[0].powi(2))
                .sum::<f64>()
        };
        let drag = 1e-4;
        let report = radial_impulse(&mut cell, force, drag, dt).unwrap();
        let delta = (old.gas_velocity()[0] + dt * force / old.mass_density())
            / (1.0 + dt * drag / old.mass_density())
            - old.gas_velocity()[0];
        assert!((cell.gas_velocity()[0] - old.gas_velocity()[0] - delta).abs() < 1e-12);
        assert!(
            (kinetic(&cell) - kinetic(&old) + report.damping_j_m3 - report.endpoint_work_j_m3)
                .abs()
                < 1e-15
        );
        assert!(report.residual_j_m3.abs() < 1e-15);
        for s in 0..2 {
            assert_eq!(
                cell.neutrals[s].temperature_ev,
                old.neutrals[s].temperature_ev
            );
        }
        assert_eq!(cell.electron_temperature_ev, old.electron_temperature_ev);
        assert_eq!(cell.ion_temperature_ev, old.ion_temperature_ev);
        assert!(
            (cell.neutrals[0].velocity_m_s[0] - cell.neutrals[1].velocity_m_s[0] - 10.0).abs()
                < 1e-12
        );
    }
    #[test]
    fn stiff_full_radial_brake_relaxes_without_explicit_overshoot() {
        let mut cell = Cell::published_cold();
        for neutral in &mut cell.neutrals {
            neutral.velocity_m_s[0] = 1000.0;
        }
        let dt = 1e-7;
        let drag = 1e12 * cell.mass_density() / dt;
        let equilibrium = -3.0;
        let r = radial_impulse(&mut cell, drag * equilibrium, drag, dt).unwrap();
        assert!((cell.gas_velocity()[0] - equilibrium).abs() < 2e-9);
        assert!(r.damping_j_m3 > 0.0);
        assert!(r.residual_j_m3.abs() < 1e-12 * r.damping_j_m3);
    }
    #[test]
    fn unsupported_candidate_retries_but_unsupported_accepted_state_is_terminal() {
        let g = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            4,
            4,
        )
        .unwrap();
        let accepted = vec![Cell::published_cold(); g.centers.len()];
        let snapshot = accepted.clone();
        let mut candidate = accepted.clone();
        for c in &mut candidate {
            for s in &mut c.neutrals {
                s.temperature_ev = 70000.0 * crate::discharge_state::KB / EV_J;
            }
        }
        assert!(discharge_neutral::supports_exchange(&g, &accepted).unwrap());
        assert!(!discharge_neutral::supports_exchange(&g, &candidate).unwrap());
        assert!(matches!(
            check_exchange_candidate(&g, &accepted, &candidate),
            Err(StepError::StepTooLarge)
        ));
        assert!(matches!(
            check_exchange_candidate(&g, &candidate, &accepted),
            Err(StepError::Model(_))
        ));
        let step = accept_step(0.0, 1e-6, |h| {
            let trial = if h > 2.5e-7 { &candidate } else { &accepted };
            check_exchange_candidate(&g, &accepted, trial)?;
            Ok(Report::default())
        })
        .unwrap();
        assert_eq!(step.rejected, 2);
        assert_eq!(step.dt_s, 2.5e-7);
        assert_eq!(accepted, snapshot);
        let mut unsupported = candidate.clone();
        let old = unsupported.clone();
        let mut evaluated = false;
        assert!(
            matches!(advance_with_walls_checked(&g,&mut unsupported,0.0,0.5,1e-9,false,|_|{
            evaluated=true;Err("should not evaluate material".into())
        }),Err(StepError::Model(message)) if message.contains("accepted neutral state"))
        );
        assert!(!evaluated);
        assert_eq!(unsupported, old);
    }
    #[test]
    fn pulse_and_probes() {
        assert!((pulse(0.003, 760.).unwrap() - 760.).abs() < 1e-12);
        assert_eq!(pulse(0., 760.).unwrap(), 0.);
        assert!(pulse(-1., 760.).is_err());
        assert_eq!(step_count(1e-4, 1e-6).unwrap(), 100);
        assert_eq!(step_count(1.005e-4, 1e-6).unwrap(), 101);
        assert!(step_count(1., 0.).is_err());
        let g = Grid::new(crate::discharge::Geometry::PUBLISHED, 72, 34).unwrap();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.neutrals[1].number_density_m3 *= 1. + g.centers[i][0];
        }
        assert!((separation(&g, &cells).unwrap() - 1.17 / 1.08).abs() < 1e-14);
    }
    fn elastic() -> ElasticTable {
        ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap()
    }
    #[test]
    fn coupled_particle_conservation_and_transactional_failure() {
        let g = Grid::new(crate::discharge::Geometry::PUBLISHED, 72, 34).unwrap();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let table = elastic();
        let r = advance(&g, &mut cells, &table, 1., 0.5, 1e-7).unwrap();
        assert!(r.heavy_particle_relative_residual.abs() < 1e-12);
        assert!(r.electrical_relative_residual < 1e-10);
        assert!(cells.iter().any(|c| c.gas_velocity()[1] > 0.));
        assert!(r.joule_energy_j > 0.);
        assert_eq!(r.neutral_diffusion_steps, r.neutral_substeps);
        assert!(r.ion_viscosity.ion_heat_j >= 0.);
        assert!(r.ion_viscosity.energy_residual_j.abs() < 1e-12);
        assert!(r.neutral_diffusion.energy_balance_residual_j.abs() < 1e-9);
        assert!(r.physical_energy_defect_j.is_finite());
        assert!(r.radial_numerical_damping_j >= 0.0);
        assert!(r.radial_source_work_residual_j.abs() < 1e-14);
        assert!(
            (r.frozen_angular_work_j + r.frozen_radial_work_j
                - r.boundary_mechanical_mismatch_j
                - (r.electrical_energy_j - r.joule_energy_j))
                .abs()
                < 1e-10
        );

        let before = cells.clone();
        assert!(
            advance_with(&g, &mut cells, 1., 0.5, 1e-7, |_| Err(
                "unqualified material".into()
            ))
            .is_err()
        );
        assert_eq!(cells, before);
    }
    #[test]
    fn moving_gas_deposits_full_tensor_joule_heat_once() {
        let g = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            4,
            4,
        )
        .unwrap();
        let table = elastic();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, cell) in cells.iter_mut().enumerate() {
            for s in &mut cell.neutrals {
                s.velocity_m_s[0] = 100.0 * g.centers[i][0] / g.geometry.radius;
            }
        }
        let c: Vec<_> = cells
            .iter()
            .map(|cell| {
                discharge_coefficients::evaluate(cell.coefficients_state(0.5), &table).unwrap()
            })
            .collect();
        let ur: Vec<_> = cells.iter().map(|cell| cell.gas_velocity()[0]).collect();
        let field =
            Electrical::assemble_full(g.clone(), &c, &ur, &vec![0.0; cells.len()], 0.5, 0.0)
                .unwrap();
        let solution = field.solve(1e-10, 100000).unwrap();
        let deposited = field.deposition(&solution, &c).unwrap();
        let dt = 1e-9;
        let expected: f64 = deposited
            .electron_joule_w_m3
            .iter()
            .enumerate()
            .map(|(i, q)| dt * q * g.volume(i))
            .sum();
        let report = advance(&g, &mut cells, &table, 0.0, 0.5, dt).unwrap();
        assert!(expected > 0.0);
        assert!((report.plasma.joule_j / expected - 1.0).abs() < 1e-12);
        assert!((report.joule_energy_j / (solution.joule_power_w * dt) - 1.0).abs() < 1e-12);
        assert!(report.radial_numerical_damping_j > 0.0);
        assert!(report.angular_constitutive_work_mismatch_j.is_finite());
    }
    #[test]
    fn coupled_cold_start_time_refinement() {
        let g = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.,
                cathode_length: 0.,
            },
            4,
            4,
        )
        .unwrap();
        let table = elastic();
        let mut energy = vec![];
        for steps in [1, 2, 4, 8] {
            let mut cells = vec![Cell::published_cold(); g.centers.len()];
            for _ in 0..steps {
                advance(&g, &mut cells, &table, 0., 0.5, 1e-7 / steps as f64).unwrap();
            }
            energy.push(inventory(&g, &cells).1);
        }
        let errors: Vec<_> = energy.windows(2).map(|w| (w[1] - w[0]).abs()).collect();
        assert!(errors[2] < errors[1] && errors[1] < errors[0], "{errors:?}");
    }
    #[test]
    fn outer_retry_preserves_clock_and_propagates_model_limits() {
        let mut seen = vec![];
        let accepted = accept_step(1e-3, 1e-6, |h| {
            seen.push(h);
            if h > 2.5e-7 {
                Err(StepError::StepTooLarge)
            } else {
                Ok(Report::default())
            }
        })
        .unwrap();
        assert_eq!(seen, vec![1e-6, 5e-7, 2.5e-7]);
        assert_eq!(accepted.dt_s, 2.5e-7);
        assert_eq!(accepted.rejected, 2);
        let mut calls = 0;
        let error = accept_step(0., 1e-6, |_| {
            calls += 1;
            Err(StepError::Model("collision data unsupported".into()))
        })
        .unwrap_err();
        assert_eq!(calls, 1);
        assert_eq!(error, "collision data unsupported");
        assert!(accept_step(1., f64::EPSILON / 4., |_| Ok(Report::default())).is_err());
    }
}
