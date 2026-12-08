//! Bounded step-doubling experiment for the complete frozen shared-grid solve.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_dynamic_grid as grid,
    discharge_state::{Cell, EV_J, KB},
};

#[derive(Clone, Copy, Debug)]
pub struct Options {
    pub duration_s: f64,
    pub initial_dt_s: f64,
    /// Local error scale is absolute + relative * max(abs(full), abs(two-half)).
    pub relative_tolerance: f64,
    pub temperature_absolute_k: f64,
    pub velocity_absolute_m_s: f64,
    pub field_tolerance: f64,
    pub max_trials: usize,
}

#[derive(Debug, Default)]
pub struct Report {
    /// Physical species heat, including the separately recorded parallel port.
    pub heat_j: [f64; 4],
    pub pair_heat_j: [f64; 5],
    pub parallel_heat_j: f64,
    pub boundary_energy_j: f64,
    pub kinetic_change_j: f64,
    pub numerical_damping_j: f64,
    pub energy_residual_j: f64,
    pub accepted_steps: usize,
    pub rejected_steps: usize,
    pub final_time_s: f64,
    pub max_accepted_error: f64,
    /// Largest accumulated absolute local step-doubling temperature defect.
    pub max_cumulative_temperature_defect_k: f64,
    pub max_cell_current_residual_a: f64,
    pub max_junction_current_residual_a: f64,
    /// Includes discarded full-step and rejected-trial field solves.
    pub solver_iterations: usize,
}

fn error(full: &[Cell], half: &[Cell], o: Options) -> Result<f64, String> {
    let mut worst = 0_f64;
    for (a, b) in full.iter().zip(half) {
        let temperatures = |c: &Cell| {
            [
                c.electron_temperature_ev,
                c.ion_temperature_ev,
                c.neutrals[0].temperature_ev,
                c.neutrals[1].temperature_ev,
            ]
            .map(|t| t * EV_J / KB)
        };
        let velocities = |c: &Cell| {
            [
                c.ion_azimuthal_velocity_m_s,
                c.neutrals[0].velocity_m_s[0],
                c.neutrals[0].velocity_m_s[1],
                c.neutrals[1].velocity_m_s[0],
                c.neutrals[1].velocity_m_s[1],
            ]
        };
        for (x, y, absolute) in temperatures(a)
            .into_iter()
            .zip(temperatures(b))
            .map(|(x, y)| (x, y, o.temperature_absolute_k))
            .chain(
                velocities(a)
                    .into_iter()
                    .zip(velocities(b))
                    .map(|(x, y)| (x, y, o.velocity_absolute_m_s)),
            )
        {
            let scale = absolute + o.relative_tolerance * x.abs().max(y.abs());
            let e = (x - y).abs() / scale;
            if !e.is_finite() || !scale.is_finite() {
                return Err("nonfinite adaptive state error".into());
            }
            worst = worst.max(e);
        }
    }
    Ok(worst)
}

/// Cells commit only after the entire run succeeds. Observer side effects belong
/// to the caller and cannot be rolled back; observations are accepted states only.
pub fn run<F>(
    grid: &Grid,
    cells: &mut [Cell],
    coefficients: &[Coefficients],
    current_a: f64,
    options: Options,
    mut observer: F,
) -> Result<Report, String>
where
    F: FnMut(f64, f64, &[Cell], [&grid::Report; 2], f64) -> Result<(), String>,
{
    let o = options;
    if [
        o.duration_s,
        o.initial_dt_s,
        o.relative_tolerance,
        o.temperature_absolute_k,
        o.velocity_absolute_m_s,
        o.field_tolerance,
    ]
    .iter()
    .any(|v| !v.is_finite() || *v <= 0.)
        || o.field_tolerance >= 1.
        || o.max_trials == 0
    {
        return Err("invalid adaptive options".into());
    }
    let mut state = cells.to_vec();
    let mut report = Report::default();
    let mut temperature_defects = vec![[0.; 4]; cells.len()];
    let mut h = o.initial_dt_s.min(o.duration_s);
    for _ in 0..o.max_trials {
        let remaining = o.duration_s - report.final_time_s;
        h = h.min(remaining);
        let half_h = h / 2.;
        if half_h <= 0.
            || report.final_time_s + half_h == report.final_time_s
            || report.final_time_s + h == report.final_time_s
        {
            return Err("adaptive step cannot advance the representable clock".into());
        }
        let mut full = state.clone();
        let full_report = grid::advance(
            grid,
            &mut full,
            coefficients,
            h,
            current_a,
            o.field_tolerance,
        )?;
        let mut half = state.clone();
        let first = grid::advance(
            grid,
            &mut half,
            coefficients,
            half_h,
            current_a,
            o.field_tolerance,
        )?;
        let second = grid::advance(
            grid,
            &mut half,
            coefficients,
            half_h,
            current_a,
            o.field_tolerance,
        )?;
        report.solver_iterations += full_report.iterations + first.iterations + second.iterations;
        let estimate = error(&full, &half, o)?;
        let factor = if estimate == 0. {
            2.
        } else {
            (0.9 / estimate.sqrt()).clamp(0.2, 2.)
        };
        if estimate > 1. {
            report.rejected_steps += 1;
            h *= factor.min(0.9);
            continue;
        }
        let time = if h == remaining {
            o.duration_s
        } else {
            report.final_time_s + h
        };
        observer(time, h, &half, [&first, &second], estimate)?;
        for ((sum, a), b) in temperature_defects.iter_mut().zip(&full).zip(&half) {
            let temperatures = |c: &Cell| {
                [
                    c.electron_temperature_ev,
                    c.ion_temperature_ev,
                    c.neutrals[0].temperature_ev,
                    c.neutrals[1].temperature_ev,
                ]
            };
            for ((sum, x), y) in sum.iter_mut().zip(temperatures(a)).zip(temperatures(b)) {
                *sum += (x - y).abs() * EV_J / KB;
                report.max_cumulative_temperature_defect_k =
                    report.max_cumulative_temperature_defect_k.max(*sum);
            }
        }
        for r in [&first, &second] {
            report.max_cell_current_residual_a = report
                .max_cell_current_residual_a
                .max(r.max_cell_current_residual_a);
            report.max_junction_current_residual_a = report
                .max_junction_current_residual_a
                .max(r.max_junction_current_residual_a);
            for (sum, value) in report.heat_j.iter_mut().zip(r.heat_j) {
                *sum += value;
            }
            for (sum, value) in report.pair_heat_j.iter_mut().zip(r.pair_heat_j) {
                *sum += value;
            }
            report.parallel_heat_j += r.parallel_heat_j;
            report.boundary_energy_j += r.boundary_energy_j;
            report.kinetic_change_j += r.kinetic_change_j;
            report.numerical_damping_j += r.numerical_damping_j;
            report.energy_residual_j += r.energy_residual_j;
        }
        state = half;
        report.accepted_steps += 1;
        report.final_time_s = time;
        report.max_accepted_error = report.max_accepted_error.max(estimate);
        if time == o.duration_s {
            if report
                .heat_j
                .iter()
                .chain(&report.pair_heat_j)
                .chain([
                    &report.parallel_heat_j,
                    &report.boundary_energy_j,
                    &report.kinetic_change_j,
                    &report.numerical_damping_j,
                    &report.energy_residual_j,
                    &report.max_cumulative_temperature_defect_k,
                ])
                .any(|v| !v.is_finite())
            {
                return Err("nonfinite adaptive aggregate ledger".into());
            }
            cells.copy_from_slice(&state);
            return Ok(report);
        }
        h *= factor;
    }
    Err("adaptive trial limit reached".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{discharge::Geometry, discharge_material::Input};
    fn fixture() -> (Grid, Vec<Cell>, Vec<Coefficients>) {
        let grid = Grid::new(
            Geometry {
                radius: 1.,
                length: 1.,
                cathode_radius: 0.,
                cathode_length: 0.,
            },
            2,
            2,
        )
        .unwrap();
        let mut cell = Cell::published_cold();
        cell.electron_density_m3 = 1e19;
        cell.ion_azimuthal_velocity_m_s = 1000.;
        cell.neutrals[0].velocity_m_s = [0., -30., 7.];
        cell.neutrals[1].velocity_m_s = [0., 10., 8.];
        let material = Input {
            electron_density_m3: cell.electron_density_m3,
            ion_mass_kg: cell.ion_mass(),
            magnetic_field_t: 0.,
            nu_en_s: 2e7,
            nu_in_s: 3e6,
            nu_ei_s: 5e6,
        };
        let c = Coefficients {
            material,
            conductivity: material.evaluate([0.; 3]).unwrap().conductivity,
            electron_neutral_rate_m3_s: 2e7 / cell.neutral_density(),
            electron_rate_kernel_coverage: 1.,
            electron_rate_support_ev: [0., 100.],
            charge_exchange_frequency_s: [0.; 2],
            ion_neutral_momentum_frequency_s: [1e6, 2e6],
            debye_length_m: 1e-5,
            coulomb_logarithm: 10.,
            ambipolar_diffusion_m2_s: [0.; 2],
            electron_thermal_conductivity_w_m_k: [0.; 2],
        };
        let n = grid.centers.len();
        (grid, vec![cell; n], vec![c; n])
    }
    fn options() -> Options {
        Options {
            duration_s: 1.13e-7,
            initial_dt_s: 1e-7,
            relative_tolerance: 1e-3,
            temperature_absolute_k: 1e-5,
            velocity_absolute_m_s: 1e-4,
            field_tolerance: 1e-10,
            max_trials: 10000,
        }
    }
    #[test]
    fn norm_checks_each_species_and_retained_velocity_without_density_weighting() {
        let (_, cells, _) = fixture();
        let o = Options {
            relative_tolerance: 1e-30,
            temperature_absolute_k: 1.,
            velocity_absolute_m_s: 1.,
            ..options()
        };
        for component in 0..9 {
            let mut changed = cells.clone();
            let c = &mut changed[0];
            match component {
                0 => c.electron_temperature_ev += 2. * KB / EV_J,
                1 => c.ion_temperature_ev += 2. * KB / EV_J,
                2 | 3 => c.neutrals[component - 2].temperature_ev += 2. * KB / EV_J,
                4 => c.ion_azimuthal_velocity_m_s += 2.,
                _ => c.neutrals[(component - 5) / 2].velocity_m_s[(component - 5) % 2] += 2.,
            }
            assert!((error(&cells, &changed, o).unwrap() - 2.).abs() < 1e-10);
        }
    }
    #[test]
    fn rejects_resolves_and_preserves_physical_ledger() {
        let (g, mut cells, c) = fixture();
        let mut sums = [0.; 3];
        let mut last = 0.;
        let mut prior = cells.clone();
        let mut defects = vec![[0_f64; 4]; cells.len()];
        let r = run(
            &g,
            &mut cells,
            &c,
            0.,
            options(),
            |t, h, accepted, rs, e| {
                let mut full = prior.clone();
                grid::advance(&g, &mut full, &c, h, 0., options().field_tolerance)?;
                for ((s, a), b) in defects.iter_mut().zip(&full).zip(accepted) {
                    let t = |c: &Cell| {
                        [
                            c.electron_temperature_ev,
                            c.ion_temperature_ev,
                            c.neutrals[0].temperature_ev,
                            c.neutrals[1].temperature_ev,
                        ]
                    };
                    for ((sum, x), y) in s.iter_mut().zip(t(a)).zip(t(b)) {
                        *sum += (x - y).abs() * EV_J / KB;
                    }
                }
                prior = accepted.to_vec();
                assert!(t > last && h > 0. && e <= 1.);
                last = t;
                for r in rs {
                    sums[0] += r.heat_j.iter().sum::<f64>();
                    sums[1] += r.numerical_damping_j;
                    sums[2] += r.kinetic_change_j;
                }
                Ok(())
            },
        )
        .unwrap();
        assert!(r.rejected_steps > 0);
        assert_eq!(
            r.max_cumulative_temperature_defect_k,
            defects.iter().flatten().copied().fold(0_f64, f64::max)
        );
        assert_eq!(r.final_time_s, options().duration_s);
        assert_eq!(last, r.final_time_s);
        assert_eq!(sums[0], r.heat_j.iter().sum::<f64>());
        assert_eq!(sums[1], r.numerical_damping_j);
        assert_eq!(sums[2], r.kinetic_change_j);
        assert!(sums[0] > 0. && sums[1] > 0.);
        assert!((sums[0] + sums[1] + sums[2]).abs() < 1e-10 * sums[0]);
        assert!(
            (sums[0] - r.pair_heat_j.iter().sum::<f64>() - r.parallel_heat_j).abs()
                < 1e-12 * sums[0]
        );
        assert_eq!(cells[0].neutrals[0].velocity_m_s[2], 7.);
    }
    #[test]
    fn tighter_tolerance_converges_to_uniform_reference() {
        let (g, initial, c) = fixture();
        let mut reference = initial.clone();
        let n = 2048;
        for _ in 0..n {
            grid::advance(
                &g,
                &mut reference,
                &c,
                options().duration_s / n as f64,
                0.,
                1e-10,
            )
            .unwrap();
        }
        let mut errors = Vec::new();
        let mut counts = Vec::new();
        for tol in [1e-2, 1e-4] {
            let mut cells = initial.clone();
            let r = run(
                &g,
                &mut cells,
                &c,
                0.,
                Options {
                    relative_tolerance: tol,
                    ..options()
                },
                |_, _, _, _, _| Ok(()),
            )
            .unwrap();
            errors.push(
                error(
                    &cells,
                    &reference,
                    Options {
                        relative_tolerance: 1.,
                        temperature_absolute_k: 1.,
                        velocity_absolute_m_s: 1.,
                        ..options()
                    },
                )
                .unwrap(),
            );
            counts.push(r.accepted_steps);
        }
        assert!(errors[1] < errors[0], "{errors:?}");
        assert!(counts[1] > counts[0]);
    }
    #[test]
    fn every_failure_rolls_back_the_entire_run() {
        let (g, initial, c) = fixture();
        let mut cells = initial.clone();
        let mut observed = 0;
        assert!(
            run(&g, &mut cells, &c, 0., options(), |_, _, _, _, _| {
                observed += 1;
                if observed == 2 {
                    Err("observer failed".into())
                } else {
                    Ok(())
                }
            })
            .is_err()
        );
        assert_eq!(observed, 2);
        assert_eq!(cells, initial);
        assert!(
            run(
                &g,
                &mut cells,
                &c,
                0.,
                Options {
                    max_trials: 1,
                    ..options()
                },
                |_, _, _, _, _| Ok(())
            )
            .is_err()
        );
        assert_eq!(cells, initial);
        let mut bad = c.clone();
        bad[0].material.nu_in_s *= 2.;
        let mut calls = 0;
        assert!(
            run(&g, &mut cells, &bad, 0., options(), |_, _, _, _, _| {
                calls += 1;
                Ok(())
            })
            .is_err()
        );
        assert_eq!(calls, 0);
        assert_eq!(cells, initial);
        assert!(
            run(
                &g,
                &mut cells,
                &c,
                0.,
                Options {
                    initial_dt_s: f64::from_bits(1),
                    ..options()
                },
                |_, _, _, _, _| Ok(())
            )
            .is_err()
        );
        assert_eq!(cells, initial);
    }
    #[test]
    fn zero_error_growth_and_exact_remainder() {
        let (g, mut cells, c) = fixture();
        for cell in &mut cells {
            cell.ion_azimuthal_velocity_m_s = 0.;
            for n in &mut cell.neutrals {
                n.velocity_m_s = [0.; 3];
            }
        }
        let initial = cells.clone();
        let mut times = Vec::new();
        let r = run(
            &g,
            &mut cells,
            &c,
            0.,
            Options {
                initial_dt_s: 1e-8,
                ..options()
            },
            |t, h, _, _, e| {
                assert_eq!(e, 0.);
                times.push((t, h));
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(r.rejected_steps, 0);
        assert_eq!(times[1].1, 2. * times[0].1);
        assert_eq!(times.last().unwrap().0, options().duration_s);
        assert_eq!(cells, initial);
    }
}
