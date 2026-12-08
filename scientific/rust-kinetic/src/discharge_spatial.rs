//! Conservative spatial residual for the common implicit source endpoint.
//! The outer iteration solves Unew=Uold+dt[A(Unew)+S(Unew)]; preparation is
//! algebraic right-hand-side construction, never an independently advanced step.
//! Source BE damping about this artificial RHS must be replaced by the actual
//! old-to-new variable-mass identity before accepting an integrated result.
use crate::{
    discharge::Grid,
    discharge_dynamic_grid::Report as SourceReport,
    discharge_neutral::{self, Conserved, Error},
    discharge_state::{Cell, EV_J, MASSES},
};

pub struct Prepared {
    /// Same final populations as endpoint. Velocities encode p_old+dt*A_p;
    /// temperatures preserve original internal energy at the final capacities.
    pub base: Vec<Cell>,
    /// Trial endpoint with the conservative continuity update installed.
    pub endpoint: Vec<Cell>,
    rates: Vec<Conserved>,
    dt: f64,
}
#[derive(Debug, Default)]
pub struct Report {
    pub species_number_change: [f64; 2],
    pub spatial_energy_j: f64,
    pub spatial_angular_impulse_kg_m2_s: f64,
    pub spatial_momentum_work_j: f64,
    pub source_base_numerical_damping_j: f64,
    pub actual_numerical_damping_j: f64,
    /// Dimensionless max continuity residual, using old populations for scale.
    pub continuity_residual: f64,
    /// Frozen versus final spatial momentum rate, normalized by old rho*c_s.
    pub momentum_residual: f64,
    /// Frozen versus final total-energy rate, normalized by old internal energy.
    pub energy_residual: f64,
}

pub fn prepare(g: &Grid, old: &[Cell], guess: &[Cell], dt: f64) -> Result<Prepared, Error> {
    if old.len() != g.centers.len() || guess.len() != old.len() || !dt.is_finite() || dt <= 0. {
        return Err("invalid common spatial stage".into());
    }
    for (a, b) in old.iter().zip(guess) {
        a.validate()?;
        b.validate()?;
        if a.electron_density_m3 != b.electron_density_m3 || a.ion_h_fraction != b.ion_h_fraction {
            return Err(
                "neutral spatial iteration must preserve charged populations and isotope mass"
                    .into(),
            );
        }
    }
    let rates = discharge_neutral::spatial_rates(g, guess)?;
    let initial = discharge_neutral::conservative_state(g, old);
    let mut base = old.to_vec();
    let mut endpoint = guess.to_vec();
    for i in 0..old.len() {
        for s in 0..2 {
            let u = initial[i][s];
            let a = rates[i][s];
            let rho = u[0] + dt * a[0];
            let radius = g.centers[i][0];
            if !rho.is_finite() {
                return Err("nonfinite spatial density RHS".into());
            }
            if rho <= 0. {
                return Err(Error::StepTooLarge);
            }
            let velocity = [
                (u[1] + dt * a[1]) / rho,
                (u[2] + dt * a[2]) / (rho * radius),
                (u[3] + dt * a[3]) / rho,
            ];
            if velocity.iter().any(|v| !v.is_finite()) {
                return Err("nonfinite spatial momentum RHS".into());
            }
            base[i].neutrals[s].number_density_m3 = rho / MASSES[s];
            base[i].neutrals[s].velocity_m_s = velocity;
            base[i].neutrals[s].temperature_ev = old[i].neutrals[s].temperature_ev * u[0] / rho;
            endpoint[i].neutrals[s].number_density_m3 = rho / MASSES[s];
        }
        base[i].validate()?;
        endpoint[i].validate()?;
    }
    Ok(Prepared {
        base,
        endpoint,
        rates,
        dt,
    })
}
impl Prepared {
    /// Spatial internal-energy power in W/m³. Angular momentum's conjugate
    /// velocity is omega=u_theta/r. This is the discrete kinetic work identity,
    /// not a fitted energy correction or a reciprocal Dufour closure.
    pub fn thermal_power(&self, g: &Grid, candidate: &[Cell]) -> Result<Vec<[f64; 4]>, Error> {
        if candidate.len() != self.rates.len() || candidate.len() != g.centers.len() {
            return Err("spatial thermal source shape mismatch".into());
        }
        let mut power = vec![[0.; 4]; candidate.len()];
        for (i, c) in candidate.iter().enumerate() {
            for s in 0..2 {
                let a = self.rates[i][s];
                let v = c.neutrals[s].velocity_m_s;
                let work = v[0] * a[1] + v[1] / g.centers[i][0] * a[2] + v[2] * a[3]
                    - 0.5 * v.iter().map(|x| x * x).sum::<f64>() * a[0];
                power[i][s + 2] = a[4] - work;
            }
        }
        if power.iter().flatten().any(|p| !p.is_finite()) {
            return Err("nonfinite spatial internal-energy source".into());
        }
        Ok(power)
    }
    /// Must run on the common endpoint before reactions/population transport.
    /// Physical friction heat is untouched; only pseudo-base kinetic accounting
    /// is replaced by the exact identity against the actual stage input.
    pub fn finish(
        &self,
        g: &Grid,
        old: &[Cell],
        candidate: &[Cell],
        source: &mut SourceReport,
    ) -> Result<Report, Error> {
        if old.len() != self.rates.len()
            || candidate.len() != old.len()
            || g.centers.len() != old.len()
            || source.cell_dissipation.len() != old.len()
        {
            return Err("spatial endpoint ledger shape mismatch".into());
        }
        let actual_rates = discharge_neutral::spatial_rates(g, candidate)?;
        let mut report = Report {
            source_base_numerical_damping_j: source.numerical_damping_j,
            ..Report::default()
        };
        let original_residual = source.energy_residual_j;
        let mut identity_scale = source.kinetic_change_j.abs() + source.numerical_damping_j.abs();
        let (mut kinetic, mut angular) = (0., 0.);
        for (i, (a, b)) in old.iter().zip(candidate).enumerate() {
            let volume = g.volume(i);
            let radius = g.centers[i][0];
            let ion_mass = a.electron_density_m3 * a.ion_mass() * volume;
            if b.electron_density_m3 != a.electron_density_m3
                || b.ion_h_fraction != a.ion_h_fraction
            {
                return Err("charged state changed inside neutral spatial endpoint".into());
            }
            let (uo, un) = (a.ion_azimuthal_velocity_m_s, b.ion_azimuthal_velocity_m_s);
            let mut damping = 0.5 * ion_mass * (un - uo).powi(2);
            kinetic += 0.5 * ion_mass * (un - uo) * (un + uo);
            identity_scale += 0.5 * ion_mass * (un * un + uo * uo);
            angular += radius * ion_mass * (un - uo);
            for s in 0..2 {
                let initial = a.neutrals[s];
                let final_state = b.neutrals[s];
                if final_state.number_density_m3 != self.base[i].neutrals[s].number_density_m3 {
                    return Err("spatial endpoint populations differ from source RHS".into());
                }
                let mo = MASSES[s] * initial.number_density_m3 * volume;
                let mn = MASSES[s] * final_state.number_density_m3 * volume;
                let (vo, vn) = (initial.velocity_m_s, final_state.velocity_m_s);
                identity_scale += 0.5
                    * (mn * vn.iter().map(|v| v * v).sum::<f64>()
                        + mo * vo.iter().map(|v| v * v).sum::<f64>());
                damping += 0.5 * mo * (0..3).map(|d| (vn[d] - vo[d]).powi(2)).sum::<f64>();
                kinetic += 0.5
                    * (mn * vn.iter().map(|v| v * v).sum::<f64>()
                        - mo * vo.iter().map(|v| v * v).sum::<f64>());
                angular += radius * (mn * vn[1] - mo * vo[1]);
                let rate = self.rates[i][s];
                report.spatial_momentum_work_j += self.dt
                    * volume
                    * (vn[0] * rate[1] + vn[1] / radius * rate[2] + vn[2] * rate[3]
                        - 0.5 * vn.iter().map(|v| v * v).sum::<f64>() * rate[0]);
                report.spatial_energy_j += self.dt * volume * rate[4];
                report.spatial_angular_impulse_kg_m2_s += self.dt * volume * rate[2];
                report.species_number_change[s] +=
                    (final_state.number_density_m3 - initial.number_density_m3) * volume;
                let rho = MASSES[s] * initial.number_density_m3;
                let sound = (5. / 3. * EV_J * initial.temperature_ev / MASSES[s]).sqrt();
                for d in 1..4 {
                    let metric = if d == 2 { radius } else { 1. };
                    report.momentum_residual = report.momentum_residual.max(
                        self.dt * (rate[d] - actual_rates[i][s][d]).abs() / (metric * rho * sound),
                    );
                }
                report.energy_residual = report.energy_residual.max(
                    self.dt * (rate[4] - actual_rates[i][s][4]).abs()
                        / (1.5 * initial.number_density_m3 * EV_J * initial.temperature_ev),
                );
                let residual = MASSES[s]
                    * (final_state.number_density_m3 - initial.number_density_m3)
                    - self.dt * actual_rates[i][s][0];
                report.continuity_residual = report
                    .continuity_residual
                    .max(residual.abs() / (MASSES[s] * initial.number_density_m3));
            }
            source.cell_dissipation[i].numerical_damping_j = damping;
            report.actual_numerical_damping_j += damping;
        }
        source.kinetic_change_j = kinetic;
        source.numerical_damping_j = report.actual_numerical_damping_j;
        source.angular_momentum_change_kg_m2_s = angular;
        source.spatial_momentum_work_j = report.spatial_momentum_work_j;
        source.spatial_angular_impulse_kg_m2_s = report.spatial_angular_impulse_kg_m2_s;
        source.energy_residual_j = kinetic
            + source.heat_j.iter().sum::<f64>()
            + source.numerical_damping_j
            + source.angular_wall_loss_j
            - source.boundary_energy_j
            - source.neutral_thermal_force_work_j
            - report.spatial_momentum_work_j;
        source.angular_momentum_residual_kg_m2_s = angular
            + source.angular_wall_momentum_outflow_kg_m2_s
            - self.dt * source.torque_nm
            - report.spatial_angular_impulse_kg_m2_s;
        if [
            report.spatial_energy_j,
            report.spatial_momentum_work_j,
            report.actual_numerical_damping_j,
            report.continuity_residual,
            report.momentum_residual,
            report.energy_residual,
            source.energy_residual_j,
            source.angular_momentum_residual_kg_m2_s,
        ]
        .iter()
        .any(|v| !v.is_finite())
        {
            return Err("nonfinite common spatial ledger".into());
        }
        // This transformation must preserve the already checked source work
        // identity. Its arithmetic allowance scales with actual operands, not
        // net work or a convergence-tolerance floor.
        identity_scale += report.spatial_momentum_work_j.abs()
            + report.actual_numerical_damping_j.abs()
            + source.heat_j.iter().map(|v| v.abs()).sum::<f64>()
            + source.boundary_energy_j.abs()
            + source.neutral_thermal_force_work_j.abs()
            + source.angular_wall_loss_j.abs();
        let neps = (128 * old.len() + 32) as f64 * f64::EPSILON;
        let bound = neps / (1. - neps) * identity_scale;
        if (source.energy_residual_j - original_residual).abs() > bound {
            return Err("spatial variable-mass kinetic work identity failed".into());
        }
        Ok(report)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge::Geometry;
    fn fixture() -> (Grid, Vec<Cell>) {
        let grid = Grid::new(
            Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.,
                cathode_length: 0.,
            },
            8,
            8,
        )
        .unwrap();
        let cells = vec![Cell::published_cold(); grid.centers.len()];
        (grid, cells)
    }
    #[test]
    fn conservative_rhs_preserves_internal_energy_and_closed_face_inventories() {
        let (grid, mut old) = fixture();
        for (i, c) in old.iter_mut().enumerate() {
            for s in 0..2 {
                c.neutrals[s].velocity_m_s = [2. * grid.centers[i][0], 3., 1.];
                c.neutrals[s].temperature_ev *= 1. + grid.centers[i][1];
            }
        }
        let p = prepare(&grid, &old, &old, 1e-9).unwrap();
        for s in 0..2 {
            let mut change = [0.; 3];
            let mut activity = [0.; 3];
            for i in 0..old.len() {
                let a = old[i].neutrals[s];
                let b = p.base[i].neutrals[s];
                assert!(
                    (b.number_density_m3 * b.temperature_ev
                        / (a.number_density_m3 * a.temperature_ev)
                        - 1.)
                        .abs()
                        < 5e-16
                );
                for (j, k) in [0, 2, 4].iter().enumerate() {
                    let x = p.rates[i][s][*k] * grid.volume(i);
                    change[j] += x;
                    activity[j] += x.abs();
                }
            }
            for j in 0..3 {
                assert!(
                    change[j].abs() <= 2e-14 * activity[j],
                    "{change:?} {activity:?}"
                );
            }
        }
    }
    #[test]
    fn finish_checks_transformation_against_original_source_identity() {
        let (grid, old) = fixture();
        let p = prepare(&grid, &old, &old, 1e-12).unwrap();
        let mut source = SourceReport::default();
        source.cell_dissipation = vec![Default::default(); old.len()];
        p.finish(&grid, &old, &p.base, &mut source).unwrap();
        source.energy_residual_j = 1.;
        assert!(matches!(
            p.finish(&grid, &old, &p.base, &mut source),
            Err(Error::Domain(_))
        ));
    }
    #[test]
    fn charged_isotope_population_is_frozen() {
        let (grid, old) = fixture();
        let mut trial = old.clone();
        trial[0].ion_h_fraction = 0.3;
        assert!(matches!(
            prepare(&grid, &old, &trial, 1e-9),
            Err(Error::Domain(_))
        ));
    }
    #[test]
    fn variable_mass_identity_uses_actual_old_not_artificial_rhs() {
        let (mo, mn, uo, un, dt): (f64, f64, f64, f64, f64) = (2., 3., 4., 5., 0.2);
        let mass_rate = (mn - mo) / dt;
        let spatial_momentum = 7.;
        let source_force = (mn * un - mo * uo) / dt - spatial_momentum;
        let kinetic = 0.5 * (mn * un * un - mo * uo * uo);
        let actual_be = 0.5 * mo * (un - uo).powi(2);
        let work = dt * (un * (spatial_momentum + source_force) - 0.5 * un * un * mass_rate);
        assert!((kinetic + actual_be - work).abs() < 1e-13);
        let base = (mo * uo + dt * spatial_momentum) / mn;
        assert!((0.5 * mn * (un - base).powi(2) - actual_be).abs() > 1.);
    }
}
