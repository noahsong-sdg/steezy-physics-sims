//! Common nonlinear momentum/thermal endpoint with conservative chemistry.
//! Every nonlinear iteration advances from the same old populations/state.
//! Reactions and conservative population transport follow once. Ion viscosity
//! and meridional acoustic transport remain declared split stages.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_coupled_momentum, discharge_coupled_thermal, discharge_neutral, discharge_plasma,
    discharge_state::{Cell, EV_J},
    discharge_transient::{inventory, SharedReport, StepError},
};
fn temperatures(c: &Cell) -> [f64; 4] {
    [
        c.electron_temperature_ev,
        c.ion_temperature_ev,
        c.neutrals[0].temperature_ev,
        c.neutrals[1].temperature_ev,
    ]
}
fn install(c: &mut Cell, t: [f64; 4]) {
    c.electron_temperature_ev = t[0];
    c.ion_temperature_ev = t[1];
    c.neutrals[0].temperature_ev = t[2];
    c.neutrals[1].temperature_ev = t[3];
}
/// Total heavy angular momentum, including the independently counted ion masses.
fn angular_inventory(grid: &Grid, cells: &[Cell]) -> f64 {
    cells
        .iter()
        .enumerate()
        .map(|(i, c)| {
            let momentum = c.electron_density_m3 * c.ion_mass() * c.ion_azimuthal_velocity_m_s
                + c.neutrals
                    .iter()
                    .zip(crate::discharge_state::MASSES)
                    .map(|(n, m)| n.number_density_m3 * m * n.velocity_m_s[1])
                    .sum::<f64>();
            grid.volume(i) * grid.centers[i][0] * momentum
        })
        .sum()
}
fn distance(a: &[Cell], b: &[Cell]) -> f64 {
    let mut error = 0.0_f64;
    for (a, b) in a.iter().zip(b) {
        for s in 0..2 {
            let (x, y) = (
                a.neutrals[s].number_density_m3,
                b.neutrals[s].number_density_m3,
            );
            error = error.max((x - y).abs() / x.abs().max(y.abs()));
        }
        for (x, y) in temperatures(a).into_iter().zip(temperatures(b)) {
            error = error.max((x - y).abs() / (1e-8 + x.abs().max(y.abs())));
        }
        let va = [
            a.ion_azimuthal_velocity_m_s,
            a.neutrals[0].velocity_m_s[0],
            a.neutrals[0].velocity_m_s[1],
            a.neutrals[0].velocity_m_s[2],
            a.neutrals[1].velocity_m_s[0],
            a.neutrals[1].velocity_m_s[1],
            a.neutrals[1].velocity_m_s[2],
        ];
        let vb = [
            b.ion_azimuthal_velocity_m_s,
            b.neutrals[0].velocity_m_s[0],
            b.neutrals[0].velocity_m_s[1],
            b.neutrals[0].velocity_m_s[2],
            b.neutrals[1].velocity_m_s[0],
            b.neutrals[1].velocity_m_s[1],
            b.neutrals[1].velocity_m_s[2],
        ];
        for (x, y) in va.into_iter().zip(vb) {
            error = error.max((x - y).abs() / (1.0 + x.abs().max(y.abs())));
        }
    }
    error
}
/// Transactional stage. Unsupported accepted inputs are terminal model errors;
/// failure to find a supported common endpoint requests a smaller outer step.
pub fn advance<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current: f64,
    b: f64,
    dt: f64,
    slip: bool,
    evaluate: F,
) -> Result<SharedReport, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_endpoint(
        grid,
        cells,
        current,
        b,
        dt,
        slip,
        false,
        evaluate,
        &mut |_, _, _| {},
    )
}
/// Common conservative spatial and stiff-source endpoint. This is opt-in until
/// whole-step refinement qualifies it against the retained split model.
pub fn advance_spatial<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current: f64,
    b: f64,
    dt: f64,
    slip: bool,
    evaluate: F,
) -> Result<SharedReport, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_endpoint(
        grid,
        cells,
        current,
        b,
        dt,
        slip,
        true,
        evaluate,
        &mut |_, _, _| {},
    )
}
/// Read-only diagnostic snapshots of completed substages. Snapshots may precede
/// a later transactional failure; they are not accepted integration states.
pub fn advance_observed<F, O>(
    grid: &Grid,
    cells: &mut [Cell],
    current: f64,
    b: f64,
    dt: f64,
    slip: bool,
    spatial: bool,
    evaluate: F,
    mut observer: O,
) -> Result<SharedReport, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
    O: FnMut(&'static str, &[Cell], &SharedReport),
{
    advance_endpoint(
        grid,
        cells,
        current,
        b,
        dt,
        slip,
        spatial,
        evaluate,
        &mut observer,
    )
}
fn spatial_error(error: discharge_neutral::Error) -> StepError {
    match error {
        discharge_neutral::Error::StepTooLarge => StepError::StepTooLarge,
        discharge_neutral::Error::Domain(s) => StepError::Model(s),
    }
}
fn advance_endpoint<F>(
    grid: &Grid,
    cells: &mut [Cell],
    current: f64,
    b: f64,
    dt: f64,
    slip: bool,
    spatial: bool,
    mut evaluate: F,
    observer: &mut dyn FnMut(&'static str, &[Cell], &SharedReport),
) -> Result<SharedReport, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    if cells.len() != grid.centers.len()
        || !dt.is_finite()
        || dt <= 0.0
        || !current.is_finite()
        || !b.is_finite()
    {
        return Err("invalid coupled stage fields".into());
    }
    for c in cells.iter() {
        c.validate()?;
    }
    if !discharge_neutral::supports_exchange(grid, cells)? {
        return Err("unsupported accepted neutral temperatures".into());
    }
    let mut coefficients = |state: &[Cell]| -> Result<Vec<Coefficients>, StepError> {
        state
            .iter()
            .map(|c| {
                let value = evaluate(c)?;
                if value.material.magnetic_field_t != b {
                    return Err("coupled coefficient magnetic field mismatch".into());
                }
                Ok(value)
            })
            .collect()
    };
    coefficients(cells)?;
    let before_isotopes =
        crate::discharge_population_transport::represented_isotope_inventory(grid, cells);
    let before = inventory(grid, cells);
    let old = cells.to_vec();
    let mut guess = old.clone();
    for c in cells.iter() {
        discharge_plasma::chemistry_source(c, dt)?;
    }
    let mut accepted = None;
    let mut previous_error = f64::INFINITY;
    for iteration in 1..=80 {
        let prepared = if spatial {
            Some(crate::discharge_spatial::prepare(grid, &old, &guess, dt).map_err(spatial_error)?)
        } else {
            None
        };
        let (base, endpoint) = match &prepared {
            Some(p) => (p.base.as_slice(), p.endpoint.as_slice()),
            None => (old.as_slice(), guess.as_slice()),
        };
        let coeff = coefficients(endpoint)?;
        let mut momentum = discharge_coupled_momentum::solve_with_reactions(
            grid, base, endpoint, &coeff, dt, current, 1e-10, slip,
        )?;
        let mut candidate = base.to_vec();
        momentum.apply(&mut candidate)?;
        // `apply` is the legacy public combined installer. Replace its temporary
        // temperatures before evaluating sources; heat enters the common solve once.
        for (c, g) in candidate.iter_mut().zip(&guess) {
            install(c, temperatures(g));
        }
        let mut power: Vec<[f64; 4]> = momentum
            .cell_heat_j_m3()
            .iter()
            .map(|q| q.map(|v| v / dt))
            .collect();
        if let Some(p) = &prepared {
            let spatial_power = p.thermal_power(grid, &candidate).map_err(spatial_error)?;
            for (q, a) in power.iter_mut().zip(spatial_power) {
                for k in 0..4 {
                    q[k] += a[k];
                }
            }
        }
        let mut loss = vec![[0.0; 4]; cells.len()];
        for i in 0..cells.len() {
            let source = discharge_plasma::chemistry_source(&candidate[i], dt)?;
            let mut perturbed = candidate[i];
            let delta = (candidate[i].electron_temperature_ev * 1e-5).max(1e-8);
            perturbed.electron_temperature_ev += delta;
            let upper = discharge_plasma::chemistry_source(&perturbed, dt)?;
            // A nonnegative Jacobian stabilizer cancels at convergence. The
            // signed chemistry source itself is never clipped or compensated.
            let slope = ((upper.electron_loss_w_m3 - source.electron_loss_w_m3) / delta).max(0.0);
            loss[i][0] = slope;
            power[i][0] +=
                -source.electron_loss_w_m3 + slope * candidate[i].electron_temperature_ev;
        }
        let paths = if slip {
            Some(crate::discharge_neutral_diffusion::mixture_mean_free_paths(
                &candidate,
            )?)
        } else {
            None
        };
        let thermal = discharge_coupled_thermal::solve_with_reactions(
            grid,
            base,
            &candidate,
            &coeff,
            &power,
            &loss,
            dt,
            paths.as_deref(),
            1e-11,
        )
        .map_err(|error| match error {
            discharge_coupled_thermal::Error::Domain(message) => StepError::Model(message),
            discharge_coupled_thermal::Error::NumericalNonconvergence
            | discharge_coupled_thermal::Error::NonpositiveTrialEndpoint => StepError::StepTooLarge,
        })?;
        for (c, t) in candidate.iter_mut().zip(&thermal.temperatures_ev) {
            install(c, *t);
            c.validate()?;
        }
        if !discharge_neutral::supports_exchange(grid, &candidate)? {
            return Err(StepError::StepTooLarge);
        }
        let mut chemistry_residual = 0.0;
        let mut chemistry_error = 0.0_f64;
        for i in 0..cells.len() {
            let final_loss =
                discharge_plasma::chemistry_source(&candidate[i], dt)?.electron_loss_w_m3;
            let realized_loss = momentum.cell_heat_j_m3()[i][0] / dt - power[i][0]
                + loss[i][0] * candidate[i].electron_temperature_ev;
            let difference = (final_loss - realized_loss) * dt;
            chemistry_residual += difference * grid.volume(i);
            chemistry_error = chemistry_error.max(
                difference.abs()
                    / (1.5
                        * old[i].electron_density_m3
                        * EV_J
                        * candidate[i].electron_temperature_ev),
            );
        }
        let error = distance(&candidate, &guess);
        if error < 1e-9 && chemistry_error < 1e-10 {
            let spatial_report = if let Some(p) = &prepared {
                let report = p
                    .finish(grid, &old, &candidate, &mut momentum.report)
                    .map_err(spatial_error)?;
                if report
                    .continuity_residual
                    .max(report.momentum_residual)
                    .max(report.energy_residual)
                    > 1e-9
                {
                    return Err(StepError::StepTooLarge);
                }
                report
            } else {
                crate::discharge_spatial::Report::default()
            };
            accepted = Some((
                candidate,
                momentum.report,
                thermal,
                iteration,
                chemistry_residual,
                spatial_report,
            ));
            break;
        }
        let damping = if error > previous_error { 0.5 } else { 1.0 };
        previous_error = error;
        for (g, c) in guess.iter_mut().zip(candidate) {
            let t = std::array::from_fn(|k| {
                (1.0 - damping) * temperatures(g)[k] + damping * temperatures(&c)[k]
            });
            install(g, t);
            g.ion_azimuthal_velocity_m_s = (1.0 - damping) * g.ion_azimuthal_velocity_m_s
                + damping * c.ion_azimuthal_velocity_m_s;
            for s in 0..2 {
                g.neutrals[s].number_density_m3 = (1.0 - damping) * g.neutrals[s].number_density_m3
                    + damping * c.neutrals[s].number_density_m3;
                for d in 0..3 {
                    g.neutrals[s].velocity_m_s[d] = (1.0 - damping) * g.neutrals[s].velocity_m_s[d]
                        + damping * c.neutrals[s].velocity_m_s[d];
                }
            }
        }
    }
    let Some((mut next, source, thermal, iterations, chemistry_residual, spatial_report)) =
        accepted
    else {
        return Err(StepError::StepTooLarge);
    };
    let mut report = SharedReport {
        source,
        spatial: spatial_report,
        current_a: current,
        nonlinear_iterations: iterations,
        chemistry_source_residual_j: chemistry_residual,
        coupled_thermal_residual_j: thermal.energy_balance_residual_j,
        ..SharedReport::default()
    };
    observer("common", &next, &report);
    report.plasma = discharge_plasma::advance_net_reactions(grid, &mut next, dt)?;
    observer("reactions", &next, &report);
    report.plasma.sheath_heat_j = thermal.boundary_outflow_j[0];
    report.neutral_diffusion.wall_conductive_heat_j =
        thermal.boundary_outflow_j[2] + thermal.boundary_outflow_j[3];
    report.neutral_diffusion.wall_slip_energy_j = report.source.angular_wall_loss_j;
    report.neutral_diffusion.wall_angular_momentum_kg_m2_s =
        report.source.angular_wall_momentum_outflow_kg_m2_s;
    let coeff = coefficients(&next)?;
    let density = discharge_plasma::ambipolar_density_transport(grid, &next, &coeff, dt)?;
    let population = crate::discharge_population_transport::advance(grid, &mut next, &density)?;
    report.population_wall_energy_j = population.wall_energy_out_j;
    report.plasma.density_transport_energy_change_j = population.energy_change_j;
    report.plasma.wall_recycled_particles = population.wall_recycled_particles;
    report.population = population;
    observer("population", &next, &report);
    let coeff = coefficients(&next)?;
    report.ion_viscosity = crate::discharge_ion_viscosity::advance(grid, &mut next, &coeff, dt)?;
    observer("ion_viscosity", &next, &report);
    if !spatial {
        report.neutral = match discharge_neutral::advance_acoustic_only_checked(grid, &mut next, dt)
        {
            Ok(r) => r,
            Err(discharge_neutral::Error::StepTooLarge) => return Err(StepError::StepTooLarge),
            Err(discharge_neutral::Error::Domain(s)) => return Err(StepError::Model(s)),
        };
    }
    if !spatial {
        observer("acoustic", &next, &report);
    }
    let after_isotopes =
        crate::discharge_population_transport::represented_isotope_inventory(grid, &next);
    report.isotope_inventory_change_particles =
        std::array::from_fn(|s| after_isotopes[s] - before_isotopes[s]);
    report.mass_change_kg = report
        .isotope_inventory_change_particles
        .iter()
        .zip(crate::discharge_state::MASSES)
        .map(|(n, m)| n * m)
        .sum();
    report.angular_momentum_change_kg_m2_s =
        angular_inventory(grid, &next) - angular_inventory(grid, &old);
    report.applied_angular_impulse_kg_m2_s = dt * report.source.torque_nm;
    report.wall_angular_momentum_outflow_kg_m2_s =
        report.source.angular_wall_momentum_outflow_kg_m2_s
            + report.population.wall_angular_momentum_out_kg_m2_s
            + report.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s;
    report.angular_momentum_residual_kg_m2_s = report.angular_momentum_change_kg_m2_s
        + report.wall_angular_momentum_outflow_kg_m2_s
        - report.applied_angular_impulse_kg_m2_s;
    let after = inventory(grid, &next);
    report.energy_change_j = after.1 - before.1;
    report.heavy_particle_relative_residual = (after.0 - before.0) / before.0;
    report.physical_energy_defect_j = report.energy_change_j - report.source.boundary_energy_j
        + report.plasma.radiation_source_j
        + report.plasma.sheath_heat_j
        + report.population_wall_energy_j
        + report.neutral_diffusion.wall_conductive_heat_j
        + report.neutral_diffusion.wall_slip_energy_j;
    report.modeled_energy_residual_j = report.physical_energy_defect_j
        - report.source.neutral_thermal_force_work_j
        - report.neutral.thermal_force_work_j;
    if !report.physical_energy_defect_j.is_finite() {
        return Err("nonfinite coupled energy ledger".into());
    }
    cells.copy_from_slice(&next);
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn grid() -> Grid {
        Grid::new(
            crate::discharge::Geometry {
                radius: 0.02,
                length: 0.04,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            2,
            2,
        )
        .unwrap()
    }
    fn coefficients(c: &Cell) -> Result<Coefficients, String> {
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        crate::discharge_coefficients::evaluate(c.coefficients_state(0.0), &table)
    }
    #[test]
    fn observer_is_read_only_and_records_stage_order() {
        let g = grid();
        for spatial in [false, true] {
            let mut plain = vec![Cell::published_cold(); g.centers.len()];
            let mut watched = plain.clone();
            let mut names = Vec::new();
            let a = advance_endpoint(
                &g,
                &mut plain,
                0.,
                0.,
                1e-10,
                false,
                spatial,
                coefficients,
                &mut |_, _, _| {},
            )
            .unwrap();
            let b = advance_observed(
                &g,
                &mut watched,
                0.,
                0.,
                1e-10,
                false,
                spatial,
                coefficients,
                |name, _, _| names.push(name),
            )
            .unwrap();
            assert_eq!(format!("{plain:?}"), format!("{watched:?}"));
            assert_eq!(a.energy_change_j.to_bits(), b.energy_change_j.to_bits());
            let mut expected = vec!["common", "reactions", "population", "ion_viscosity"];
            if !spatial {
                expected.push("acoustic");
            }
            assert_eq!(names, expected);
        }
    }
    #[test]
    fn common_stage_has_single_chemistry_population_and_energy_ledger() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let before = inventory(&g, &cells);
        let r = advance(&g, &mut cells, 0.0, 0.0, 1e-10, false, coefficients).unwrap();
        let after = inventory(&g, &cells);
        assert!(r.nonlinear_iterations > 0 && r.nonlinear_iterations < 20);
        assert!(r.plasma.radiation_source_j > 0.0 && r.population_wall_energy_j > 0.0);
        assert!(r.heavy_particle_relative_residual.abs() < 1e-10);
        assert!((r.energy_change_j - (after.1 - before.1)).abs() < 1e-20);
        assert!(r.chemistry_source_residual_j.abs() < 1e-11 * before.1);
        assert!(
            r.physical_energy_defect_j.abs() < 1e-8 * before.1,
            "{}",
            r.physical_energy_defect_j
        );
        assert_eq!(r.neutral_diffusion_steps, 0);
        assert_eq!(r.neutral.friction_heat_j, 0.0);
        assert_eq!(r.neutral.thermal_force_work_j, 0.0);
        assert_eq!(
            r.modeled_energy_residual_j,
            r.physical_energy_defect_j - r.source.neutral_thermal_force_work_j
        );
    }
    #[test]
    fn common_meridional_force_is_reported_once_and_acoustic_stage_has_no_sources() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.neutrals[0].temperature_ev *= 1.0 + 0.05 * i as f64;
            c.neutrals[1].temperature_ev *= 1.0 + 0.03 * i as f64;
            c.neutrals[0].velocity_m_s[2] = 2.0;
            c.neutrals[1].velocity_m_s[2] = -1.0;
        }
        let r = advance(&g, &mut cells, 0.0, 0.0, 1e-10, false, coefficients).unwrap();
        assert!(r.source.neutral_thermal_force_work_j != 0.0);
        assert!(r.source.hd_meridional_heat_j.iter().sum::<f64>() > 0.0);
        assert_eq!(r.neutral.friction_heat_j, 0.0);
        assert_eq!(r.neutral.thermal_force_work_j, 0.0);
        assert_eq!(
            r.modeled_energy_residual_j,
            r.physical_energy_defect_j - r.source.neutral_thermal_force_work_j
        );
    }
    #[test]
    fn adaptive_coupled_entrypoint_records_only_accepted_common_stages() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let mut observed = 0;
        let options = crate::discharge_evolving::Options {
            start_time_s: 0.0,
            duration_s: 1e-10,
            initial_dt_s: 1e-10,
            relative_tolerance: 1e-3,
            temperature_absolute_k: 1e-3,
            velocity_absolute_m_s: 1e-3,
            density_absolute_m3: 1e10,
            max_trials: 100,
            peak_current_a: 0.0,
            magnetic_field_t: 0.0,
            mixture_slip_walls: false,
        };
        let report = crate::discharge_evolving::run_coupled(
            &g,
            &mut cells,
            options,
            coefficients,
            |_, _, _, steps, error| {
                assert!(error <= 1.0);
                assert!(steps.iter().all(|s| s.nonlinear_iterations > 0));
                observed += 1;
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(report.accepted_steps, observed);
        assert!(observed > 0);
        assert_eq!(report.final_time_s, options.duration_s);
        assert!(report.wall_loss_j > 0.0);
    }
    #[test]
    fn common_spatial_stage_preserves_isotopes_and_has_one_energy_ledger() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.neutrals[0].number_density_m3 *= 1.0 + 0.03 * i as f64;
            c.neutrals[1].number_density_m3 *= 1.0 + 0.02 * i as f64;
            c.neutrals[0].velocity_m_s[0] = 0.2;
            c.neutrals[1].velocity_m_s[0] = -0.1;
        }
        let initial = inventory(&g, &cells);
        let r = advance_spatial(&g, &mut cells, 0.0, 0.0, 1e-10, false, coefficients).unwrap();
        assert!(r.spatial.continuity_residual < 1e-9);
        assert!(r.spatial.spatial_momentum_work_j != 0.0);
        assert!(r.spatial.spatial_energy_j.abs() < 1e-12 * initial.1);
        assert!(r.source.energy_residual_j.abs() < 1e-8 * initial.1);
        assert!(r.physical_energy_defect_j.abs() < 1e-8 * initial.1);
        assert_eq!(r.neutral.friction_heat_j, 0.0);
        assert_eq!(r.neutral.thermal_force_work_j, 0.0);
        for change in r.isotope_inventory_change_particles {
            assert!(change.abs() < 1e-9 * initial.0);
        }
    }
    #[test]
    fn spatial_controller_accepts_only_common_endpoint_ledgers() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let options = crate::discharge_evolving::Options {
            start_time_s: 0.0,
            duration_s: 1e-10,
            initial_dt_s: 1e-10,
            relative_tolerance: 1e-3,
            temperature_absolute_k: 1e-3,
            velocity_absolute_m_s: 1e-3,
            density_absolute_m3: 1e10,
            max_trials: 100,
            peak_current_a: 0.0,
            magnetic_field_t: 0.0,
            mixture_slip_walls: false,
        };
        let mut accepted = 0;
        let report = crate::discharge_evolving::run_with_step_model(
            &g,
            &mut cells,
            options,
            crate::discharge_evolving::StepModel::Spatial,
            coefficients,
            |_, _, _, steps, error| {
                assert!(error <= 1.0);
                for step in steps {
                    assert!(step.spatial.continuity_residual < 1e-9);
                    assert!(step.nonlinear_iterations > 0);
                    assert_eq!(step.neutral.friction_heat_j, 0.0);
                }
                accepted += 1;
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(report.accepted_steps, accepted);
        assert_eq!(report.final_time_s, options.duration_s);
    }
    #[test]
    fn whole_angular_account_includes_population_and_ion_stress_walls() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for c in &mut cells {
            c.ion_h_fraction = 0.2;
            c.electron_density_m3 = 1e19;
            c.ion_azimuthal_velocity_m_s = 100.0;
            c.neutrals[0].velocity_m_s[1] = 20.0;
            c.neutrals[1].velocity_m_s[1] = -10.0;
        }
        let before = angular_inventory(&g, &cells);
        let r = advance(&g, &mut cells, 0.0, 0.0, 1e-10, false, coefficients).unwrap();
        assert_eq!(
            r.angular_momentum_change_kg_m2_s,
            angular_inventory(&g, &cells) - before
        );
        assert!(r.population.wall_angular_momentum_out_kg_m2_s > 0.0);
        assert!(r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s > 0.0);
        assert_eq!(
            r.wall_angular_momentum_outflow_kg_m2_s,
            r.source.angular_wall_momentum_outflow_kg_m2_s
                + r.population.wall_angular_momentum_out_kg_m2_s
                + r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s
        );
        assert!(r.angular_momentum_residual_kg_m2_s.abs() < 1e-10 * before.abs());
    }
    #[test]
    fn model_errors_remain_terminal_and_transactional() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let old = cells.clone();
        assert!(matches!(
            advance(&g, &mut cells, 0.0, 0.5, 1e-10, false, coefficients),
            Err(StepError::Model(_))
        ));
        assert_eq!(cells, old);
        assert!(matches!(
            advance(&g, &mut cells, 1.0, 0.0, 1e-10, false, coefficients),
            Err(StepError::Model(_))
        ));
        assert_eq!(cells, old);
    }
}
