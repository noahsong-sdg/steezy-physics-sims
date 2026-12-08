//! Local perpendicular dynamic discharge block; no spatial field assembly.
//! Cao–Acciarri Eqs.(2),(35),(41)–(42): https://arxiv.org/html/2611.37058v1
//! Lab E_theta=0. Electron and ion-r momentum are algebraic; ion-theta and
//! both neutral r/theta momenta retain inertia. Frozen reciprocal pair drag
//! excludes H-D (owned by the neutral exchange block). z is unchanged.
use crate::{
    discharge_coefficients::Coefficients,
    discharge_material::{ELECTRON_MASS_KG as ME, ELEMENTARY_CHARGE_C as E},
    discharge_state::{Cell, EV_J, MASSES},
};
const N: usize = 8;
type Vector = [f64; N];
#[derive(Clone, Debug)]
pub struct Response {
    pub conductance_s_m: f64,
    pub current_offset_a_m2: f64,
    initial: Cell,
    dt: f64,
    mass: Vector,
    old: Vector,
    zero: Vector,
    field: Vector,
    pairs: [(usize, usize, f64); 5],
    species_mass: [f64; 4],
}
#[derive(Clone, Debug)]
pub struct Step {
    /// Ordered electron, ion, H, D; components r,theta.
    pub endpoint_velocity_m_s: [[f64; 2]; 4],
    pub current_a_m2: [f64; 2],
    /// Ordered ei,eH,eD,iH,iD; each pair counted once.
    pub pair_dissipation_w_m3: [f64; 5],
    /// Same species order; physical friction only, excludes BE damping.
    pub physical_heat_j_m3: [f64; 4],
    pub kinetic_change_j_m3: f64,
    pub numerical_damping_j_m3: f64,
    /// DeltaK + physicalheat + BE damping - dt Er Jr.
    pub energy_residual_j_m3: f64,
    initial: Cell,
}
fn close(a: f64, b: f64) -> bool {
    a.is_finite() && b.is_finite() && (a - b).abs() <= 64. * f64::EPSILON * a.abs().max(b.abs())
}
// Row equilibration followed by partial pivoting; no artificial pivot floors.
fn solve(mut a: [[f64; N]; N], mut b: Vector) -> Result<Vector, String> {
    for i in 0..N {
        let scale = a[i].iter().fold(0f64, |m, v| m.max(v.abs()));
        if !scale.is_finite() || scale == 0. {
            return Err("singular/nonfinite dynamic momentum row".into());
        }
        for v in &mut a[i] {
            *v /= scale;
        }
        b[i] /= scale;
    }
    for k in 0..N {
        let p = (k..N)
            .max_by(|i, j| a[*i][k].abs().total_cmp(&a[*j][k].abs()))
            .unwrap();
        if a[p][k] == 0. || !a[p][k].is_finite() {
            return Err("singular dynamic momentum matrix".into());
        }
        a.swap(k, p);
        b.swap(k, p);
        for i in k + 1..N {
            let factor = a[i][k] / a[k][k];
            for j in k..N {
                a[i][j] -= factor * a[k][j];
            }
            b[i] -= factor * b[k];
        }
    }
    let mut x = [0.; N];
    for i in (0..N).rev() {
        let mut value = b[i];
        for j in i + 1..N {
            value -= a[i][j] * x[j];
        }
        x[i] = value / a[i][i];
    }
    if x.iter().any(|v| !v.is_finite()) {
        return Err("unrepresentable dynamic momentum solution".into());
    }
    Ok(x)
}
impl Response {
    /// Both neutral populations must be positive. Frequencies are externally
    /// qualified; this module invents no collision rates.
    pub fn new(cell: &Cell, c: &Coefficients, dt: f64) -> Result<Self, String> {
        cell.validate()?;
        if !dt.is_finite() || dt <= 0. || cell.neutrals.iter().any(|n| n.number_density_m3 <= 0.) {
            return Err("dynamic block requires positive dt and both neutral populations".into());
        }
        let m = c.material;
        let ne = cell.electron_density_m3;
        let mi = cell.ion_mass();
        let nn = cell.neutrals.map(|s| s.number_density_m3);
        let nus = c.ion_neutral_momentum_frequency_s;
        let values = [
            m.nu_en_s,
            m.nu_in_s,
            m.nu_ei_s,
            c.electron_neutral_rate_m3_s,
            nus[0],
            nus[1],
        ];
        if values.iter().any(|v| !v.is_finite() || *v < 0.)
            || !m.magnetic_field_t.is_finite()
            || !close(m.electron_density_m3, ne)
            || !close(m.ion_mass_kg, mi)
            || !close(m.nu_in_s, nus.iter().sum())
            || !close(
                m.nu_en_s,
                c.electron_neutral_rate_m3_s * nn.iter().sum::<f64>(),
            )
        {
            return Err(
                "dynamic coefficients do not match cell or reciprocal frequency totals".into(),
            );
        }
        let species_mass = [ME, mi, MASSES[0], MASSES[1]];
        let rho = [ME * ne, mi * ne, MASSES[0] * nn[0], MASSES[1] * nn[1]];
        let mass = [0., 0., 0., rho[1], rho[2], rho[2], rho[3], rho[3]];
        let old = [
            0.,
            0.,
            0.,
            cell.ion_azimuthal_velocity_m_s,
            cell.neutrals[0].velocity_m_s[0],
            cell.neutrals[0].velocity_m_s[1],
            cell.neutrals[1].velocity_m_s[0],
            cell.neutrals[1].velocity_m_s[1],
        ];
        let pairs = [
            (0, 1, rho[0] * m.nu_ei_s),
            (0, 2, rho[0] * c.electron_neutral_rate_m3_s * nn[0]),
            (0, 3, rho[0] * c.electron_neutral_rate_m3_s * nn[1]),
            (1, 2, rho[1] * nus[0]),
            (1, 3, rho[1] * nus[1]),
        ];
        let mut a = [[0.; N]; N];
        let mut rhs = [0.; N];
        let mut forcing = [0.; N];
        for i in 0..N {
            a[i][i] = mass[i] / dt;
            rhs[i] = a[i][i] * old[i];
        }
        for &(s, t, k) in &pairs {
            for axis in 0..2 {
                let i = 2 * s + axis;
                let j = 2 * t + axis;
                a[i][i] += k;
                a[j][j] += k;
                a[i][j] -= k;
                a[j][i] -= k;
            }
        }
        let q = ne * E;
        for (s, sign) in [(0, 1.), (1, -1.)] {
            a[2 * s][2 * s + 1] += sign * q * m.magnetic_field_t;
            a[2 * s + 1][2 * s] -= sign * q * m.magnetic_field_t;
        }
        forcing[0] = -q;
        forcing[2] = q;
        let zero = solve(a, rhs)?;
        let field = solve(a, forcing)?;
        let conductance_s_m = q * (field[2] - field[0]);
        let current_offset_a_m2 = q * (zero[2] - zero[0]);
        if !conductance_s_m.is_finite() || conductance_s_m <= 0. || !current_offset_a_m2.is_finite()
        {
            return Err("dynamic response has no positive finite radial conductance".into());
        }
        Ok(Self {
            conductance_s_m,
            current_offset_a_m2,
            initial: *cell,
            dt,
            mass,
            old,
            zero,
            field,
            pairs,
            species_mass,
        })
    }
    pub fn evaluate(&self, radial_field_v_m: f64) -> Result<Step, String> {
        if !radial_field_v_m.is_finite() {
            return Err("nonfinite dynamic radial field".into());
        }
        let x: Vector = std::array::from_fn(|i| self.zero[i] + radial_field_v_m * self.field[i]);
        let endpoint_velocity_m_s = std::array::from_fn(|s| [x[2 * s], x[2 * s + 1]]);
        let mut heat = [0.; 4];
        let mut diss = [0.; 5];
        for (p, &(s, t, k)) in self.pairs.iter().enumerate() {
            diss[p] = k * ((x[2 * s] - x[2 * t]).powi(2) + (x[2 * s + 1] - x[2 * t + 1]).powi(2));
            // Eq42: ion-neutral resonant pair gets half each. Electron pairs
            // use an explicit elastic inverse-mass partition (not Eq42's fit).
            let share = if s == 1 {
                0.5
            } else {
                self.species_mass[t] / (self.species_mass[s] + self.species_mass[t])
            };
            heat[s] += self.dt * diss[p] * share;
            heat[t] += self.dt * diss[p] * (1. - share);
        }
        let kinetic_change_j_m3 = (0..N)
            .map(|i| 0.5 * self.mass[i] * (x[i] - self.old[i]) * (x[i] + self.old[i]))
            .sum::<f64>();
        let numerical_damping_j_m3 = (0..N)
            .map(|i| 0.5 * self.mass[i] * (x[i] - self.old[i]).powi(2))
            .sum::<f64>();
        let q = self.initial.electron_density_m3 * E;
        let current_a_m2 = [q * (x[2] - x[0]), q * (x[3] - x[1])];
        let energy_residual_j_m3 =
            kinetic_change_j_m3 + heat.iter().sum::<f64>() + numerical_damping_j_m3
                - self.dt * radial_field_v_m * current_a_m2[0];
        if x.iter()
            .chain(heat.iter())
            .chain(diss.iter())
            .chain([
                &kinetic_change_j_m3,
                &numerical_damping_j_m3,
                &energy_residual_j_m3,
            ])
            .any(|v| !v.is_finite())
        {
            return Err("unrepresentable dynamic endpoint/energy".into());
        }
        Ok(Step {
            endpoint_velocity_m_s,
            current_a_m2,
            pair_dissipation_w_m3: diss,
            physical_heat_j_m3: heat,
            kinetic_change_j_m3,
            numerical_damping_j_m3,
            energy_residual_j_m3,
            initial: self.initial,
        })
    }
}
impl Step {
    /// Apply endpoints and physical heat only. BE damping remains an explicit
    /// numerical energy loss; callers must not silently thermalize it again.
    pub fn apply(&self, cell: &mut Cell) -> Result<(), String> {
        if *cell != self.initial {
            return Err("dynamic endpoint applied to a different initial cell".into());
        }
        let mut next = *cell;
        let ne = next.electron_density_m3;
        next.electron_temperature_ev += self.physical_heat_j_m3[0] / (1.5 * ne * EV_J);
        next.ion_temperature_ev += self.physical_heat_j_m3[1] / (1.5 * ne * EV_J);
        next.ion_azimuthal_velocity_m_s = self.endpoint_velocity_m_s[1][1];
        for s in 0..2 {
            next.neutrals[s].velocity_m_s[..2].copy_from_slice(&self.endpoint_velocity_m_s[s + 2]);
            next.neutrals[s].temperature_ev +=
                self.physical_heat_j_m3[s + 2] / (1.5 * next.neutrals[s].number_density_m3 * EV_J);
        }
        next.validate()?;
        *cell = next;
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge_material::{Conductivity, Input};
    fn fixture(b: f64) -> (Cell, Coefficients) {
        let mut cell = Cell::published_cold();
        cell.electron_density_m3 = 1e19;
        let nn = cell
            .neutrals
            .iter()
            .map(|s| s.number_density_m3)
            .sum::<f64>();
        let material = Input {
            electron_density_m3: cell.electron_density_m3,
            ion_mass_kg: cell.ion_mass(),
            magnetic_field_t: b,
            nu_en_s: 2e7,
            nu_in_s: 3e6,
            nu_ei_s: 5e6,
        };
        (
            cell,
            Coefficients {
                material,
                conductivity: Conductivity {
                    pedersen: 0.,
                    hall: 0.,
                    parallel: 0.,
                },
                electron_neutral_rate_m3_s: 2e7 / nn,
                electron_rate_kernel_coverage: 1.,
                electron_rate_support_ev: [0., 1.],
                charge_exchange_frequency_s: [0.; 2],
                ion_neutral_momentum_frequency_s: [1e6, 2e6],
                debye_length_m: 0.,
                coulomb_logarithm: 0.,
                ambipolar_diffusion_m2_s: [0.; 2],
                electron_thermal_conductivity_w_m_k: [0.; 2],
            },
        )
    }
    fn relative(a: f64, b: f64, tol: f64) {
        assert!(
            (a - b).abs() <= tol * a.abs().max(b.abs()).max(1e-100),
            "{a:e} != {b:e}"
        );
    }
    fn energy(s: &Step, e: f64, dt: f64) {
        let scale = s.kinetic_change_j_m3.abs()
            + s.physical_heat_j_m3.iter().sum::<f64>()
            + s.numerical_damping_j_m3
            + dt * (e * s.current_a_m2[0]).abs();
        assert!(s.energy_residual_j_m3.abs() < 2e-11 * scale.max(1e-100));
    }
    #[test]
    fn zero_field_slip_relaxes_and_pair_heat_is_counted_once() {
        let (mut c, k) = fixture(0.);
        c.ion_azimuthal_velocity_m_s = 1000.;
        c.neutrals[0].velocity_m_s = [20., -300., 0.];
        c.neutrals[1].velocity_m_s = [-30., 100., 0.];
        let dt = 1e-5;
        let response = Response::new(&c, &k, dt).unwrap();
        let step = response.evaluate(0.).unwrap();
        assert!(step.pair_dissipation_w_m3.iter().all(|d| *d >= 0.));
        relative(
            step.physical_heat_j_m3.iter().sum(),
            dt * step.pair_dissipation_w_m3.iter().sum::<f64>(),
            1e-14,
        );
        assert!(step.kinetic_change_j_m3 < 0.);
        energy(&step, 0., dt);
        let before = c;
        step.apply(&mut c).unwrap();
        assert!(c.ion_temperature_ev > before.ion_temperature_ev);
        assert!(step.apply(&mut c).is_err());
    }
    #[test]
    fn affine_response_passivity_and_lorentz_momentum() {
        let (mut c, k) = fixture(0.5);
        c.ion_azimuthal_velocity_m_s = 700.;
        let dt = 2e-7;
        let r = Response::new(&c, &k, dt).unwrap();
        assert!(r.conductance_s_m > 0.);
        for e in [-1000., 0., 400.] {
            let s = r.evaluate(e).unwrap();
            relative(
                s.current_a_m2[0],
                r.conductance_s_m * e + r.current_offset_a_m2,
                2e-12,
            );
            energy(&s, e, dt);
            let delta_r = (4..8)
                .step_by(2)
                .map(|i| r.mass[i] * (s.endpoint_velocity_m_s[i / 2][0] - r.old[i]))
                .sum::<f64>();
            let delta_theta = (1..8)
                .step_by(2)
                .map(|i| r.mass[i] * (s.endpoint_velocity_m_s[i / 2][1] - r.old[i]))
                .sum::<f64>();
            relative(
                delta_r,
                dt * k.material.magnetic_field_t * s.current_a_m2[1],
                2e-10,
            );
            relative(
                delta_theta,
                -dt * k.material.magnetic_field_t * s.current_a_m2[0],
                2e-10,
            );
        }
        let a = r.evaluate(-20.).unwrap();
        let b = r.evaluate(70.).unwrap();
        assert!((b.current_a_m2[0] - a.current_a_m2[0]) * 90. > 0.);
    }
    #[test]
    fn signed_field_symmetries() {
        let (c, k) = fixture(0.7);
        let (d, l) = fixture(-0.7);
        let h = 1e-7;
        let p = Response::new(&c, &k, h).unwrap().evaluate(100.).unwrap();
        let minus_e = Response::new(&c, &k, h).unwrap().evaluate(-100.).unwrap();
        let minus_b = Response::new(&d, &l, h).unwrap().evaluate(100.).unwrap();
        for s in 0..4 {
            relative(
                p.endpoint_velocity_m_s[s][0],
                -minus_e.endpoint_velocity_m_s[s][0],
                1e-12,
            );
            relative(
                p.endpoint_velocity_m_s[s][1],
                -minus_e.endpoint_velocity_m_s[s][1],
                1e-12,
            );
            relative(
                p.endpoint_velocity_m_s[s][0],
                minus_b.endpoint_velocity_m_s[s][0],
                1e-12,
            );
            relative(
                p.endpoint_velocity_m_s[s][1],
                -minus_b.endpoint_velocity_m_s[s][1],
                1e-12,
            );
        }
        relative(
            p.physical_heat_j_m3.iter().sum(),
            minus_b.physical_heat_j_m3.iter().sum(),
            1e-12,
        );
    }
    #[test]
    fn stationary_state_and_first_order_time_refinement() {
        let (c, k) = fixture(0.);
        let zero = Response::new(&c, &k, 1.).unwrap().evaluate(0.).unwrap();
        assert_eq!(zero.physical_heat_j_m3, [0.; 4]);
        let run = |n: usize| {
            let mut cell = c;
            cell.ion_azimuthal_velocity_m_s = 1000.;
            for _ in 0..n {
                Response::new(&cell, &k, 2e-6 / n as f64)
                    .unwrap()
                    .evaluate(0.)
                    .unwrap()
                    .apply(&mut cell)
                    .unwrap();
            }
            cell.ion_azimuthal_velocity_m_s
        };
        let reference = run(2048);
        let a = (run(16) - reference).abs();
        let b = (run(32) - reference).abs();
        assert!(a / b > 1.8 && a / b < 2.3);
        let mut stiff = c;
        stiff.ion_azimuthal_velocity_m_s = 1000.;
        let s = Response::new(&stiff, &k, 1.).unwrap().evaluate(0.).unwrap();
        assert!((s.endpoint_velocity_m_s[1][1] - s.endpoint_velocity_m_s[2][1]).abs() < 0.001);
        energy(&s, 0., 1.);
    }
    #[test]
    fn b_zero_small_dt_recovers_prescribed_rest_gas_material_response() {
        // At B=0, theta inertia decouples. As h→0 neutral radial inertia
        // holds the rest gas fixed, giving the independent static closure.
        let (c, k) = fixture(0.);
        let e = 100.;
        let reference = k.material.evaluate([e, 0., 0.]).unwrap();
        let s = Response::new(&c, &k, 1e-16).unwrap().evaluate(e).unwrap();
        relative(s.current_a_m2[0], reference.total_current_a_m2[0], 1e-9);
        relative(
            s.endpoint_velocity_m_s[0][0],
            reference.electron_drift_m_s[0],
            1e-9,
        );
        relative(
            s.endpoint_velocity_m_s[1][0],
            reference.ion_drift_m_s[0],
            1e-9,
        );
    }
    #[test]
    fn domains_and_coefficient_mismatch() {
        let (mut c, mut k) = fixture(0.);
        assert!(Response::new(&c, &k, 0.).is_err());
        k.material.nu_in_s *= 2.;
        assert!(Response::new(&c, &k, 1e-7).is_err());
        for bad_field in 0..3 {
            let (cell, mut invalid) = fixture(0.);
            match bad_field {
                0 => invalid.material.electron_density_m3 = f64::INFINITY,
                1 => invalid.material.ion_mass_kg = f64::INFINITY,
                _ => invalid.electron_neutral_rate_m3_s = f64::MAX,
            }
            assert!(Response::new(&cell, &invalid, 1e-7).is_err());
        }
        let (_, k) = fixture(0.);
        c.neutrals[0].number_density_m3 = 0.;
        assert!(Response::new(&c, &k, 1e-7).is_err());
    }
}
