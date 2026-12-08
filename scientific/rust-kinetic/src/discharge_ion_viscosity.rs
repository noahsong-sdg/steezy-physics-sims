//! Ion azimuthal viscosity; coefficient and no-slip walls from Cao–Acciarri Eq30.
//! https://arxiv.org/html/2611.37058v1#S3.SS6
//! PHYSICAL COMPLETION, not literal reproduction of the printed PDE:
//! rho_i*r^2*d(omega)/dt = div(eta0*r^2*grad(omega)). This conservative
//! Newtonian stress includes grad(eta0), unlike printed eta0*vector_laplacian(u).
//! Printed Eq29 also omits ion viscous heating. Here all removed kinetic energy
//! returns to ion heat; physical viscous dissipation and BE damping are reported
//! separately. No meridional ion stress is introduced.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_state::{Cell, EV_J},
    discharge_transport::{self, Boundary},
};
use std::f64::consts::PI;
#[derive(Debug, Default)]
pub struct Report {
    pub kinetic_change_j: f64,
    pub physical_dissipation_j: f64,
    pub numerical_damping_j: f64,
    pub ion_heat_j: f64,
    pub energy_residual_j: f64,
    pub angular_momentum_change_kg_m2_s: f64,
    pub wall_angular_momentum_outflow_kg_m2_s: f64,
    pub angular_momentum_relative_residual: f64,
    pub diffusion_relative_residual: f64,
}
/// Eq30 eta0, Pa s. nu_i=nu_in+nu_ie; beta_i uses nu_i, not nu_ii.
pub fn viscosity(cell: &Cell, c: &Coefficients) -> Result<f64, String> {
    cell.validate()?;
    let nu = c.material.nu_in_s + c.material.nu_ie_s();
    if !nu.is_finite() || nu <= 0.0 || !c.material.magnetic_field_t.is_finite() {
        return Err(
            "ion viscosity requires positive finite momentum collision frequency and finite B"
                .into(),
        );
    }
    let beta = EV_J * c.material.magnetic_field_t / (cell.ion_mass() * nu);
    let eta = 0.96 * cell.electron_density_m3 * EV_J * cell.ion_temperature_ev
        / nu
        / (1.0 + 4.0 * beta * beta);
    if !eta.is_finite() || eta < 0.0 {
        return Err("unrepresentable ion viscosity".into());
    }
    Ok(eta)
}
fn harmonic(a: f64, b: f64) -> f64 {
    if a == 0.0 || b == 0.0 {
        0.0
    } else {
        2.0 * a.min(b) / (1.0 + a.min(b) / a.max(b))
    }
}
fn transport(
    grid: &Grid,
    cells: &mut [Cell],
    eta: &[f64],
    dt: f64,
    no_slip: bool,
) -> Result<Report, String> {
    let n = grid.centers.len();
    if cells.len() != n
        || eta.len() != n
        || !dt.is_finite()
        || dt < 0.0
        || eta.iter().any(|x| !x.is_finite() || *x < 0.0)
    {
        return Err("invalid ion viscosity fields/timestep".into());
    }
    for cell in cells.iter() {
        cell.validate()?;
    }
    let capacity: Vec<_> = (0..n)
        .map(|i| cells[i].ion_mass() * cells[i].electron_density_m3 * grid.centers[i][0].powi(2))
        .collect();
    let conductivity: Vec<_> = (0..n)
        .map(|i| eta[i] * grid.centers[i][0].powi(2))
        .collect();
    let initial: Vec<_> = (0..n)
        .map(|i| cells[i].ion_azimuthal_velocity_m_s / grid.centers[i][0])
        .collect();
    // transfer=+infinity is the exact no-slip Dirichlet limit, not a fitted
    // large wall drag. Axis/midplane carry no stress and do not appear here.
    let boundaries: Vec<_> = if no_slip {
        discharge_transport::wall_faces(grid)
            .into_iter()
            .map(|f| {
                Boundary::dirichlet(f.cell, f.area_m2, f.half_width_m, conductivity[f.cell], 0.0)
            })
            .collect()
    } else {
        vec![]
    };
    let solved = discharge_transport::solve(
        grid,
        &initial,
        &capacity,
        &conductivity,
        &conductivity,
        dt,
        &boundaries,
        1e-11,
    )?;
    let mut physical_heat = vec![0.0; n];
    // Edge work identity uses exactly the harmonic-face operator of solve().
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(a) = grid.index(r, z) else { continue };
            for axis in 0..2 {
                let neighbor = if axis == 0 {
                    if r + 1 < grid.nr {
                        grid.index(r + 1, z)
                    } else {
                        None
                    }
                } else {
                    if z + 1 < grid.nz {
                        grid.index(r, z + 1)
                    } else {
                        None
                    }
                };
                let Some(b) = neighbor else { continue };
                let (area, h) = if axis == 0 {
                    (2.0 * PI * (r + 1) as f64 * grid.dr * grid.dz, grid.dr)
                } else {
                    (2.0 * PI * grid.centers[a][0] * grid.dr, grid.dz)
                };
                let g = harmonic(conductivity[a], conductivity[b]) * area / h;
                let q = dt * g * (solved.values[a] - solved.values[b]).powi(2);
                physical_heat[a] += 0.5 * q;
                physical_heat[b] += 0.5 * q;
            }
        }
    }
    for (wall, outflow) in boundaries.iter().zip(&solved.boundary_outflow) {
        physical_heat[wall.cell] += solved.values[wall.cell] * outflow;
    }
    let mut report = Report {
        wall_angular_momentum_outflow_kg_m2_s: solved.total_boundary_outflow,
        diffusion_relative_residual: solved.relative_residual,
        ..Report::default()
    };
    let mut next = cells.to_vec();
    let mut scale = 0.0;
    for i in 0..n {
        let volume = grid.volume(i);
        let mass = capacity[i] * volume;
        let change = 0.5 * mass * (solved.values[i] - initial[i]) * (solved.values[i] + initial[i]);
        let damping = 0.5 * mass * (solved.values[i] - initial[i]).powi(2);
        report.kinetic_change_j += change;
        report.numerical_damping_j += damping;
        report.physical_dissipation_j += physical_heat[i];
        report.angular_momentum_change_kg_m2_s += mass * (solved.values[i] - initial[i]);
        scale += mass * initial[i].abs();
        let heat = physical_heat[i] + damping;
        report.ion_heat_j += heat;
        next[i].ion_azimuthal_velocity_m_s = solved.values[i] * grid.centers[i][0];
        next[i].ion_temperature_ev += heat / (1.5 * cells[i].electron_density_m3 * EV_J * volume);
        next[i].validate()?;
    }
    report.energy_residual_j = report.kinetic_change_j + report.ion_heat_j;
    let balance =
        report.angular_momentum_change_kg_m2_s + report.wall_angular_momentum_outflow_kg_m2_s;
    report.angular_momentum_relative_residual = if scale == 0.0 {
        balance
    } else {
        balance / scale
    };
    cells.copy_from_slice(&next);
    Ok(report)
}
/// Frozen eta0, implicit conservative stress, source no-slip walls and heat return.
/// A failed solve leaves cells untouched. All physical walls/cathode are at rest.
pub fn advance(
    grid: &Grid,
    cells: &mut [Cell],
    collision: &[Coefficients],
    dt: f64,
) -> Result<Report, String> {
    if collision.len() != cells.len() {
        return Err("ion viscosity collision field mismatch".into());
    }
    let eta = cells
        .iter()
        .zip(collision)
        .map(|(cell, c)| viscosity(cell, c))
        .collect::<Result<Vec<_>, _>>()?;
    transport(grid, cells, &eta, dt, true)
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge::Geometry;
    fn grid(n: usize) -> Grid {
        Grid::new(
            Geometry {
                radius: 0.02,
                length: 0.04,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            n,
            n * 2,
        )
        .unwrap()
    }
    #[test]
    fn source_eta_and_twice_ion_hall_parameter() {
        use crate::{discharge_coefficients, discharge_electrons::ElasticTable};
        let table=ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        let cell = Cell::published_cold();
        let zero = discharge_coefficients::evaluate(cell.coefficients_state(0.0), &table).unwrap();
        let field = discharge_coefficients::evaluate(cell.coefficients_state(0.5), &table).unwrap();
        let nu = zero.material.nu_in_s + zero.material.nu_ie_s();
        let expected = 0.96 * cell.electron_density_m3 * EV_J * cell.ion_temperature_ev / nu;
        assert!((viscosity(&cell, &zero).unwrap() / expected - 1.0).abs() < 1e-14);
        let beta = EV_J * 0.5 / (cell.ion_mass() * nu);
        assert!(
            (viscosity(&cell, &field).unwrap() / expected - 1.0 / (1.0 + 4.0 * beta * beta)).abs()
                < 1e-14
        );
    }
    #[test]
    fn stress_free_rigid_rotation_zero_and_axis_regular() {
        let g = grid(8);
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s = 1234.0 * g.centers[i][0];
        }
        let old: Vec<_> = cells.iter().map(|c| c.ion_azimuthal_velocity_m_s).collect();
        let eta: Vec<_> = g
            .centers
            .iter()
            .map(|p| 1e-6 * (1.0 + 10.0 * p[0]))
            .collect();
        let r = transport(&g, &mut cells, &eta, 1e-6, false).unwrap();
        for (a, b) in cells.iter().zip(old) {
            assert!((a.ion_azimuthal_velocity_m_s - b).abs() < 1e-12);
        }
        assert!(r.physical_dissipation_j.abs() < 1e-25);
        assert!(cells[0].ion_azimuthal_velocity_m_s.is_finite());
    }
    #[test]
    fn no_slip_variable_viscosity_wall_torque_and_total_energy() {
        let g = grid(8);
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s = 1e5 * g.centers[i][0];
        }
        let eta: Vec<_> = g
            .centers
            .iter()
            .map(|p| 1e-6 * (1.0 + p[1] / g.geometry.length))
            .collect();
        let old: f64 = cells
            .iter()
            .enumerate()
            .map(|(i, c)| c.energy_j_m3() * g.volume(i))
            .sum();
        let r = transport(&g, &mut cells, &eta, 1e-7, true).unwrap();
        let new: f64 = cells
            .iter()
            .enumerate()
            .map(|(i, c)| c.energy_j_m3() * g.volume(i))
            .sum();
        assert!(
            r.physical_dissipation_j > 0.0
                && r.numerical_damping_j > 0.0
                && r.kinetic_change_j < 0.0
        );
        assert!(r.wall_angular_momentum_outflow_kg_m2_s > 0.0);
        assert!(r.angular_momentum_relative_residual.abs() < 1e-10);
        assert!(r.energy_residual_j.abs() < 1e-9 * r.ion_heat_j);
        assert!((new / old - 1.0).abs() < 1e-12);
        // BE damping is already thermalized. Counting it as another global
        // loss would produce a spurious defect despite this closed energy sum.
        assert!((r.ion_heat_j - r.physical_dissipation_j - r.numerical_damping_j).abs()
            < 1e-12 * r.ion_heat_j);
        assert!((new - old).abs() < 1e-6 * r.numerical_damping_j);
    }
    #[test]
    fn masked_cathode_no_slip_keeps_energy_and_wall_torque_balance() {
        let g = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s = 1e4 * g.centers[i][0];
        }
        let r = transport(&g, &mut cells, &vec![1e-7; g.centers.len()], 1e-8, true).unwrap();
        assert!(r.wall_angular_momentum_outflow_kg_m2_s > 0.0);
        assert!(r.angular_momentum_relative_residual.abs() < 1e-10);
        assert!(r.energy_residual_j.abs() < 1e-9 * r.ion_heat_j);
    }
    #[test]
    fn constant_eta_axial_cosine_refines_to_vector_laplacian_mode() {
        // omega independent of r: vector Laplacian(r*omega)/r = omega_zz.
        // Stress-free auxiliary boundaries isolate this exact operator mode;
        // production uses no-slip walls, tested separately above.
        let run = |n| {
            let g = grid(n);
            let mut cells = vec![Cell::published_cold(); g.centers.len()];
            let base = cells[0];
            let rho = base.ion_mass() * base.electron_density_m3;
            let eta = 1e-6;
            let wave = PI / g.geometry.length;
            let dt = 0.2 * rho / (eta * wave * wave);
            for (i, c) in cells.iter_mut().enumerate() {
                c.ion_azimuthal_velocity_m_s =
                    g.centers[i][0] * (2.0 + 0.5 * (wave * g.centers[i][1]).cos());
            }
            let r = transport(&g, &mut cells, &vec![eta; g.centers.len()], dt, false).unwrap();
            let mut error: f64 = 0.0;
            for (i, c) in cells.iter().enumerate() {
                let exact = 2.0 + 0.5 * (wave * g.centers[i][1]).cos() / 1.2;
                error = error.max((c.ion_azimuthal_velocity_m_s / g.centers[i][0] - exact).abs());
            }
            assert!(r.energy_residual_j.abs() < 1e-9 * r.ion_heat_j);
            error
        };
        let (a, b, c) = (run(4), run(8), run(16));
        assert!(a / b > 3.8 && b / c > 3.8);
    }
}
