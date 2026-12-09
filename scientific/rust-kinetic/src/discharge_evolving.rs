//! Step doubling over complete evolving discharge stages, including chemistry,
//! fresh rates, spatial transport and the trial interval's own midpoint pulse.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_state::{Cell, EV_J, KB},
    discharge_transient::{self, SharedReport, StepError},
};
#[derive(Clone, Copy, Debug)]
pub struct Options {
    pub start_time_s: f64,
    pub duration_s: f64,
    pub initial_dt_s: f64,
    pub relative_tolerance: f64,
    pub temperature_absolute_k: f64,
    pub velocity_absolute_m_s: f64,
    /// Absolute density error scale in m^-3; no hidden population weighting.
    pub density_absolute_m3: f64,
    pub max_trials: usize,
    pub peak_current_a: f64,
    pub magnetic_field_t: f64,
    pub mixture_slip_walls: bool,
}
#[derive(Debug, Default, Clone)]
pub struct Report {
    pub accepted_steps: usize,
    pub rejected_steps: usize,
    pub final_time_s: f64,
    pub max_accepted_error: f64,
    pub boundary_energy_j: f64,
    pub physical_heat_j: [f64; 4],
    pub pair_heat_j: [f64; 5],
    /// Included in physical_heat_j, not an additional energy source.
    pub parallel_heat_j: f64,
    pub numerical_damping_j: f64,
    pub energy_change_j: f64,
    pub physical_energy_defect_j: f64,
    pub modeled_energy_residual_j: f64,
    pub thermal_force_work_j: f64,
    pub radiation_source_j: f64,
    pub sheath_heat_j: f64,
    pub wall_loss_j: f64,
    pub max_heavy_particle_relative_residual: f64,
}
fn norm(full: &[Cell], fine: &[Cell], o: Options) -> Result<f64, String> {
    if full.len() != fine.len() {
        return Err("evolving state length mismatch".into());
    }
    let mut worst = 0.0_f64;
    for (a, b) in full.iter().zip(fine) {
        let temperature = |c: &Cell| {
            [
                c.electron_temperature_ev,
                c.ion_temperature_ev,
                c.neutrals[0].temperature_ev,
                c.neutrals[1].temperature_ev,
            ]
            .map(|t| t * EV_J / KB)
        };
        let density = |c: &Cell| {
            [
                c.electron_density_m3,
                c.ion_densities()[0],
                c.ion_densities()[1],
                c.neutrals[0].number_density_m3,
                c.neutrals[1].number_density_m3,
            ]
        };
        let velocity = |c: &Cell| {
            [
                c.ion_azimuthal_velocity_m_s,
                c.neutrals[0].velocity_m_s[0],
                c.neutrals[0].velocity_m_s[1],
                c.neutrals[0].velocity_m_s[2],
                c.neutrals[1].velocity_m_s[0],
                c.neutrals[1].velocity_m_s[1],
                c.neutrals[1].velocity_m_s[2],
            ]
        };
        for (x, y, absolute) in temperature(a)
            .into_iter()
            .zip(temperature(b))
            .map(|(x, y)| (x, y, o.temperature_absolute_k))
            .chain(
                density(a)
                    .into_iter()
                    .zip(density(b))
                    .map(|(x, y)| (x, y, o.density_absolute_m3)),
            )
            .chain(
                velocity(a)
                    .into_iter()
                    .zip(velocity(b))
                    .map(|(x, y)| (x, y, o.velocity_absolute_m_s)),
            )
        {
            let scale = absolute + o.relative_tolerance * x.abs().max(y.abs());
            let error = (x - y).abs() / scale;
            if !scale.is_finite() || !error.is_finite() {
                return Err("nonfinite evolving error norm".into());
            }
            worst = worst.max(error);
        }
    }
    Ok(worst)
}
fn finite_ledger(report: &Report) -> bool {
    report
        .physical_heat_j
        .iter()
        .chain(&report.pair_heat_j)
        .copied()
        .chain([
            report.boundary_energy_j,
            report.parallel_heat_j,
            report.numerical_damping_j,
            report.energy_change_j,
            report.physical_energy_defect_j,
            report.modeled_energy_residual_j,
            report.thermal_force_work_j,
            report.radiation_source_j,
            report.sheath_heat_j,
            report.wall_loss_j,
            report.max_heavy_particle_relative_residual,
        ])
        .all(f64::is_finite)
}
fn accumulate(r: &mut Report, s: &SharedReport) {
    r.boundary_energy_j += s.source.boundary_energy_j;
    for (sum, value) in r.physical_heat_j.iter_mut().zip(s.source.heat_j) {
        *sum += value;
    }
    for (sum, value) in r.pair_heat_j.iter_mut().zip(s.source.pair_heat_j) {
        *sum += value;
    }
    r.parallel_heat_j += s.source.parallel_heat_j;
    r.numerical_damping_j += s.source.numerical_damping_j;
    r.energy_change_j += s.energy_change_j;
    r.physical_energy_defect_j += s.physical_energy_defect_j;
    r.modeled_energy_residual_j += s.modeled_energy_residual_j;
    r.thermal_force_work_j +=
        s.neutral.thermal_force_work_j + s.source.neutral_thermal_force_work_j;
    r.radiation_source_j += s.plasma.radiation_source_j;
    r.sheath_heat_j += s.plasma.sheath_heat_j;
    r.wall_loss_j += s.neutral_diffusion.wall_conductive_heat_j
        + s.neutral_diffusion.wall_slip_energy_j
        + s.population_wall_energy_j;
    r.max_heavy_particle_relative_residual = r
        .max_heavy_particle_relative_residual
        .max(s.heavy_particle_relative_residual.abs());
}
/// Caller state commits only when the complete requested window succeeds.
/// The coefficient callback is evaluated on each actual split-stage state by
/// the transient solver. It must be a state evaluator, not a history-dependent
/// physical source; callback/observer external side effects cannot be rolled back.
pub fn run<C, O>(
    grid: &Grid,
    cells: &mut [Cell],
    options: Options,
    coefficients: C,
    observer: O,
) -> Result<Report, String>
where
    C: FnMut(&Cell) -> Result<Coefficients, String>,
    O: FnMut(f64, f64, &[Cell], [&SharedReport; 2], f64) -> Result<(), String>,
{
    run_with_model(grid, cells, options, false, coefficients, observer)
}
/// Opt-in common-endpoint model; legacy `run` keeps its split behavior.
pub fn run_coupled<C, O>(
    grid: &Grid,
    cells: &mut [Cell],
    options: Options,
    coefficients: C,
    observer: O,
) -> Result<Report, String>
where
    C: FnMut(&Cell) -> Result<Coefficients, String>,
    O: FnMut(f64, f64, &[Cell], [&SharedReport; 2], f64) -> Result<(), String>,
{
    run_with_model(grid, cells, options, true, coefficients, observer)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StepModel {
    Shared,
    Coupled,
    Spatial,
}
pub fn run_with_model<C, O>(
    grid: &Grid,
    cells: &mut [Cell],
    options: Options,
    coupled: bool,
    coefficients: C,
    observer: O,
) -> Result<Report, String>
where
    C: FnMut(&Cell) -> Result<Coefficients, String>,
    O: FnMut(f64, f64, &[Cell], [&SharedReport; 2], f64) -> Result<(), String>,
{
    run_with_step_model(
        grid,
        cells,
        options,
        if coupled {
            StepModel::Coupled
        } else {
            StepModel::Shared
        },
        coefficients,
        observer,
    )
}
pub fn run_with_step_model<C, O>(
    grid: &Grid,
    cells: &mut [Cell],
    options: Options,
    model: StepModel,
    mut coefficients: C,
    observer: O,
) -> Result<Report, String>
where
    C: FnMut(&Cell) -> Result<Coefficients, String>,
    O: FnMut(f64, f64, &[Cell], [&SharedReport; 2], f64) -> Result<(), String>,
{
    if cells.len() != grid.centers.len() {
        return Err("evolving grid/state length mismatch".into());
    }
    run_steps(
        cells,
        options,
        |time, h, state| {
            let current = discharge_transient::pulse(time + 0.5 * h, options.peak_current_a)?;
            if model == StepModel::Spatial {
                crate::discharge_coupled::advance_spatial(
                    grid,
                    state,
                    current,
                    options.magnetic_field_t,
                    h,
                    options.mixture_slip_walls,
                    &mut coefficients,
                )
            } else if model == StepModel::Coupled {
                crate::discharge_coupled::advance(
                    grid,
                    state,
                    current,
                    options.magnetic_field_t,
                    h,
                    options.mixture_slip_walls,
                    &mut coefficients,
                )
            } else {
                discharge_transient::advance_shared_with_walls_checked(
                    grid,
                    state,
                    current,
                    options.magnetic_field_t,
                    h,
                    options.mixture_slip_walls,
                    &mut coefficients,
                )
            }
        },
        observer,
    )
}
fn run_steps<S, O>(
    cells: &mut [Cell],
    o: Options,
    mut step: S,
    mut observer: O,
) -> Result<Report, String>
where
    S: FnMut(f64, f64, &mut [Cell]) -> Result<SharedReport, StepError>,
    O: FnMut(f64, f64, &[Cell], [&SharedReport; 2], f64) -> Result<(), String>,
{
    let stop = o.start_time_s + o.duration_s;
    if !o.start_time_s.is_finite()
        || o.start_time_s < 0.0
        || !o.peak_current_a.is_finite()
        || o.peak_current_a < 0.0
        || !o.magnetic_field_t.is_finite()
        || !stop.is_finite()
        || stop <= o.start_time_s
        || o.max_trials == 0
        || [
            o.duration_s,
            o.initial_dt_s,
            o.relative_tolerance,
            o.temperature_absolute_k,
            o.velocity_absolute_m_s,
            o.density_absolute_m3,
        ]
        .iter()
        .any(|v| !v.is_finite() || *v <= 0.0)
    {
        return Err("invalid evolving options".into());
    }
    for cell in cells.iter() {
        cell.validate()?;
    }
    let mut state = cells.to_vec();
    let mut report = Report {
        final_time_s: o.start_time_s,
        ..Report::default()
    };
    let mut h = o.initial_dt_s.min(o.duration_s);
    for _ in 0..o.max_trials {
        let time = report.final_time_s;
        let remaining = stop - time;
        h = h.min(remaining);
        let half_h = h / 2.0;
        if half_h <= 0.0 || time + half_h == time || time + h == time {
            return Err("evolving step cannot advance representable clock".into());
        }
        let trial = (|| {
            let mut full = state.clone();
            step(time, h, &mut full)?;
            let mut fine = state.clone();
            let first = step(time, half_h, &mut fine)?;
            let second = step(time + half_h, half_h, &mut fine)?;
            Ok::<_, StepError>((full, fine, first, second))
        })();
        let (full, fine, first, second) = match trial {
            Ok(values) => values,
            Err(StepError::StepTooLarge) => {
                report.rejected_steps += 1;
                h *= 0.5;
                continue;
            }
            Err(StepError::Model(message)) => return Err(message),
        };
        for cell in fine.iter().chain(&full) {
            cell.validate()?;
        }
        let error = norm(&full, &fine, o)?;
        let factor = if error == 0.0 {
            2.0
        } else {
            (0.9 / error.sqrt()).clamp(0.2, 2.0)
        };
        if error > 1.0 {
            report.rejected_steps += 1;
            h *= factor.min(0.9);
            continue;
        }
        let endpoint = if h == remaining { stop } else { time + h };
        let mut accepted = report.clone();
        for s in [&first, &second] {
            accumulate(&mut accepted, s);
        }
        if !finite_ledger(&accepted) {
            return Err("nonfinite evolving aggregate ledger".into());
        }
        observer(endpoint, h, &fine, [&first, &second], error)?;
        report = accepted;
        report.accepted_steps += 1;
        report.final_time_s = endpoint;
        report.max_accepted_error = report.max_accepted_error.max(error);
        state = fine;
        if endpoint == stop {
            cells.copy_from_slice(&state);
            return Ok(report);
        }
        h *= factor;
    }
    Err("evolving trial limit reached".into())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn options() -> Options {
        Options {
            start_time_s: 0.001,
            duration_s: 1e-6,
            initial_dt_s: 1e-6,
            relative_tolerance: 1e-3,
            temperature_absolute_k: 0.01,
            velocity_absolute_m_s: 0.01,
            density_absolute_m3: 1e10,
            max_trials: 1000,
            peak_current_a: 960.0,
            magnetic_field_t: 0.5,
            mixture_slip_walls: false,
        }
    }
    #[test]
    fn real_complete_stages_refresh_changed_population_coefficients() {
        let g = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            2,
            2,
        )
        .unwrap();
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        let original = cells[0].electron_density_m3;
        let mut evaluations = 0;
        let mut changed = false;
        let mut o = options();
        o.start_time_s = 0.0;
        o.duration_s = 1e-10;
        o.initial_dt_s = o.duration_s;
        o.peak_current_a = 0.0;
        o.magnetic_field_t = 0.0;
        let r = run(
            &g,
            &mut cells,
            o,
            |cell| {
                evaluations += 1;
                changed |= cell.electron_density_m3 != original;
                crate::discharge_coefficients::evaluate(cell.coefficients_state(0.0), &table)
            },
            |_, _, _, reports, _| {
                assert_eq!(reports[0].current_a, 0.0);
                assert_eq!(reports[1].current_a, 0.0);
                Ok(())
            },
        )
        .unwrap();
        assert!(evaluations >= 3 * 4 * g.centers.len());
        assert!(changed);
        assert_eq!(r.final_time_s, o.duration_s);
    }
    #[test]
    fn norm_covers_every_temperature_density_and_velocity() {
        let a = Cell::published_cold();
        let mut o = options();
        o.relative_tolerance = 1e-30;
        let check = |b: Cell| assert!(norm(&[a], &[b], o).unwrap() > 1.0);
        let mut b = a;
        b.electron_temperature_ev += 1.0;
        check(b);
        let mut b = a;
        b.ion_temperature_ev += 1.0;
        check(b);
        let mut b = a;
        b.electron_density_m3 += 1e12;
        check(b);
        let mut b = a;
        b.ion_h_fraction += 0.1;
        check(b);
        let mut b = a;
        b.ion_azimuthal_velocity_m_s += 1.0;
        check(b);
        for s in 0..2 {
            let mut b = a;
            b.neutrals[s].temperature_ev += 1.0;
            check(b);
            let mut b = a;
            b.neutrals[s].number_density_m3 += 1e12;
            check(b);
            for axis in 0..3 {
                let mut b = a;
                b.neutrals[s].velocity_m_s[axis] += 1.0;
                check(b);
            }
        }
    }
    #[test]
    fn accepted_fine_only_ledger_exact_clock_and_stage_states() {
        let mut cells = vec![Cell::published_cold()];
        let old = cells[0];
        let o = options();
        let mut calls = vec![];
        let mut observed = 0;
        let r = run_steps(
            &mut cells,
            o,
            |t, h, state| {
                calls.push((t, h, state[0].electron_density_m3));
                state[0].electron_density_m3 += h * 1e20;
                Ok(SharedReport {
                    energy_change_j: h,
                    source: crate::discharge_dynamic_grid::Report {
                        boundary_energy_j: h,
                        ..Default::default()
                    },
                    ..Default::default()
                })
            },
            |t, h, _, reports, error| {
                observed += 1;
                assert_eq!(t, o.start_time_s + o.duration_s);
                assert_eq!(h, o.start_time_s + o.duration_s - o.start_time_s);
                assert!(error <= 1.0);
                assert_eq!(reports[0].energy_change_j + reports[1].energy_change_j, h);
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(observed, 1);
        assert_eq!(calls.len(), 3);
        assert_eq!(calls[0].2, calls[1].2);
        assert!(calls[2].2 > calls[1].2);
        assert_eq!(calls[2].0, o.start_time_s + o.duration_s / 2.0);
        assert_eq!(
            r.boundary_energy_j,
            o.start_time_s + o.duration_s - o.start_time_s
        );
        assert_eq!(
            r.energy_change_j,
            o.start_time_s + o.duration_s - o.start_time_s
        );
        assert_eq!(r.final_time_s, o.start_time_s + o.duration_s);
        assert!(cells[0].electron_density_m3 > old.electron_density_m3);
    }
    #[test]
    fn typed_rejection_only_and_terminal_failure_rolls_back_window() {
        let mut cells = vec![Cell::published_cold()];
        let old = cells.clone();
        let mut o = options();
        o.duration_s = 1.5e-6;
        let mut seen = 0;
        let result = run_steps(
            &mut cells,
            o,
            |t, h, state| {
                if h > 5e-7 {
                    return Err(StepError::StepTooLarge);
                }
                if t > o.start_time_s + 5e-7 {
                    return Err(StepError::Model("unqualified rate".into()));
                }
                state[0].electron_temperature_ev += h;
                Ok(SharedReport::default())
            },
            |_, _, _, _, _| {
                seen += 1;
                Ok(())
            },
        );
        assert!(matches!(result,Err(message) if message=="unqualified rate"));
        assert!(seen > 0);
        assert_eq!(cells, old);
    }
    #[test]
    fn complete_stage_error_refines_and_rejected_heat_does_not_leak() {
        let run = |rtol| {
            let mut cells = vec![Cell::published_cold()];
            let mut o = options();
            o.start_time_s = 0.0;
            o.duration_s = 0.1;
            o.initial_dt_s = 0.1;
            o.relative_tolerance = rtol;
            let r = run_steps(
                &mut cells,
                o,
                |_, h, state| {
                    state[0].electron_temperature_ev *= 1.0 + h;
                    Ok(SharedReport {
                        energy_change_j: h,
                        ..Default::default()
                    })
                },
                |_, _, _, _, _| Ok(()),
            )
            .unwrap();
            (cells[0].electron_temperature_ev, r)
        };
        let (coarse, a) = run(1e-3);
        let (fine, b) = run(1e-5);
        let exact = 0.25 * 0.1_f64.exp();
        assert!((fine - exact).abs() < (coarse - exact).abs());
        assert!(b.accepted_steps > a.accepted_steps);
        assert!(b.rejected_steps > 0);
        assert!((b.energy_change_j - 0.1).abs() < 1e-14);
    }
    #[test]
    fn trial_budget_clock_and_observer_failure_are_transactional() {
        let mut cells = vec![Cell::published_cold()];
        let old = cells.clone();
        let mut o = options();
        o.max_trials = 1;
        assert!(
            run_steps(
                &mut cells,
                o,
                |_, _, _| Err(StepError::StepTooLarge),
                |_, _, _, _, _| Ok(())
            )
            .is_err()
        );
        assert_eq!(cells, old);
        assert!(
            run_steps(
                &mut cells,
                options(),
                |_, _, state| {
                    state[0].electron_temperature_ev += 1e-6;
                    Ok(SharedReport::default())
                },
                |_, _, _, _, _| Err("observer failed".into())
            )
            .is_err()
        );
        assert_eq!(cells, old);
        assert!(
            run_steps(
                &mut cells,
                options(),
                |_, _, _| Ok(SharedReport {
                    energy_change_j: f64::INFINITY,
                    ..Default::default()
                }),
                |_, _, _, _, _| panic!("nonfinite report must not be observed")
            )
            .is_err()
        );
        assert_eq!(cells, old);
        let mut o = options();
        o.start_time_s = 1e30;
        assert!(
            run_steps(
                &mut cells,
                o,
                |_, _, _| Ok(SharedReport::default()),
                |_, _, _, _, _| Ok(())
            )
            .is_err()
        );
    }
}
