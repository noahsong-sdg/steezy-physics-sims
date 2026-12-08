//! Cellwise electrical work and force reconstructed from the solved face currents.
#[derive(Debug)]
pub struct Deposition {
    pub electron_joule_w_m3: Vec<f64>,
    pub ion_joule_w_m3: Vec<f64>,
    /// Adjoint-weighted gas-frame drift currents; angular LAB forcing uses the explicit lab fields.
    pub electron_radial_current_a_m2: Vec<f64>,
    pub ion_radial_current_a_m2: Vec<f64>,
    /// Species laboratory currents include equal/opposite gas convection.
    pub electron_lab_radial_current_a_m2: Vec<f64>,
    pub ion_lab_radial_current_a_m2: Vec<f64>,
    /// Adjoint-weighted gas-frame azimuthal drift currents.
    pub electron_azimuthal_current_a_m2: Vec<f64>,
    pub ion_azimuthal_current_a_m2: Vec<f64>,
    /// Full radial Lorentz force, including the eliminated-field magnetic brake.
    pub radial_force_n_m3: Vec<f64>,
    /// Frozen full-tensor brake: F_r = Hall drive - radial_drag * u_r.
    pub radial_drag_kg_m3_s: Vec<f64>,
    /// B sigma_H/sigma_P J_r drive only; use radial_force_n_m3 for the full brake.
    pub hall_radial_force_n_m3: Vec<f64>,
    pub azimuthal_force_n_m3: Vec<f64>,
    pub deposited_joule_power_w: f64,
    pub deposited_torque_nm: f64,
    pub cell_mechanical_power_w: f64,
    /// Cell force work minus Electrical::solve mechanical power. In particular,
    /// the original outer-wall face uses zero motional EMF despite finite gas u.
    pub mechanical_mismatch_w: f64,
}

/// A material half-face with its electrical length and adjoint work length.
#[derive(Clone, Copy)]
pub(crate) struct Half {
    pub cell: usize,
    pub area: f64,
    pub length: f64,
    pub work_length: f64,
    pub current: f64,
    pub radial: bool,
}
pub(crate) fn full(
    grid: &crate::discharge::Grid,
    material: &[crate::discharge_material::Input],
    u_r: &[f64],
    u_theta: &[f64],
    b: f64,
    halves: &[Half],
) -> Result<Deposition, String> {
    let n = material.len();
    let mut d = Deposition {
        electron_joule_w_m3: vec![0.; n],
        ion_joule_w_m3: vec![0.; n],
        electron_radial_current_a_m2: vec![0.; n],
        ion_radial_current_a_m2: vec![0.; n],
        electron_lab_radial_current_a_m2: vec![0.; n],
        ion_lab_radial_current_a_m2: vec![0.; n],
        electron_azimuthal_current_a_m2: vec![0.; n],
        ion_azimuthal_current_a_m2: vec![0.; n],
        hall_radial_force_n_m3: vec![0.; n],
        radial_force_n_m3: vec![0.; n],
        radial_drag_kg_m3_s: vec![0.; n],
        azimuthal_force_n_m3: vec![0.; n],
        deposited_joule_power_w: 0.,
        deposited_torque_nm: 0.,
        cell_mechanical_power_w: 0.,
        mechanical_mismatch_w: 0.,
    };
    for h in halves {
        let i = h.cell;
        let m = material[i];
        let sigma = m.evaluate([0.; 3]).map_err(str::to_owned)?.conductivity;
        let j = h.current / h.area;
        let s = h.work_length / h.length;
        let v = s * u_r[i];
        let w = s * u_theta[i];
        let e = if h.radial {
            [
                j / sigma.pedersen - sigma.hall / sigma.pedersen * b * v,
                -b * v,
                0.,
            ]
        } else {
            [0., 0., j / sigma.parallel]
        };
        let response = m.evaluate(e).map_err(str::to_owned)?;
        let volume_weight = h.area * h.length / grid.volume(i);
        d.electron_joule_w_m3[i] += volume_weight * response.q_omega_e_w_m3;
        d.ion_joule_w_m3[i] += volume_weight * response.q_omega_i_w_m3;
        if h.radial {
            let weight = volume_weight * s;
            let convection =
                crate::discharge_material::ELEMENTARY_CHARGE_C * m.electron_density_m3 * v;
            d.electron_radial_current_a_m2[i] += weight * response.electron_current_a_m2[0];
            d.ion_radial_current_a_m2[i] += weight * response.ion_current_a_m2[0];
            d.electron_lab_radial_current_a_m2[i] +=
                weight * (response.electron_current_a_m2[0] - convection);
            d.ion_lab_radial_current_a_m2[i] +=
                weight * (response.ion_current_a_m2[0] + convection);
            d.electron_azimuthal_current_a_m2[i] += weight * response.electron_current_a_m2[1];
            d.ion_azimuthal_current_a_m2[i] += weight * response.ion_current_a_m2[1];
            d.hall_radial_force_n_m3[i] += weight * b * sigma.hall / sigma.pedersen * j;
            d.radial_drag_kg_m3_s[i] += volume_weight
                * s
                * s
                * (sigma.pedersen + sigma.hall * sigma.hall / sigma.pedersen)
                * b
                * b;
            d.radial_force_n_m3[i] += weight * b * response.total_current_a_m2[1];
            // Jr is the solved normal flux; avoid reconstructing a near-zero
            // flux by subtracting the two Hall constitutive terms.
            d.azimuthal_force_n_m3[i] -= weight * b * j;
            // Frame identity uses the same effective velocities and full tensor.
            let heat = response.q_omega_total_w_m3;
            let work =
                b * response.total_current_a_m2[1] * v - b * response.total_current_a_m2[0] * w;
            let electrical = j * (e[0] - b * w);
            let scale = heat.abs() + work.abs() + electrical.abs();
            if (heat + work - electrical).abs() > 1e-9 * scale {
                return Err("full half-face electrical work identity failed".into());
            }
        }
    }
    for i in 0..n {
        let volume = grid.volume(i);
        d.deposited_joule_power_w += (d.electron_joule_w_m3[i] + d.ion_joule_w_m3[i]) * volume;
        d.deposited_torque_nm += d.azimuthal_force_n_m3[i] * grid.centers[i][0] * volume;
        d.cell_mechanical_power_w +=
            (d.radial_force_n_m3[i] * u_r[i] + d.azimuthal_force_n_m3[i] * u_theta[i]) * volume;
    }
    if [
        d.deposited_joule_power_w,
        d.deposited_torque_nm,
        d.cell_mechanical_power_w,
    ]
    .iter()
    .any(|v| !v.is_finite())
        || d.electron_joule_w_m3
            .iter()
            .chain(&d.ion_joule_w_m3)
            .chain(&d.electron_radial_current_a_m2)
            .chain(&d.ion_radial_current_a_m2)
            .chain(&d.electron_lab_radial_current_a_m2)
            .chain(&d.ion_lab_radial_current_a_m2)
            .chain(&d.electron_azimuthal_current_a_m2)
            .chain(&d.ion_azimuthal_current_a_m2)
            .chain(&d.radial_force_n_m3)
            .chain(&d.radial_drag_kg_m3_s)
            .chain(&d.azimuthal_force_n_m3)
            .any(|v| !v.is_finite())
    {
        return Err("nonfinite full electrical deposition".into());
    }
    Ok(d)
}

#[cfg(test)]
mod tests {
    use crate::{
        discharge::{Electrical, Geometry, Grid},
        discharge_coefficients::Coefficients,
        discharge_material::Input,
    };
    pub(crate) fn coefficients(grid: &Grid) -> Vec<Coefficients> {
        grid.centers
            .iter()
            .map(|p| {
                let material = Input {
                    electron_density_m3: 1e18,
                    ion_mass_kg: 1.6735575e-27,
                    magnetic_field_t: 0.5,
                    nu_en_s: 1e8 * (1. + p[0] / grid.geometry.radius),
                    nu_in_s: 2e6 * (1. + p[1] / grid.geometry.length),
                    nu_ei_s: 3e7,
                };
                Coefficients {
                    material,
                    conductivity: material.evaluate([0.; 3]).unwrap().conductivity,
                    electron_neutral_rate_m3_s: 0.,
                    electron_rate_kernel_coverage: 1.,
                    electron_rate_support_ev: [0., 100.],
                    charge_exchange_frequency_s: [0.; 2],
                    ion_neutral_momentum_frequency_s: [0.; 2],
                    debye_length_m: 1e-5,
                    coulomb_logarithm: 10.,
                    ambipolar_diffusion_m2_s: [1.; 2],
                    electron_thermal_conductivity_w_m_k: [1.; 2],
                }
            })
            .collect()
    }
    fn setup(current: f64, rotating: bool) -> (Electrical, Vec<Coefficients>) {
        let grid = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let c = coefficients(&grid);
        let p: Vec<_> = c.iter().map(|c| c.conductivity.pedersen).collect();
        let z: Vec<_> = c.iter().map(|c| c.conductivity.parallel).collect();
        let u: Vec<_> = grid
            .centers
            .iter()
            .map(|p| {
                if rotating {
                    1000. * p[0] * (1. - p[0] / grid.geometry.radius)
                } else {
                    0.
                }
            })
            .collect();
        (
            Electrical::assemble(grid, &p, &z, &u, 0.5, current).unwrap(),
            c,
        )
    }
    #[test]
    fn heterogeneous_half_resistances_conserve_power_and_torque() {
        let (problem, c) = setup(760., true);
        let solution = problem.solve(1e-11, 20000).unwrap();
        let d = problem.deposition(&solution, &c).unwrap();
        assert!((d.deposited_joule_power_w / solution.joule_power_w - 1.).abs() < 1e-12);
        assert!((d.deposited_torque_nm / solution.torque_nm - 1.).abs() < 1e-12);
        let g = problem.grid();
        let integrated: f64 = (0..c.len())
            .map(|i| (d.electron_joule_w_m3[i] + d.ion_joule_w_m3[i]) * g.volume(i))
            .sum();
        assert_eq!(integrated, d.deposited_joule_power_w);
        for (i, material) in c.iter().enumerate() {
            let jr = d.electron_radial_current_a_m2[i] + d.ion_radial_current_a_m2[i];
            assert!((d.azimuthal_force_n_m3[i] + 0.5 * jr).abs() < 1e-12 * jr.abs().max(1.));
            assert!(
                (d.hall_radial_force_n_m3[i]
                    - 0.5 * material.conductivity.hall / material.conductivity.pedersen * jr)
                    .abs()
                    < 1e-10 * jr.abs().max(1.)
            );
        }
        // The old outer-wall operator uses zero EMF. The nonzero cell gas
        // velocity therefore performs explicitly reported force work there.
        let mut expected = 0.;
        let r = g.geometry.radius - g.dr / 2.;
        for z in 0..g.nz {
            let i = g.index(g.nr - 1, z).unwrap();
            let area = 2. * std::f64::consts::PI * g.geometry.radius * g.dz;
            let current = c[i].conductivity.pedersen * area / (g.dr / 2.) * solution.potential_v[i];
            let weight = (g.geometry.radius.powi(2) - r * r) / 2.;
            let u = 1000. * r * (1. - r / g.geometry.radius);
            expected -= 0.5 * current * weight / r * u;
        }
        assert!(expected.abs() > 1e-8);
        assert!((d.mechanical_mismatch_w - expected).abs() < 1e-8 * solution.joule_power_w.abs());
    }
    #[test]
    fn rest_current_reversal_and_zero_power() {
        let (problem, c) = setup(760., false);
        let s = problem.solve(1e-11, 20000).unwrap();
        let d = problem.deposition(&s, &c).unwrap();
        assert_eq!(d.cell_mechanical_power_w, 0.);
        assert_eq!(d.mechanical_mismatch_w, 0.);
        let (reverse, _) = setup(-760., false);
        let reverse_s = reverse.solve(1e-11, 20000).unwrap();
        let reverse_d = reverse.deposition(&reverse_s, &c).unwrap();
        for i in 0..c.len() {
            assert!(
                (reverse_d.electron_joule_w_m3[i] - d.electron_joule_w_m3[i]).abs()
                    < 1e-9 * d.electron_joule_w_m3[i].abs().max(1.)
            );
            assert!(
                (reverse_d.electron_radial_current_a_m2[i] + d.electron_radial_current_a_m2[i])
                    .abs()
                    < 1e-9
            );
        }
        // Axially varying rotation drives finite closed current loops while
        // the imposed net electrode current and continuum torque remain zero.
        let grid = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let radial: Vec<_> = c.iter().map(|c| c.conductivity.pedersen).collect();
        let axial: Vec<_> = c.iter().map(|c| c.conductivity.parallel).collect();
        let u: Vec<_> = grid
            .centers
            .iter()
            .map(|p| {
                1000.
                    * p[0]
                    * (1. - p[0] / grid.geometry.radius)
                    * (1. + p[1] / grid.geometry.length)
            })
            .collect();
        let rotating_zero = Electrical::assemble(grid, &radial, &axial, &u, 0.5, 0.).unwrap();
        let rotating_zero_s = rotating_zero.solve(1e-10, 20000).unwrap();
        rotating_zero.deposition(&rotating_zero_s, &c).unwrap();
        let (zero, _) = setup(0., false);
        let zero_s = zero.solve(1e-11, 100).unwrap();
        let zero_d = zero.deposition(&zero_s, &c).unwrap();
        assert_eq!(zero_d.deposited_joule_power_w, 0.);
        assert!(zero_d.electron_joule_w_m3.iter().all(|q| *q == 0.));
    }
    #[test]
    fn mismatched_material_and_shapes_rejected() {
        let (problem, mut c) = setup(760., false);
        let s = problem.solve(1e-11, 20000).unwrap();
        assert!(problem.deposition(&s, &c[..1]).is_err());
        c[0].material.nu_en_s *= 2.;
        assert!(problem.deposition(&s, &c).is_err());
        c[0].material.magnetic_field_t = -0.5;
        assert!(problem.deposition(&s, &c).is_err());
    }
}

#[cfg(test)]
mod full_tests {
    use super::*;
    use crate::{
        discharge::{Electrical, Geometry, Grid},
        discharge_material::ELEMENTARY_CHARGE_C,
    };
    fn grid() -> Grid {
        Grid::new(
            Geometry {
                radius: 1.,
                length: 1.,
                cathode_radius: 0.25,
                cathode_length: 0.5,
            },
            8,
            8,
        )
        .unwrap()
    }
    #[test]
    fn independent_tensor_half_work_heat_and_weighted_lab_convection() {
        let grid = grid();
        let n = grid.centers.len();
        for b in [-0.5, 0., 0.5] {
            let mut c = super::tests::coefficients(&grid);
            for c in &mut c {
                c.material.magnetic_field_t = b;
            }
            let material: Vec<_> = c.iter().map(|c| c.material).collect();
            let sigma = material[0].evaluate([0.; 3]).unwrap().conductivity;
            let eta = sigma.hall / sigma.pedersen;
            let brake = sigma.pedersen + sigma.hall.powi(2) / sigma.pedersen;
            for j in [-500., 0., 500.] {
                let h = Half {
                    cell: 0,
                    area: 0.3,
                    length: 0.1,
                    work_length: 0.15,
                    current: j * 0.3,
                    radial: true,
                };
                let ur = vec![20.; n];
                let ut = vec![30.; n];
                let d = full(&grid, &material, &ur, &ut, b, &[h]).unwrap();
                let s = h.work_length / h.length;
                let v = s * ur[0];
                let w = s * ut[0];
                let expected_heat = (j * j / sigma.pedersen - 2. * eta * b * j * v
                    + brake * b * b * v * v)
                    * h.area
                    * h.length;
                let expected_work =
                    (eta * b * j * v - brake * b * b * v * v - b * j * w) * h.area * h.length;
                let scale = expected_heat.abs() + expected_work.abs() + 1.;
                assert!((d.deposited_joule_power_w - expected_heat).abs() < 1e-11 * scale);
                assert!((d.cell_mechanical_power_w - expected_work).abs() < 1e-11 * scale);
                let convection = ELEMENTARY_CHARGE_C
                    * material[0].electron_density_m3
                    * v
                    * s
                    * h.area
                    * h.length
                    / grid.volume(0);
                assert!(
                    (d.ion_lab_radial_current_a_m2[0] - d.ion_radial_current_a_m2[0] - convection)
                        .abs()
                        < 1e-10 * convection.abs()
                );
                assert!(
                    (d.electron_lab_radial_current_a_m2[0] - d.electron_radial_current_a_m2[0]
                        + convection)
                        .abs()
                        < 1e-10 * convection.abs()
                );
                let total_lab =
                    d.electron_lab_radial_current_a_m2[0] + d.ion_lab_radial_current_a_m2[0];
                assert!((total_lab - j * s * h.area * h.length / grid.volume(0)).abs() < 1e-9);
                assert!(d.deposited_joule_power_w >= 0.);
                for i in 0..c.len() {
                    let expected_force =
                        d.hall_radial_force_n_m3[i] - d.radial_drag_kg_m3_s[i] * ur[i];
                    let scale = d.hall_radial_force_n_m3[i].abs()
                        + (d.radial_drag_kg_m3_s[i] * ur[i]).abs();
                    assert!(
                        (d.radial_force_n_m3[i] - expected_force).abs() < 1e-11 * scale.max(1.)
                    );
                }
            }
        }
    }
    #[test]
    fn full_heterogeneous_faces_close_power_torque_and_insulating_halves() {
        for b in [-0.5, 0.5] {
            for current in [0., 760.] {
                let grid = grid();
                let mut c = super::tests::coefficients(&grid);
                for c in &mut c {
                    c.material.magnetic_field_t = b;
                    c.conductivity = c.material.evaluate([0.; 3]).unwrap().conductivity;
                }
                let ur: Vec<_> = grid
                    .centers
                    .iter()
                    .map(|p| 20. * (1. + p[0]) * (1. + p[1]))
                    .collect();
                let ut: Vec<_> = grid
                    .centers
                    .iter()
                    .map(|p| 30. * p[0] * (1. + p[1]))
                    .collect();
                let field =
                    Electrical::assemble_full(grid.clone(), &c, &ur, &ut, b, current).unwrap();
                let solution = field.solve(1e-10, 20000).unwrap();
                let d = field.deposition(&solution, &c).unwrap();
                let scale = solution.joule_power_w.abs() + solution.mechanical_power_w.abs() + 1.;
                assert!(
                    (solution.electrical_power_w
                        - solution.joule_power_w
                        - solution.mechanical_power_w)
                        .abs()
                        < 1e-10 * scale
                );
                assert!(
                    (solution.boundary_power_w
                        - solution.joule_power_w
                        - solution.mechanical_power_w)
                        .abs()
                        < 1e-7 * scale
                );
                assert!((d.deposited_torque_nm - solution.torque_nm).abs() < 1e-8);
                assert_eq!(d.mechanical_mismatch_w, 0.);
                assert!(d.deposited_joule_power_w >= 0.);
                for i in 0..c.len() {
                    let expected_force =
                        d.hall_radial_force_n_m3[i] - d.radial_drag_kg_m3_s[i] * ur[i];
                    let scale = d.hall_radial_force_n_m3[i].abs()
                        + (d.radial_drag_kg_m3_s[i] * ur[i]).abs();
                    assert!(
                        (d.radial_force_n_m3[i] - expected_force).abs() < 1e-11 * scale.max(1.)
                    );
                }
                // These cells have a radial insulating cathode half. Radial
                // current is zero there, but Hall brake/heat are not omitted.
                let side = grid.index(2, 0).unwrap();
                let right = grid.index(3, 0).unwrap();
                let pa = c[side].conductivity.pedersen;
                let pb = c[right].conductivity.pedersen;
                let eta = c[side].conductivity.hall / pa;
                let eta_b = c[right].conductivity.hall / pb;
                let h = grid.dr / 2.;
                let outer_area = 2. * std::f64::consts::PI * 3. * grid.dr * grid.dz;
                let inner_area = 2. * std::f64::consts::PI * 2. * grid.dr * grid.dz;
                let g = (2. * pa * pb / (pa + pb)) * outer_area / grid.dr;
                let outer_current = g
                    * (solution.potential_v[side] - solution.potential_v[right]
                        + b * h * (ut[side] + eta * ur[side] + ut[right] + eta_b * ur[right]));
                let brake = pa + c[side].conductivity.hall.powi(2) / pa;
                let expected = (outer_area
                    * h
                    * (b * eta * outer_current / outer_area - brake * b * b * ur[side])
                    - inner_area * h * brake * b * b * ur[side])
                    / grid.volume(side);
                assert!(
                    (d.radial_force_n_m3[side] - expected).abs() < 1e-10 * expected.abs().max(1.)
                );
                let mut stale = c.clone();
                stale[0].material.nu_en_s *= 2.;
                assert!(field.deposition(&solution, &stale).is_err());
                let mut stale = c.clone();
                stale[0].conductivity.hall *= 2.;
                assert!(
                    Electrical::assemble_full(grid.clone(), &stale, &ur, &ut, b, current).is_err()
                );
            }
        }
    }
    #[test]
    fn full_zero_motion_matches_legacy_and_rejects_bad_arrays() {
        let grid = grid();
        let c = super::tests::coefficients(&grid);
        let n = c.len();
        let zero = vec![0.; n];
        let radial: Vec<_> = c.iter().map(|c| c.conductivity.pedersen).collect();
        let axial: Vec<_> = c.iter().map(|c| c.conductivity.parallel).collect();
        let legacy = Electrical::assemble(grid.clone(), &radial, &axial, &zero, 0.5, 760.)
            .unwrap()
            .solve(1e-10, 20000)
            .unwrap();
        let full = Electrical::assemble_full(grid.clone(), &c, &zero, &zero, 0.5, 760.)
            .unwrap()
            .solve(1e-10, 20000)
            .unwrap();
        assert_eq!(legacy.potential_v, full.potential_v);
        assert!((legacy.joule_power_w / full.joule_power_w - 1.).abs() < 1e-12);
        assert!(Electrical::assemble_full(grid.clone(), &c, &[], &zero, 0.5, 760.).is_err());
        assert!(Electrical::assemble_full(grid, &c, &vec![f64::NAN; n], &zero, 0.5, 760.).is_err());
    }
}
