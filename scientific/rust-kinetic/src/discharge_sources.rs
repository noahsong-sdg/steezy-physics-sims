//! Frozen-coefficient local plasma exchange, paper Eqs.28–32,41–42.
//! No reactions, neutral-neutral exchange, conduction or Joule heating enters
//! this block. Joule power supplied by the field closure already contains drift
//! friction; the angular ledger must NOT be added again as thermal heating.
use crate::{
    discharge_coefficients::Coefficients,
    discharge_material::ELECTRON_MASS_KG as ME,
    discharge_state::{Cell, EV_J, MASSES},
};

#[derive(Clone, Copy, Debug)]
pub struct ThermalReport {
    /// Signed internal-energy changes, ordered electron, ion, H, D.
    pub energy_change_j_m3: [f64; 4],
}
#[derive(Clone, Copy, Debug)]
pub struct AngularReport {
    pub electron_velocity_m_s: f64,
    pub external_impulse_kg_m2_s: f64,
    /// Backward-Euler endpoint work, including the massless electron node.
    pub external_work_j_m3: f64,
    pub kinetic_change_j_m3: f64,
    /// Integral dt sum K_ab (u_a-new - u_b-new)^2; diagnostic, not new heat.
    pub friction_dissipation_j_m3: f64,
    /// Backward-Euler damping 1/2 sum rho_a (u_a-new - u_a-old)^2.
    pub numerical_dissipation_j_m3: f64,
}

fn solve(mut a: [[f64; 4]; 4], mut b: [f64; 4]) -> Result<[f64; 4], String> {
    for i in 0..4 {
        let scale = a[i].iter().map(|x| x.abs()).fold(0.0, f64::max);
        if !scale.is_finite() || scale == 0.0 || !b[i].is_finite() {
            return Err("unrepresentable local exchange matrix".into());
        }
        for x in &mut a[i] {
            *x /= scale;
        }
        b[i] /= scale;
    }
    for k in 0..4 {
        let p = (k..4)
            .max_by(|&i, &j| a[i][k].abs().total_cmp(&a[j][k].abs()))
            .unwrap();
        a.swap(k, p);
        b.swap(k, p);
        if a[k][k] == 0.0 {
            return Err("singular local exchange matrix".into());
        }
        for i in k + 1..4 {
            let f = a[i][k] / a[k][k];
            for j in k..4 {
                a[i][j] -= f * a[k][j];
            }
            b[i] -= f * b[k];
        }
    }
    let mut x = [0.; 4];
    for i in (0..4).rev() {
        x[i] = (b[i] - (i + 1..4).map(|j| a[i][j] * x[j]).sum::<f64>()) / a[i][i];
    }
    if x.iter().any(|v| !v.is_finite()) {
        return Err("nonfinite local exchange solution".into());
    }
    Ok(x)
}
fn validate(cell: &Cell, c: &Coefficients, dt: f64) -> Result<(), String> {
    cell.validate()?;
    if !dt.is_finite()
        || dt < 0.
        || [c.material.nu_en_s, c.material.nu_ei_s]
            .iter()
            .chain(c.charge_exchange_frequency_s.iter())
            .chain(c.ion_neutral_momentum_frequency_s.iter())
            .any(|v| !v.is_finite() || *v < 0.)
    {
        return Err("finite nonnegative exchange timestep/frequencies required".into());
    }
    if [c.material.ion_mass_kg, c.material.electron_density_m3]
        .iter()
        .any(|x| !x.is_finite() || *x <= 0.)
    {
        return Err("finite positive coefficient mass and plasma density required".into());
    }
    if (c.material.ion_mass_kg / cell.ion_mass() - 1.).abs() > 1e-12
        || (c.material.electron_density_m3 / cell.electron_density_m3 - 1.).abs() > 1e-12
    {
        return Err("exchange coefficients must match cell density and mean ion mass".into());
    }
    Ok(())
}
fn electron_neutral(cell: &Cell, c: &Coefficients) -> [f64; 2] {
    cell.neutrals
        .map(|s| c.material.nu_en_s * s.number_density_m3 / cell.neutral_density())
}
fn laplacian(capacity: [f64; 4], pairs: &[(usize, usize, f64)], dt: f64) -> [[f64; 4]; 4] {
    let mut a = [[0.; 4]; 4];
    for i in 0..4 {
        a[i][i] = capacity[i];
    }
    for &(i, j, g) in pairs {
        let x = dt * g;
        a[i][i] += x;
        a[j][j] += x;
        a[i][j] -= x;
        a[j][i] -= x;
    }
    a
}
fn thermal_pairs(cell: &Cell, c: &Coefficients) -> [(usize, usize, f64); 5] {
    let ne = cell.electron_density_m3;
    let en = electron_neutral(cell, c);
    [
        (0, 1, 3. * ne * ME / cell.ion_mass() * c.material.nu_ei_s),
        (0, 2, 3. * ne * ME / MASSES[0] * en[0]),
        (0, 3, 3. * ne * ME / MASSES[1] * en[1]),
        (1, 2, 1.5 * ne * c.charge_exchange_frequency_s[0]),
        (1, 3, 1.5 * ne * c.charge_exchange_frequency_s[1]),
    ]
}

/// Reciprocal thermal coefficients in m^-3 s^-1, before multiplying by EV_J.
/// Shared by the local Schur response and the spatial common-endpoint stage.
pub(crate) fn validated_thermal_pairs(cell: &Cell, c: &Coefficients) -> Result<[(usize, usize, f64); 5], String> {
    validate(cell, c, 0.0)?;
    Ok(thermal_pairs(cell, c))
}

#[derive(Clone, Copy, Debug)]
pub struct HeavyThermalState {
    /// Ordered ion, H, D, in kBT/eV.
    pub heavy_temperature_ev: [f64; 3],
    /// Positive power transferred from electrons into the three heavy fluids.
    pub electron_exchange_loss_w_m3: f64,
}
/// Affine Schur response of the heavy thermal block to prescribed endpoint Te.
/// Construct once per local nonlinear solve; all conductances/populations freeze
/// at the supplied old cell. No state is mutated and no power is applied twice.
#[derive(Clone, Copy, Debug)]
pub struct HeavyThermalResponse {
    intercept_ev: [f64; 3],
    slope: [f64; 3],
    pub electron_loss_intercept_w_m3: f64,
    pub electron_loss_slope_w_m3_ev: f64,
}
impl HeavyThermalResponse {
    pub fn at_electron_temperature(&self, te: f64) -> Result<HeavyThermalState, String> {
        if !te.is_finite() || te <= 0. {
            return Err("positive finite prescribed electron temperature required".into());
        }
        let temperatures = std::array::from_fn(|i| self.intercept_ev[i] + self.slope[i] * te);
        let loss = self.electron_loss_intercept_w_m3 + self.electron_loss_slope_w_m3_ev * te;
        if temperatures.iter().any(|t| !t.is_finite() || *t <= 0.) || !loss.is_finite() {
            return Err("unrepresentable affine heavy thermal response".into());
        }
        Ok(HeavyThermalState {
            heavy_temperature_ev: temperatures,
            electron_exchange_loss_w_m3: loss,
        })
    }
}
/// Implicit Ti/H/D exchange conditional on the NEW electron temperature.
/// Substituting this affine response into the electron power residual solves
/// heating, radiation and all plasma thermal exchange in the same implicit step.
pub fn heavy_thermal_response(
    cell: &Cell,
    c: &Coefficients,
    dt: f64,
) -> Result<HeavyThermalResponse, String> {
    validate(cell, c, dt)?;
    let ne = cell.electron_density_m3;
    let capacity = [
        1.,
        1.5 * ne,
        1.5 * cell.neutrals[0].number_density_m3,
        1.5 * cell.neutrals[1].number_density_m3,
    ];
    let old = [
        0.,
        cell.ion_temperature_ev,
        cell.neutrals[0].temperature_ev,
        cell.neutrals[1].temperature_ev,
    ];
    let pairs = thermal_pairs(cell, c);
    let mut a = laplacian(capacity, &pairs, dt);
    // Fix the electron node to zero for the intercept; its unit response is a
    // second RHS on the same heavy matrix, rather than finite differencing.
    a[0] = [1., 0., 0., 0.];
    let intercept = solve(
        a,
        std::array::from_fn(|i| if i == 0 { 0. } else { capacity[i] * old[i] }),
    )?;
    let unit = solve(a, [1., 0., 0., 0.])?;
    let intercept_ev = std::array::from_fn(|i| intercept[i + 1]);
    let slope = std::array::from_fn(|i| unit[i + 1]);
    // At Te=0 the loss is -sum Kej*Tj, requiring no subtraction.
    // For the derivative, sum the heavy energy rows: sum Cj*dTj/dTe/dt.
    // This avoids both small-dt subtraction of old/new heavy temperatures and
    // stiff-limit subtraction of a slope arbitrarily close to one.
    let loss_intercept: f64 = -pairs
        .iter()
        .filter(|p| p.0 == 0)
        .map(|p| p.2 * EV_J * intercept[p.1])
        .sum::<f64>();
    let loss_slope: f64 = if dt > 0. {
        (1..4).map(|i| capacity[i] * EV_J * unit[i] / dt).sum()
    } else {
        pairs.iter().filter(|p| p.0 == 0).map(|p| p.2 * EV_J).sum()
    };
    if !loss_intercept.is_finite()
        || !loss_slope.is_finite()
        || loss_slope < 0.
        || intercept_ev
            .iter()
            .chain(slope.iter())
            .any(|v| !v.is_finite() || *v < 0.)
    {
        return Err("nonpositive or unrepresentable heavy thermal response".into());
    }
    Ok(HeavyThermalResponse {
        intercept_ev,
        slope,
        electron_loss_intercept_w_m3: loss_intercept,
        electron_loss_slope_w_m3_ev: loss_slope,
    })
}

/// Backward Euler on reciprocal positive thermal conductances. The last row is
/// replaced by total energy conservation (the sum of the four original rows),
/// retaining a well-conditioned conserved mode in the stiff limit.
pub fn thermal_exchange(
    cell: &mut Cell,
    c: &Coefficients,
    dt: f64,
) -> Result<ThermalReport, String> {
    validate(cell, c, dt)?;
    let ne = cell.electron_density_m3;
    let capacity = [
        1.5 * ne,
        1.5 * ne,
        1.5 * cell.neutrals[0].number_density_m3,
        1.5 * cell.neutrals[1].number_density_m3,
    ];
    let old = [
        cell.electron_temperature_ev,
        cell.ion_temperature_ev,
        cell.neutrals[0].temperature_ev,
        cell.neutrals[1].temperature_ev,
    ];
    if dt == 0. {
        return Ok(ThermalReport {
            energy_change_j_m3: [0.; 4],
        });
    }
    let pairs = thermal_pairs(cell, c);
    let mut a = laplacian(capacity, &pairs, dt);
    let mut rhs = std::array::from_fn(|i| capacity[i] * old[i]);
    a[3] = capacity;
    rhs[3] = (0..4).map(|i| capacity[i] * old[i]).sum();
    let new = solve(a, rhs)?;
    if new.iter().any(|t| *t <= 0.) {
        return Err("nonpositive thermal exchange solution".into());
    }
    cell.electron_temperature_ev = new[0];
    cell.ion_temperature_ev = new[1];
    for s in 0..2 {
        cell.neutrals[s].temperature_ev = new[s + 2];
    }
    Ok(ThermalReport {
        energy_change_j_m3: std::array::from_fn(|i| capacity[i] * EV_J * (new[i] - old[i])),
    })
}

/// Reciprocal ion/electron/neutral drag with algebraic electron momentum.
/// For slipped H/D velocities the electron target is collision weighted, as
/// required by reciprocal species forces; Eq32 follows when the gas is comoving.
/// The returned work/dissipation identity includes external Lorentz work and
/// numerical damping separately, and changes no temperatures.
pub fn angular_exchange(
    cell: &mut Cell,
    c: &Coefficients,
    ion_radial_current_a_m2: f64,
    electron_radial_current_a_m2: f64,
    b: f64,
    dt: f64,
) -> Result<AngularReport, String> {
    validate(cell, c, dt)?;
    if [ion_radial_current_a_m2, electron_radial_current_a_m2, b]
        .iter()
        .any(|x| !x.is_finite())
    {
        return Err("finite currents and magnetic field required".into());
    }
    let ne = cell.electron_density_m3;
    let rho = [
        0.,
        cell.ion_mass() * ne,
        MASSES[0] * cell.neutrals[0].number_density_m3,
        MASSES[1] * cell.neutrals[1].number_density_m3,
    ];
    let old = [
        0.,
        cell.ion_azimuthal_velocity_m_s,
        cell.neutrals[0].velocity_m_s[1],
        cell.neutrals[1].velocity_m_s[1],
    ];
    let en = electron_neutral(cell, c);
    let pairs = [
        (0, 1, ME * ne * c.material.nu_ei_s),
        (0, 2, ME * ne * en[0]),
        (0, 3, ME * ne * en[1]),
        (1, 2, rho[1] * c.ion_neutral_momentum_frequency_s[0]),
        (1, 3, rho[1] * c.ion_neutral_momentum_frequency_s[1]),
    ];
    let force = [
        -electron_radial_current_a_m2 * b,
        -ion_radial_current_a_m2 * b,
        0.,
        0.,
    ];
    if dt == 0. {
        let drag: f64 = pairs.iter().filter(|p| p.0 == 0).map(|p| p.2).sum();
        let velocity = (force[0]
            + pairs
                .iter()
                .filter(|p| p.0 == 0)
                .map(|p| p.2 * old[p.1])
                .sum::<f64>())
            / drag;
        if !velocity.is_finite() {
            return Err("singular algebraic electron balance".into());
        }
        return Ok(AngularReport {
            electron_velocity_m_s: velocity,
            external_impulse_kg_m2_s: 0.,
            external_work_j_m3: 0.,
            kinetic_change_j_m3: 0.,
            friction_dissipation_j_m3: 0.,
            numerical_dissipation_j_m3: 0.,
        });
    }
    // Electron balance is algebraic even for a zero-duration evaluation.
    let mut a = laplacian(rho, &pairs, dt);
    a[0] = [0.; 4];
    for &(i, j, k) in &pairs {
        if i == 0 {
            a[0][0] += k;
            a[0][j] -= k;
        }
    }
    let mut rhs = std::array::from_fn(|i| rho[i] * old[i] + dt * force[i]);
    rhs[0] = force[0];
    // Sum all momentum rows, including dt times the algebraic electron row.
    a[3] = rho;
    rhs[3] = (1..4).map(|i| rho[i] * old[i]).sum::<f64>() + dt * (force[0] + force[1]);
    let new = solve(a, rhs)?;
    let kinetic_change = (1..4)
        .map(|i| 0.5 * rho[i] * (new[i] - old[i]) * (new[i] + old[i]))
        .sum();
    let numerical = (1..4)
        .map(|i| 0.5 * rho[i] * (new[i] - old[i]).powi(2))
        .sum();
    let dissipation = dt
        * pairs
            .iter()
            .map(|&(i, j, k)| k * (new[i] - new[j]).powi(2))
            .sum::<f64>();
    let work = dt * (force[0] * new[0] + force[1] * new[1]);
    if [kinetic_change, numerical, dissipation, work]
        .iter()
        .any(|v| !v.is_finite())
    {
        return Err("unrepresentable angular energy ledger".into());
    }
    cell.ion_azimuthal_velocity_m_s = new[1];
    for s in 0..2 {
        cell.neutrals[s].velocity_m_s[1] = new[s + 2];
    }
    Ok(AngularReport {
        electron_velocity_m_s: new[0],
        external_impulse_kg_m2_s: dt * (force[0] + force[1]),
        external_work_j_m3: work,
        kinetic_change_j_m3: kinetic_change,
        friction_dissipation_j_m3: dissipation,
        numerical_dissipation_j_m3: numerical,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn coefficients(cell: &Cell) -> Coefficients {
        use crate::discharge_material::{Conductivity, Input};
        Coefficients {
            material: Input {
                electron_density_m3: cell.electron_density_m3,
                ion_mass_kg: cell.ion_mass(),
                magnetic_field_t: 0.,
                nu_en_s: 3e8,
                nu_in_s: 5e6,
                nu_ei_s: 2e7,
            },
            conductivity: Conductivity {
                parallel: 0.,
                pedersen: 0.,
                hall: 0.,
            },
            electron_neutral_rate_m3_s: 0.,
            electron_rate_kernel_coverage: 1.,
            electron_rate_support_ev: [0., 1.],
            charge_exchange_frequency_s: [2e6, 3e6],
            ion_neutral_momentum_frequency_s: [2e6, 3e6],
            debye_length_m: 0.,
            coulomb_logarithm: 0.,
            ambipolar_diffusion_m2_s: [0.; 2],
            electron_thermal_conductivity_w_m_k: [0.; 2],
        }
    }
    fn momentum(c: &Cell) -> f64 {
        c.ion_mass() * c.electron_density_m3 * c.ion_azimuthal_velocity_m_s
            + (0..2)
                .map(|s| {
                    MASSES[s] * c.neutrals[s].number_density_m3 * c.neutrals[s].velocity_m_s[1]
                })
                .sum::<f64>()
    }
    // Qualification counterexample: an algebraic zero-field material response
    // cannot supply heat for independently evolving ion/neutral angular slip.
    #[test]
    fn dynamic_slip_heat_gap_survives_timestep_refinement() {
        let mut loss = Vec::new();
        for steps in [100, 200, 400] {
            let mut cell = Cell::published_cold();
            cell.ion_azimuthal_velocity_m_s = 1000.;
            let c = coefficients(&cell);
            assert_eq!(c.material.evaluate([0.; 3]).unwrap().q_omega_total_w_m3, 0.);
            let before = cell.energy_j_m3();
            let mut friction = 0.;
            let mut damping = 0.;
            for _ in 0..steps {
                let r = angular_exchange(&mut cell, &c, 0., 0., 0., 1e-6 / steps as f64).unwrap();
                friction += r.friction_dissipation_j_m3;
                damping += r.numerical_dissipation_j_m3;
            }
            let removed = before - cell.energy_j_m3();
            assert!(friction > 0.);
            assert!((removed - friction - damping).abs() < before * 1e-11);
            loss.push((friction, damping));
        }
        assert!(loss[2].0 > 0.9 * loss[0].0);
        assert!(loss[2].1 < 0.3 * loss[0].1);
    }
    #[test]
    fn affine_heavy_response_reproduces_full_thermal_solve() {
        for dt in [0., 1e-12, 1e-6, 1., 1e6] {
            let mut cell = Cell::published_cold();
            cell.electron_temperature_ev = 7.;
            cell.ion_temperature_ev = 2.;
            cell.neutrals[1].temperature_ev = 0.08;
            let c = coefficients(&cell);
            let response = heavy_thermal_response(&cell, &c, dt).unwrap();
            let mut full = cell;
            thermal_exchange(&mut full, &c, dt).unwrap();
            let conditional = response
                .at_electron_temperature(full.electron_temperature_ev)
                .unwrap();
            for (actual, expected) in conditional.heavy_temperature_ev.iter().zip([
                full.ion_temperature_ev,
                full.neutrals[0].temperature_ev,
                full.neutrals[1].temperature_ev,
            ]) {
                assert!(
                    (actual / expected - 1.).abs() < 2e-10,
                    "dt={dt}: actual={actual}, expected={expected}"
                );
            }
            let residual = 1.5
                * cell.electron_density_m3
                * EV_J
                * (full.electron_temperature_ev - cell.electron_temperature_ev)
                + dt * conditional.electron_exchange_loss_w_m3;
            assert!(
                residual.abs() < cell.energy_j_m3() * 2e-11,
                "dt={dt}: energy residual={residual}"
            );
            assert!(response.at_electron_temperature(f64::NAN).is_err());
        }
    }
    #[test]
    fn affine_loss_retains_small_timestep_physical_limit() {
        let cell = Cell::published_cold();
        let c = coefficients(&cell);
        let te = 3.;
        let expected = thermal_pairs(&cell, &c)
            .iter()
            .filter(|p| p.0 == 0)
            .map(|p| {
                p.2 * EV_J
                    * (te
                        - [
                            0.,
                            cell.ion_temperature_ev,
                            cell.neutrals[0].temperature_ev,
                            cell.neutrals[1].temperature_ev,
                        ][p.1])
            })
            .sum::<f64>();
        let result = heavy_thermal_response(&cell, &c, 1e-30)
            .unwrap()
            .at_electron_temperature(te)
            .unwrap();
        assert!((result.electron_exchange_loss_w_m3 / expected - 1.).abs() < 1e-14);
    }
    #[test]
    fn simultaneous_electron_heating_has_conservative_stiff_limit() {
        let mut cell = Cell::published_cold();
        // Equal initial temperatures give an independent heated-equilibrium prediction.
        cell.electron_temperature_ev = cell.neutrals[0].temperature_ev;
        let before = cell.energy_j_m3();
        let mut c = coefficients(&cell);
        c.material.nu_en_s *= 1e12;
        c.material.nu_ei_s *= 1e12;
        for rate in &mut c.charge_exchange_frequency_s {
            *rate *= 1e12;
        }
        let dt = 1e-6;
        let power = 1e9;
        let ce = 1.5 * cell.electron_density_m3 * EV_J;
        let total_capacity = 1.5 * (2. * cell.electron_density_m3 + cell.neutral_density()) * EV_J;
        let expected = cell.electron_temperature_ev + power * dt / total_capacity;
        let response = heavy_thermal_response(&cell, &c, dt).unwrap();
        let te = (ce * cell.electron_temperature_ev
            + dt * (power - response.electron_loss_intercept_w_m3))
            / (ce + dt * response.electron_loss_slope_w_m3_ev);
        let result = response.at_electron_temperature(te).unwrap();
        cell.electron_temperature_ev = te;
        cell.ion_temperature_ev = result.heavy_temperature_ev[0];
        for s in 0..2 {
            cell.neutrals[s].temperature_ev = result.heavy_temperature_ev[s + 1];
        }
        assert!((cell.energy_j_m3() - before - power * dt).abs() < power * dt * 1e-10);
        for t in [
            te,
            cell.ion_temperature_ev,
            cell.neutrals[0].temperature_ev,
            cell.neutrals[1].temperature_ev,
        ] {
            assert!(
                (t / expected - 1.).abs() < 1e-5,
                "{t} vs stiff expected {expected}"
            );
        }
    }
    #[test]
    fn thermal_conserves_positive_energy_and_stiff_equilibrium() {
        for dt in [0., 1e-12, 1e-6, 1., 1e6] {
            let mut cell = Cell::published_cold();
            cell.electron_temperature_ev = 7.;
            cell.ion_temperature_ev = 2.;
            cell.neutrals[1].temperature_ev = 0.08;
            let c = coefficients(&cell);
            let before = cell.energy_j_m3();
            let capacity = [
                1.5 * cell.electron_density_m3,
                1.5 * cell.electron_density_m3,
                1.5 * cell.neutrals[0].number_density_m3,
                1.5 * cell.neutrals[1].number_density_m3,
            ];
            let expected = (capacity[0] * 7.
                + capacity[1] * 2.
                + capacity[2] * cell.neutrals[0].temperature_ev
                + capacity[3] * 0.08)
                / capacity.iter().sum::<f64>();
            let r = thermal_exchange(&mut cell, &c, dt).unwrap();
            assert!((cell.energy_j_m3() / before - 1.).abs() < 2e-13);
            assert!(r.energy_change_j_m3.iter().sum::<f64>().abs() < before * 2e-13);
            let t = [
                cell.electron_temperature_ev,
                cell.ion_temperature_ev,
                cell.neutrals[0].temperature_ev,
                cell.neutrals[1].temperature_ev,
            ];
            assert!(t.iter().all(|v| *v > 0. && *v <= 7.));
            if dt == 1e6 {
                for v in t {
                    assert!((v / expected - 1.).abs() < 1e-6);
                }
            }
        }
    }
    #[test]
    fn isolated_electron_ion_pair_matches_analytic_backward_euler() {
        let mut cell = Cell::published_cold();
        cell.electron_temperature_ev = 3.;
        cell.ion_temperature_ev = 1.;
        let mut c = coefficients(&cell);
        c.material.nu_en_s = 0.;
        c.charge_exchange_frequency_s = [0.; 2];
        let dt = 0.001;
        let retention = 1. / (1. + 4. * ME / cell.ion_mass() * c.material.nu_ei_s * dt);
        thermal_exchange(&mut cell, &c, dt).unwrap();
        assert!((cell.electron_temperature_ev - (2. + retention)).abs() < 1e-13);
        assert!((cell.ion_temperature_ev - (2. - retention)).abs() < 1e-13);
    }
    #[test]
    fn angular_external_impulse_and_complete_energy_identity() {
        for dt in [0., 1e-10, 1e-6, 0.1] {
            let mut cell = Cell::published_cold();
            cell.ion_azimuthal_velocity_m_s = 1000.;
            cell.neutrals[0].velocity_m_s[1] = 30.;
            cell.neutrals[1].velocity_m_s[1] = -10.;
            let c = coefficients(&cell);
            let p = momentum(&cell);
            let old_t = [
                cell.electron_temperature_ev,
                cell.ion_temperature_ev,
                cell.neutrals[0].temperature_ev,
                cell.neutrals[1].temperature_ev,
            ];
            let r = angular_exchange(&mut cell, &c, 30., -20., 0.5, dt).unwrap();
            let impulse = -5. * dt;
            assert!(
                (momentum(&cell) - p - impulse).abs() < 1e-12 * (p.abs() + impulse.abs() + 1e-30)
            );
            let residual =
                r.kinetic_change_j_m3 + r.friction_dissipation_j_m3 + r.numerical_dissipation_j_m3
                    - r.external_work_j_m3;
            let scale = r.kinetic_change_j_m3.abs()
                + r.friction_dissipation_j_m3
                + r.numerical_dissipation_j_m3
                + r.external_work_j_m3.abs();
            assert!(
                residual.abs() < 1e-9 * scale.max(1e-25),
                "{dt}: residual {residual}, scale {scale}"
            );
            assert_eq!(
                old_t,
                [
                    cell.electron_temperature_ev,
                    cell.ion_temperature_ev,
                    cell.neutrals[0].temperature_ev,
                    cell.neutrals[1].temperature_ev
                ]
            );
            assert!(r.friction_dissipation_j_m3 >= 0. && r.numerical_dissipation_j_m3 >= 0.);
        }
    }
    #[test]
    fn angular_common_rotation_and_stiff_momentum_limit() {
        let mut cell = Cell::published_cold();
        let c = coefficients(&cell);
        cell.ion_azimuthal_velocity_m_s = 40.;
        for n in &mut cell.neutrals {
            n.velocity_m_s[1] = 40.;
        }
        let r = angular_exchange(&mut cell, &c, 0., 0., 0.5, 1.).unwrap();
        assert!((r.electron_velocity_m_s - 40.).abs() < 1e-9);
        assert!((cell.ion_azimuthal_velocity_m_s - 40.).abs() < 1e-9);
        cell.ion_azimuthal_velocity_m_s = 1000.;
        cell.neutrals[0].velocity_m_s[1] = 50.;
        cell.neutrals[1].velocity_m_s[1] = -20.;
        let target =
            momentum(&cell) / (cell.mass_density() + cell.electron_density_m3 * cell.ion_mass());
        angular_exchange(&mut cell, &c, 0., 0., 0.5, 1e6).unwrap();
        for u in [
            cell.ion_azimuthal_velocity_m_s,
            cell.neutrals[0].velocity_m_s[1],
            cell.neutrals[1].velocity_m_s[1],
        ] {
            assert!((u - target).abs() < 1e-5);
        }
    }
    #[test]
    fn rejected_steps_preserve_state() {
        let mut cell = Cell::published_cold();
        let before = cell;
        let mut c = coefficients(&cell);
        c.material.nu_ei_s = -1.;
        assert!(thermal_exchange(&mut cell, &c, 1.).is_err());
        c = coefficients(&cell);
        assert!(angular_exchange(&mut cell, &c, f64::NAN, 0., 1., 1.).is_err());
        c.material.electron_density_m3 *= 2.;
        assert!(thermal_exchange(&mut cell, &c, 1.).is_err());
        assert_eq!(format!("{cell:?}"), format!("{before:?}"));
    }
}
