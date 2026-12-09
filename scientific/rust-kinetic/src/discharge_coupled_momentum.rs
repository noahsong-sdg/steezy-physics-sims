//! Frozen-coefficient common endpoint for current, plasma drag, H-D friction,
//! thermal force and spatial neutral angular viscosity. Ion stress remains a separate
//! stage. BE kinetic loss is reported, not returned as physical heat.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_dynamic_grid::{self, AngularOperator, Meridional, Step},
    discharge_exchange::{Input, Species},
    discharge_neutral_diffusion as gas,
    discharge_state::{Cell, EV_J, KB, MASSES},
    discharge_transport::{self, WallKind},
};
use std::f64::consts::PI;

fn operator(grid: &Grid, cells: &[Cell], slip: bool) -> Result<AngularOperator, String> {
    if cells.len() != grid.centers.len() {
        return Err("coupled momentum grid/state mismatch".into());
    }
    let mut q = cells
        .iter()
        .map(gas::coefficients)
        .collect::<Result<Vec<_>, _>>()?;
    let paths = if slip {
        Some(gas::mixture_mean_free_paths(cells)?)
    } else {
        None
    };
    if let Some(paths) = &paths {
        for (i, c) in q.iter_mut().enumerate() {
            for s in 0..2 {
                c.viscosity_pa_s[s] /= 1. + paths[i][s] / grid.geometry.radius;
            }
        }
    }
    let mut op = AngularOperator::default();
    let thermal_force = gas::thermal_force(grid, cells)?;
    for (i, c) in cells.iter().enumerate() {
        let species = std::array::from_fn(|s| Species {
            number_density_m3: c.neutrals[s].number_density_m3,
            mass_kg: MASSES[s],
            velocity_m_s: c.neutrals[s].velocity_m_s,
            thermal_energy_j: c.neutrals[s].temperature_ev * EV_J,
        });
        let t = species
            .iter()
            .map(|s| s.number_density_m3 * s.thermal_energy_j)
            .sum::<f64>()
            / (c.neutral_density() * KB);
        let k = Input::from_bruno(species, t)?.friction_kg_m3_s;
        op.hd
            .push((i, k * grid.volume(i) * grid.centers[i][0].powi(2)));
        op.meridional.push(Meridional {
            reaction: [0.; 2],
            friction: k * grid.volume(i),
            force: [
                thermal_force[i][0] * grid.volume(i),
                thermal_force[i][2] * grid.volume(i),
            ],
        });
    }
    let harmonic = |a: f64, b: f64| 2. * a.min(b) / (1. + a.min(b) / a.max(b));
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(i) = grid.index(r, z) else { continue };
            for axis in 0..2 {
                let other = if axis == 0 {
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
                if let Some(j) = other {
                    let area = if axis == 0 {
                        2. * PI * (r + 1) as f64 * grid.dr * grid.dz
                    } else {
                        2. * PI * grid.centers[i][0] * grid.dr
                    };
                    let width = if axis == 0 { grid.dr } else { grid.dz };
                    for s in 0..2 {
                        let a = q[i].viscosity_pa_s[s] * grid.centers[i][0].powi(2);
                        let b = q[j].viscosity_pa_s[s] * grid.centers[j][0].powi(2);
                        op.edges.push((i, j, s, harmonic(a, b) * area / width));
                    }
                }
            }
        }
    }
    if let Some(paths) = paths {
        for wall in discharge_transport::wall_faces(grid) {
            let radius = match wall.kind {
                WallKind::Sidewall => grid.geometry.radius,
                WallKind::CathodeSide => grid.geometry.cathode_radius,
                _ => grid.centers[wall.cell][0],
            };
            let curvature = match wall.kind {
                WallKind::Sidewall => 1. / radius,
                WallKind::CathodeSide => -1. / radius,
                _ => 0.,
            };
            for s in 0..2 {
                let inverse_slip = 1. / paths[wall.cell][s] + curvature;
                if !inverse_slip.is_finite() || inverse_slip <= 0. {
                    return Err("non-dissipative angular wall slip".into());
                }
                let k = q[wall.cell].viscosity_pa_s[s] * radius * radius;
                let bulk = wall.half_width_m / k;
                let surface = 1. / (k * inverse_slip);
                op.walls.push((
                    wall.cell,
                    s,
                    wall.area_m2 / (bulk + surface),
                    bulk / (bulk + surface),
                ));
            }
        }
    }
    if op
        .edges
        .iter()
        .any(|&(_, _, _, g)| !g.is_finite() || g <= 0.)
        || op.hd.iter().any(|&(_, g)| !g.is_finite() || g <= 0.)
        || op
            .walls
            .iter()
            .any(|&(_, _, g, f)| !g.is_finite() || g <= 0. || !(0. ..=1.).contains(&f))
    {
        return Err("invalid coupled angular conductance".into());
    }
    Ok(op)
}

/// Frozen angular port. Torque is positive from left to right; a wall's right
/// endpoint is stationary. Species indices are H=0, D=1. Conductance is in
/// kg m²/s, torque in N m and dissipation in W.
#[derive(Debug)]
pub struct AngularStressPort {
    pub species: usize,
    pub left: usize,
    pub right: Option<usize>,
    pub conductance: f64,
    pub torque: f64,
    pub dissipation: f64,
    /// Fraction of dissipated rotational work returned to gas internal energy.
    pub gas_heat_fraction: f64,
}
#[derive(Debug)]
pub struct AngularStressBudget {
    pub internal: Vec<AngularStressPort>,
    /// H -> D at the same cell (left == right); species denotes the donor H.
    pub hd: Vec<AngularStressPort>,
    /// Same ordering as wall_faces(grid), with H then D for each wall.
    pub walls: Vec<AngularStressPort>,
}
/// Evaluate the existing momentum operator at a frozen state, without stepping.
/// Internal gas torques are -torque on left and +torque on right. For H-D,
/// these act on H and D respectively. Walls receive torque from the gas.
pub fn angular_stress_budget(
    grid: &Grid,
    cells: &[Cell],
    slip: bool,
) -> Result<AngularStressBudget, String> {
    let op = operator(grid, cells, slip)?;
    let omega = |i: usize, s: usize| cells[i].neutrals[s].velocity_m_s[1] / grid.centers[i][0];
    let port = |species, left, right, conductance: f64, delta: f64| AngularStressPort {
        species,
        left,
        right,
        conductance,
        torque: conductance * delta,
        dissipation: conductance * delta * delta,
        gas_heat_fraction: 1.0,
    };
    Ok(AngularStressBudget {
        internal: op
            .edges
            .iter()
            .map(|&(i, j, s, g)| port(s, i, Some(j), g, omega(i, s) - omega(j, s)))
            .collect(),
        hd: op
            .hd
            .iter()
            .map(|&(i, g)| port(0, i, Some(i), g, omega(i, 0) - omega(i, 1)))
            .collect(),
        walls: op
            .walls
            .iter()
            .map(|&(i, s, g, fraction)| {
                let mut wall = port(s, i, None, g, omega(i, s));
                wall.gas_heat_fraction = fraction;
                wall
            })
            .collect(),
    })
}

/// Returns a transactional source step. The caller must not subsequently apply
/// neutral angular viscosity, H-D friction or thermal force over the same interval.
/// `heat_j` and per-cell heat include all physical drag and viscous dissipation.
pub fn solve(
    grid: &Grid,
    cells: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
    mixture_slip_walls: bool,
) -> Result<Step, String> {
    solve_with_endpoint_coefficients(
        grid,
        cells,
        cells,
        coefficients,
        dt,
        current_a,
        tol,
        mixture_slip_walls,
    )
}

/// Freeze transport coefficients at the declared nonlinear trial endpoint while
/// keeping every inertial right-hand side and population at the interval start.
pub fn solve_with_endpoint_coefficients(
    grid: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
    mixture_slip_walls: bool,
) -> Result<Step, String> {
    solve_endpoint(
        grid,
        old,
        endpoint,
        coefficients,
        dt,
        current_a,
        tol,
        mixture_slip_walls,
        false,
    )
}
pub(crate) fn solve_with_reactions(
    grid: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
    mixture_slip_walls: bool,
) -> Result<Step, String> {
    solve_endpoint(
        grid,
        old,
        endpoint,
        coefficients,
        dt,
        current_a,
        tol,
        mixture_slip_walls,
        true,
    )
}
fn solve_endpoint(
    grid: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
    mixture_slip_walls: bool,
    reactions: bool,
) -> Result<Step, String> {
    if old.len() != endpoint.len()
        || old.iter().zip(endpoint).any(|(a, b)| {
            a.electron_density_m3 != b.electron_density_m3
                || a.ion_h_fraction != b.ion_h_fraction
                || (0..2)
                    .any(|s| a.neutrals[s].number_density_m3 != b.neutrals[s].number_density_m3)
        })
    {
        return Err("coupled endpoint coefficients require unchanged populations".into());
    }
    let mut op = operator(grid, endpoint, mixture_slip_walls)?;
    if reactions {
        for (i, c) in endpoint.iter().enumerate() {
            let rates = crate::discharge_plasma::balanced_turnover_rates(c)?;
            op.meridional[i].reaction =
                std::array::from_fn(|s| MASSES[s] * rates[s] * grid.volume(i));
        }
    }
    discharge_dynamic_grid::solve_with_angular(
        grid,
        old,
        coefficients,
        dt,
        current_a,
        tol,
        Some(&op),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{discharge::Geometry, discharge_material::Input as Material};
    fn fixture(mask: bool) -> (Grid, Vec<Cell>, Vec<Coefficients>) {
        let grid = Grid::new(
            Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: if mask { 0.045 } else { 0. },
                cathode_length: if mask { 0.2125 } else { 0. },
            },
            8,
            8,
        )
        .unwrap();
        let mut cells = vec![Cell::published_cold(); grid.centers.len()];
        for (i, c) in cells.iter_mut().enumerate() {
            c.electron_density_m3 = 1e19;
            c.neutrals[0].velocity_m_s[1] = 200. * grid.centers[i][0];
            c.neutrals[1].velocity_m_s[1] = -100. * grid.centers[i][0];
        }
        let coeff = cells
            .iter()
            .map(|c| {
                let material = Material {
                    electron_density_m3: c.electron_density_m3,
                    ion_mass_kg: c.ion_mass(),
                    magnetic_field_t: 0.5,
                    nu_en_s: 2e7,
                    nu_in_s: 3e6,
                    nu_ei_s: 5e6,
                };
                Coefficients {
                    material,
                    conductivity: material.evaluate([0.; 3]).unwrap().conductivity,
                    electron_neutral_rate_m3_s: 2e7 / c.neutral_density(),
                    electron_rate_kernel_coverage: 1.,
                    electron_rate_support_ev: [0., 100.],
                    charge_exchange_frequency_s: [0.; 2],
                    ion_neutral_momentum_frequency_s: [1e6, 2e6],
                    debye_length_m: 1e-5,
                    coulomb_logarithm: 10.,
                    ambipolar_diffusion_m2_s: [0.; 2],
                    electron_thermal_conductivity_w_m_k: [0.; 2],
                }
            })
            .collect();
        (grid, cells, coeff)
    }
    #[test]
    fn angular_budget_matches_independent_cylindrical_face_conductance() {
        let (g, cells, _) = fixture(false);
        let b = angular_stress_budget(&g, &cells, false).unwrap();
        let mut axes = [0; 2];
        for p in &b.internal {
            let i = p.left;
            let j = p.right.unwrap();
            let ri = g.centers[i][0];
            let rj = g.centers[j][0];
            let radial = ri != rj;
            axes[usize::from(!radial)] += 1;
            let area = if radial { PI * (ri + rj) * g.dz } else { 2. * PI * ri * g.dr };
            let distance = if radial { (rj - ri).abs() } else {
                (g.centers[j][1] - g.centers[i][1]).abs()
            };
            let a = gas::coefficients(&cells[i]).unwrap().viscosity_pa_s[p.species] * ri * ri;
            let c = gas::coefficients(&cells[j]).unwrap().viscosity_pa_s[p.species] * rj * rj;
            let expected = area / (distance / (2. * a) + distance / (2. * c));
            assert!((p.conductance / expected - 1.).abs() < 1e-12);
        }
        assert!(axes.iter().all(|n| *n > 0));
    }
    #[test]
    fn angular_budget_retains_wall_heat_partition() {
        let (g, cells, _) = fixture(true);
        let op = operator(&g, &cells, true).unwrap();
        let budget = angular_stress_budget(&g, &cells, true).unwrap();
        assert!(!budget.walls.is_empty());
        assert_eq!(budget.walls.len(), op.walls.len());
        for (wall, &(_, _, _, fraction)) in budget.walls.iter().zip(&op.walls) {
            assert_eq!(wall.gas_heat_fraction, fraction);
            let gas_heat = fraction * wall.dissipation;
            let wall_out = (1. - fraction) * wall.dissipation;
            assert!((gas_heat + wall_out - wall.dissipation).abs() < 1e-14 * wall.dissipation.max(1e-30));
        }
    }
    #[test]
    fn angular_budget_rigid_rotation_and_domain() {
        let (g, mut cells, _) = fixture(false);
        for (i, c) in cells.iter_mut().enumerate() {
            for n in &mut c.neutrals {
                n.velocity_m_s[1] = 8. * g.centers[i][0];
            }
        }
        let b = angular_stress_budget(&g, &cells, false).unwrap();
        assert!(
            b.internal
                .iter()
                .chain(&b.hd)
                .all(|p| p.torque == 0. && p.dissipation == 0.)
        );
        assert!(b.walls.is_empty());
        assert!(angular_stress_budget(&g, &[], false).is_err());
        assert!(angular_stress_budget(&g, &cells[..cells.len() - 1], false).is_err());
        cells[0].neutrals[0].temperature_ev = -1.;
        assert!(angular_stress_budget(&g, &cells, false).is_err());
    }
    #[test]
    fn angular_budget_independent_work_and_pair_conservation() {
        let (g, mut cells, _) = fixture(false);
        for (i, c) in cells.iter_mut().enumerate() {
            for s in 0..2 {
                c.neutrals[s].velocity_m_s[1] =
                    g.centers[i][0] * (100. + 17. * i as f64 + 31. * s as f64);
            }
        }
        for slip in [false, true] {
            let b = angular_stress_budget(&g, &cells, slip).unwrap();
            let mut torque = vec![[0.; 2]; cells.len()];
            for p in &b.internal {
                torque[p.left][p.species] -= p.torque;
                torque[p.right.unwrap()][p.species] += p.torque;
            }
            let work = |t: &[[f64; 2]]| {
                t.iter()
                    .enumerate()
                    .map(|(i, t)| {
                        (0..2)
                            .map(|s| t[s] * cells[i].neutrals[s].velocity_m_s[1] / g.centers[i][0])
                            .sum::<f64>()
                    })
                    .sum::<f64>()
            };
            let d = b.internal.iter().map(|p| p.dissipation).sum::<f64>();
            assert!(d > 0.);
            assert!((work(&torque) + d).abs() < 1e-12 * d);
            let scale = b.internal.iter().map(|p| p.torque.abs()).sum::<f64>();
            assert!(torque.iter().flatten().sum::<f64>().abs() < 1e-12 * scale);
            let mut pair = vec![[0.; 2]; cells.len()];
            for p in &b.hd {
                pair[p.left] = [-p.torque, p.torque];
            }
            assert!(pair.iter().all(|t| t[0] + t[1] == 0.));
            let hd = b.hd.iter().map(|p| p.dissipation).sum::<f64>();
            assert!(hd > 0. && (work(&pair) + hd).abs() < 1e-12 * hd);
            let mut wall = vec![[0.; 2]; cells.len()];
            for p in &b.walls {
                wall[p.left][p.species] -= p.torque;
            }
            let loss = b.walls.iter().map(|p| p.dissipation).sum::<f64>();
            assert!((work(&wall) + loss).abs() < 1e-12 * loss.max(1e-30));
            assert_eq!(b.walls.is_empty(), !slip);
        }
    }
    #[test]
    fn balanced_reaction_forced_axial_equilibrium_has_equal_heat_and_no_be_loss() {
        let (g, mut old, q) = fixture(false);
        let dt = 1e-4;
        let mut op = AngularOperator::default();
        let mut expected = 0.;
        for (i, c) in old.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s = 0.;
            c.neutrals[0].velocity_m_s = [0., 0., 10.];
            c.neutrals[1].velocity_m_s = [0., 0., -10.];
            let drag = 1e4 * MASSES[0] * c.neutrals[0].number_density_m3 * g.volume(i) / dt;
            op.meridional.push(Meridional {
                friction: 0.,
                reaction: [drag; 2],
                force: [0., drag * 10.],
            });
            expected += 2. * dt * drag * 100.;
        }
        let step =
            discharge_dynamic_grid::solve_with_angular(&g, &old, &q, dt, 0., 1e-10, Some(&op))
                .unwrap();
        let mut actual = old.clone();
        step.apply(&mut actual).unwrap();
        for c in &actual {
            assert!((c.neutrals[0].velocity_m_s[2] - 10.).abs() < 1e-10);
            assert!((c.neutrals[1].velocity_m_s[2] + 10.).abs() < 1e-10);
        }
        let r = &step.report;
        assert!((r.balanced_reaction_heat_j.iter().sum::<f64>() / expected - 1.).abs() < 1e-12);
        assert!((r.heat_j[1] / expected - 0.5).abs() < 1e-12);
        assert!((r.heat_j[2] / expected - 0.25).abs() < 1e-12);
        assert!((r.heat_j[3] / expected - 0.25).abs() < 1e-12);
        assert!(r.numerical_damping_j < 1e-20 * expected);
        assert!(r.energy_residual_j.abs() < 1e-12 * expected);
    }
    #[test]
    fn balanced_constraint_impulse_uses_same_gas_side_sign_as_net_reactions() {
        let (g,mut old,q)=fixture(false);let dt=1e-6;let mut op=AngularOperator::default();
        for (i,c) in old.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s=0.;
            c.neutrals[0].velocity_m_s=[0.,0.,10.];c.neutrals[1].velocity_m_s=[0.,0.,20.];
            let drag=MASSES[0]*c.neutrals[0].number_density_m3*g.volume(i)/dt;
            op.meridional.push(Meridional{friction:0.,force:[0.;2],reaction:[drag,2.*drag]});
        }
        let step=discharge_dynamic_grid::solve_with_angular(&g,&old,&q,dt,0.,1e-10,Some(&op)).unwrap();
        let mut next=old.clone();step.apply(&mut next).unwrap();
        let expected:f64=old.iter().zip(&next).enumerate().map(|(i,(a,b))|(0..2).map(|s|
            MASSES[s]*a.neutrals[s].number_density_m3*g.volume(i)*(b.neutrals[s].velocity_m_s[2]-a.neutrals[s].velocity_m_s[2])).sum::<f64>()).sum();
        assert!(expected<0.);
        assert!((step.report.balanced_reaction_constraint_impulse_kg_m_s[1]/expected-1.).abs()<1e-12);
    }
    #[test]
    fn zero_current_thermal_force_keeps_cancelling_angular_balance() {
        let (g, mut cells, _) = fixture(true);
        for (i, c) in cells.iter_mut().enumerate() {
            c.ion_azimuthal_velocity_m_s = 0.;
            for s in 0..2 {
                c.neutrals[s].velocity_m_s = [0.; 3];
                c.neutrals[s].temperature_ev *= 1.
                    + 0.1 * g.centers[i][0] / g.geometry.radius * g.centers[i][1]
                        / g.geometry.length;
            }
        }
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        let q = cells
            .iter()
            .map(|c| {
                crate::discharge_coefficients::evaluate(c.coefficients_state(0.5), &table).unwrap()
            })
            .collect::<Vec<_>>();
        let report = solve(&g, &cells, &q, 1e-12, 0., 1e-10, false)
            .unwrap()
            .report;
        assert!(report.neutral_thermal_force_work_j != 0.);
        assert!(
            report.angular_momentum_residual_kg_m2_s.abs()
                <= report.angular_momentum_roundoff_bound_kg_m2_s
                    + report.angular_momentum_solve_error_bound_kg_m2_s
                    + 1e-7
                        * (report.angular_momentum_change_kg_m2_s.abs()
                            + 1e-12 * report.torque_nm.abs())
        );
    }
    #[test]
    fn manufactured_stiff_radial_force_drag_balance_preserves_endpoint_and_work() {
        let (g, mut old, q) = fixture(true);
        for c in &mut old {
            c.neutrals[0].velocity_m_s[0] = 45.;
            c.neutrals[1].velocity_m_s[0] = -23.;
        }
        let dt = 1e-4;
        let reference = discharge_dynamic_grid::solve(&g, &old, &q, dt, 30., 1e-10).unwrap();
        let mut target = old.clone();
        reference.apply(&mut target).unwrap();
        let mut op = AngularOperator::default();
        for (i, c) in old.iter().enumerate() {
            let mass = (MASSES[0] * c.neutrals[0].number_density_m3
                + MASSES[1] * c.neutrals[1].number_density_m3)
                * g.volume(i);
            let friction = 1e4 * mass / dt;
            let slip =
                target[i].neutrals[0].velocity_m_s[0] - target[i].neutrals[1].velocity_m_s[0];
            op.meridional.push(Meridional {
                reaction: [0.; 2],
                friction,
                force: [friction * slip, 0.],
            });
        }
        let coupled =
            discharge_dynamic_grid::solve_with_angular(&g, &old, &q, dt, 30., 1e-10, Some(&op))
                .unwrap();
        let mut actual = old.clone();
        coupled.apply(&mut actual).unwrap();
        for (a, b) in actual.iter().zip(&target) {
            for species in 0..2 {
                for axis in 0..2 {
                    let (a, b) = (
                        a.neutrals[species].velocity_m_s[axis],
                        b.neutrals[species].velocity_m_s[axis],
                    );
                    assert!((a - b).abs() < 1e-5 * b.abs().max(1.), "{a} != {b}");
                }
            }
        }
        let r = &coupled.report;
        let physical = r.hd_meridional_heat_j.iter().sum::<f64>();
        assert!(physical > 0.);
        assert!((r.neutral_thermal_force_work_j / physical - 1.).abs() < 1e-5);
        assert!(r.energy_residual_j.abs() < 1e-7 * (r.boundary_energy_j.abs() + physical));
        assert!(r.max_cell_current_residual_a < 1e-7);
    }
    #[test]
    fn axial_pair_endpoint_matches_analytic_forced_backward_euler() {
        let (g, mut old, q) = fixture(true);
        for (i, c) in old.iter_mut().enumerate() {
            for s in 0..2 {
                c.neutrals[s].temperature_ev *= 1. + g.centers[i][1] / g.geometry.length;
            }
            c.neutrals[0].velocity_m_s[2] = 100.;
            c.neutrals[1].velocity_m_s[2] = -200.;
        }
        let op = operator(&g, &old, false).unwrap();
        let dt = 1e-5;
        let solved = solve(&g, &old, &q, dt, 30., 1e-10, false).unwrap();
        let mut after = old.clone();
        solved.apply(&mut after).unwrap();
        let mut work = 0.;
        for (i, (a, b)) in old.iter().zip(&after).enumerate() {
            let mass = a
                .neutrals
                .map(|s| s.number_density_m3)
                .iter()
                .zip(MASSES)
                .map(|(n, m)| n * m * g.volume(i))
                .collect::<Vec<_>>();
            let coefficient = 1. / mass[0] + 1. / mass[1];
            let expected = (300. + dt * op.meridional[i].force[1] * coefficient)
                / (1. + dt * op.meridional[i].friction * coefficient);
            let slip = b.neutrals[0].velocity_m_s[2] - b.neutrals[1].velocity_m_s[2];
            assert!((slip - expected).abs() < 1e-10 * expected.abs().max(1.));
            let old_p = mass[0] * 100. - mass[1] * 200.;
            let new_p =
                mass[0] * b.neutrals[0].velocity_m_s[2] + mass[1] * b.neutrals[1].velocity_m_s[2];
            assert!((new_p - old_p).abs() < 1e-12 * (mass[0] * 100. + mass[1] * 200.));
            work += dt
                * (op.meridional[i].force[0]
                    * (b.neutrals[0].velocity_m_s[0] - b.neutrals[1].velocity_m_s[0])
                    + op.meridional[i].force[1] * slip);
        }
        assert!(work != 0.);
        assert!((solved.report.neutral_thermal_force_work_j - work).abs() < 1e-12 * work.abs());
    }
    #[test]
    fn manufactured_spatial_torque_balance_uses_one_endpoint() {
        let (g, mut initial, q) = fixture(true);
        for (i, c) in initial.iter_mut().enumerate() {
            for s in 0..2 {
                c.neutrals[s].temperature_ev *= 1. + 0.5 * g.centers[i][0] / g.geometry.radius;
            }
        }
        let dt = 1e-3;
        let reference = discharge_dynamic_grid::solve(&g, &initial, &q, dt, 30., 1e-10).unwrap();
        let mut target = initial.clone();
        reference.apply(&mut target).unwrap();
        let angular = operator(&g, &initial, true).unwrap();
        let mut torque = vec![[0.; 2]; initial.len()];
        let omega = |i: usize, s: usize| target[i].neutrals[s].velocity_m_s[1] / g.centers[i][0];
        for &(i, j, s, k) in &angular.edges {
            let force = k * (omega(i, s) - omega(j, s));
            torque[i][s] += force;
            torque[j][s] -= force;
        }
        for &(i, k) in &angular.hd {
            let force = k * (omega(i, 0) - omega(i, 1));
            torque[i][0] += force;
            torque[i][1] -= force;
        }
        for &(i, s, k, _) in &angular.walls {
            torque[i][s] += k * omega(i, s);
        }
        // Manufacture the inertial RHS from the known source endpoint and the
        // independently summed spatial/HD/wall torques. A sequential split does
        // not reproduce this target when the interval exceeds relaxation times.
        for (i, c) in initial.iter_mut().enumerate() {
            for species in 0..2 {
                c.neutrals[species].velocity_m_s[1] += dt * torque[i][species]
                    / (MASSES[species]
                        * c.neutrals[species].number_density_m3
                        * g.volume(i)
                        * g.centers[i][0]);
            }
        }
        let coupled = solve(&g, &initial, &q, dt, 30., 1e-10, true).unwrap();
        let mut actual = initial.clone();
        coupled.apply(&mut actual).unwrap();
        for (a, b) in actual.iter().zip(&target) {
            for species in 0..2 {
                let (a, b) = (
                    a.neutrals[species].velocity_m_s[1],
                    b.neutrals[species].velocity_m_s[1],
                );
                assert!((a - b).abs() < 1e-6 * b.abs().max(1.), "{a} != {b}");
            }
        }
    }
    #[test]
    fn endpoint_coefficients_do_not_replace_initial_state_or_populations() {
        let (g, c, q) = fixture(true);
        let mut endpoint = c.clone();
        endpoint[0].neutrals[0].number_density_m3 *= 1.01;
        assert!(
            solve_with_endpoint_coefficients(&g, &c, &endpoint, &q, 1e-6, 30., 1e-10, false)
                .is_err()
        );
        endpoint = c.clone();
        for cell in &mut endpoint {
            for s in 0..2 {
                cell.neutrals[s].temperature_ev *= 2.;
            }
        }
        let step = solve_with_endpoint_coefficients(&g, &c, &endpoint, &q, 1e-6, 30., 1e-10, false)
            .unwrap();
        assert!(step.apply(&mut endpoint).is_err());
        let mut accepted = c.clone();
        step.apply(&mut accepted).unwrap();
        assert_eq!(
            accepted[0].neutrals[0].number_density_m3,
            c[0].neutrals[0].number_density_m3
        );
    }
    #[test]
    fn empty_angular_operator_matches_existing_shared_endpoint() {
        let (g, c, q) = fixture(true);
        let old = discharge_dynamic_grid::solve(&g, &c, &q, 1e-6, 30., 1e-10).unwrap();
        let new = discharge_dynamic_grid::solve_with_angular(
            &g,
            &c,
            &q,
            1e-6,
            30.,
            1e-10,
            Some(&AngularOperator::default()),
        )
        .unwrap();
        let (mut a, mut b) = (c.clone(), c.clone());
        old.apply(&mut a).unwrap();
        new.apply(&mut b).unwrap();
        for (a, b) in a.iter().zip(&b) {
            for s in 0..2 {
                assert!(
                    (a.neutrals[s].velocity_m_s[1] - b.neutrals[s].velocity_m_s[1]).abs() < 1e-6
                );
            }
        }
        assert!(
            (old.report.boundary_energy_j - new.report.boundary_energy_j).abs()
                < 1e-7 * old.report.boundary_energy_j.abs()
        );
    }
    #[test]
    fn common_endpoint_closes_current_energy_torque_and_stays_transactional() {
        let (g, c, q) = fixture(true);
        for slip in [false, true] {
            let step = solve(&g, &c, &q, 1e-5, 30., 1e-10, slip).unwrap();
            let r = &step.report;
            assert!(r.hd_angular_heat_j.iter().sum::<f64>() > 0.);
            assert!(r.angular_viscous_heat_j.iter().sum::<f64>() > 0.);
            assert!(
                r.energy_residual_j.abs()
                    < 1e-7 * r.boundary_energy_j.abs().max(r.kinetic_change_j.abs())
            );
            assert!(
                r.angular_momentum_residual_kg_m2_s.abs()
                    < 1e-7
                        * (1e-5 * r.torque_nm)
                            .abs()
                            .max(r.angular_momentum_change_kg_m2_s.abs())
            );
            assert!(r.max_cell_current_residual_a < 1e-7);
            assert!((r.anode_current_a + r.cathode_current_a).abs() < 1e-7);
            let mut changed = c.clone();
            changed[0].electron_temperature_ev *= 1.01;
            let before = changed.clone();
            assert!(step.apply(&mut changed).is_err());
            assert_eq!(changed, before);
            let mut after = c.clone();
            step.apply(&mut after).unwrap();
            let stored = crate::discharge_transient::inventory(&g, &after).1
                - crate::discharge_transient::inventory(&g, &c).1;
            assert!(
                (stored + r.numerical_damping_j + r.angular_wall_loss_j - r.boundary_energy_j)
                    .abs()
                    < 1e-7 * r.boundary_energy_j.abs()
            );
        }
    }
}
