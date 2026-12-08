//! Conservative backward-Euler scalar transport on the masked cylindrical grid.
use crate::discharge::Grid;
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WallKind {
    Sidewall,
    Endwall,
    CathodeSide,
    CathodeTip,
}
#[derive(Clone, Copy, Debug)]
pub struct WallFace {
    pub cell: usize,
    pub area_m2: f64,
    pub half_width_m: f64,
    pub kind: WallKind,
}
/// A wall reservoir coupled through the cell half-width and surface resistance.
/// Zero conductivity or transfer is insulating. Positive infinite transfer
/// represents an exact Dirichlet wall; all other fields must be finite.
#[derive(Clone, Copy, Debug)]
pub struct Boundary {
    pub cell: usize,
    pub area_m2: f64,
    pub half_width_m: f64,
    pub conductivity: f64,
    pub transfer: f64,
    pub reservoir: f64,
}
impl Boundary {
    /// Prescribe the face value with zero surface resistance, retaining the
    /// physical cell half-width resistance. No large finite penalty is used.
    pub fn dirichlet(
        cell: usize,
        area_m2: f64,
        half_width_m: f64,
        conductivity: f64,
        reservoir: f64,
    ) -> Self {
        Self {
            cell,
            area_m2,
            half_width_m,
            conductivity,
            transfer: f64::INFINITY,
            reservoir,
        }
    }
}
#[derive(Debug)]
pub struct DiffusionSolution {
    /// Number-mode tolerance and measured per-cell inventory residual.
    pub inventory_relative_tolerance: Option<f64>,
    pub max_inventory_relative_residual: Option<f64>,
    /// Integrated signed inventory from cell a to cell b on each internal face.
    pub internal_outflow: Vec<(usize, usize, f64)>,
    pub values: Vec<f64>,
    /// Integrated scalar inventory leaving each supplied boundary over dt.
    pub boundary_outflow: Vec<f64>,
    pub cell_boundary_outflow: Vec<f64>,
    pub total_boundary_outflow: f64,
    pub iterations: usize,
    /// True residual of the chosen correction system, relative to its RHS.
    pub relative_residual: f64,
}

/// Physical wall faces; the axis and z=length reflection midplane have zero flux.
pub fn wall_faces(grid: &Grid) -> Vec<WallFace> {
    let mut faces = Vec::new();
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(cell) = grid.index(r, z) else {
                continue;
            };
            let inner = r as f64 * grid.dr;
            let outer = inner + grid.dr;
            let annulus = PI * (outer * outer - inner * inner);
            let mut add = |area_m2, half_width_m, kind| {
                faces.push(WallFace {
                    cell,
                    area_m2,
                    half_width_m,
                    kind,
                })
            };
            if r + 1 == grid.nr {
                add(2. * PI * outer * grid.dz, grid.dr / 2., WallKind::Sidewall);
            }
            if r > 0 && grid.index(r - 1, z).is_none() {
                add(
                    2. * PI * inner * grid.dz,
                    grid.dr / 2.,
                    WallKind::CathodeSide,
                );
            }
            if z == 0 {
                add(annulus, grid.dz / 2., WallKind::Endwall);
            }
            if z > 0 && grid.index(r, z - 1).is_none() {
                add(annulus, grid.dz / 2., WallKind::CathodeTip);
            }
        }
    }
    faces
}
fn harmonic(a: f64, b: f64) -> f64 {
    if a == 0. || b == 0. {
        0.
    } else {
        2. * a.min(b) / (1. + a.min(b) / a.max(b))
    }
}
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(a, b)| a * b).sum()
}
fn norm(a: &[f64]) -> f64 {
    let scale = a.iter().fold(0_f64, |m, x| m.max(x.abs()));
    if scale == 0. {
        0.
    } else {
        scale * a.iter().map(|x| (x / scale).powi(2)).sum::<f64>().sqrt()
    }
}
/// Solve capacity * d(value)/dt = div(k grad(value)) with Robin wall exchange.
/// Internal conductivities are cell-centered in the radial/axial directions.
/// The mass-scaled system is (capacity*volume + dt*L)x = mass*initial + dt*g*Twall.
#[allow(clippy::too_many_arguments)]
pub fn solve(
    grid: &Grid,
    initial: &[f64],
    capacity: &[f64],
    radial: &[f64],
    axial: &[f64],
    dt: f64,
    boundaries: &[Boundary],
    tol: f64,
) -> Result<DiffusionSolution, String> {
    solve_impl(grid, initial, capacity, radial, axial, dt, boundaries, tol, None)
}
/// Number transport must conserve each cell inventory, including dilute cells
/// whose error can be hidden by the global L2 residual of a dense plasma.
#[allow(clippy::too_many_arguments)]
pub fn solve_number(grid:&Grid,initial:&[f64],radial:&[f64],axial:&[f64],dt:f64,
    boundaries:&[Boundary],tol:f64,inventory_tol:f64)->Result<DiffusionSolution,String> {
    if initial.iter().any(|x|!x.is_finite() || *x<=0.0)
        || !inventory_tol.is_finite() || inventory_tol<=0.0 || inventory_tol>=1.0 {
        return Err("invalid number inventory or local tolerance".into());
    }
    solve_impl(grid,initial,&vec![1.0;initial.len()],radial,axial,dt,boundaries,tol,Some(inventory_tol))
}
#[allow(clippy::too_many_arguments)]
fn solve_impl(
    grid: &Grid,
    initial: &[f64],
    capacity: &[f64],
    radial: &[f64],
    axial: &[f64],
    dt: f64,
    boundaries: &[Boundary],
    tol: f64,
    inventory_tol: Option<f64>,
) -> Result<DiffusionSolution, String> {
    let n = grid.centers.len();
    if [initial.len(), capacity.len(), radial.len(), axial.len()]
        .iter()
        .any(|m| *m != n)
        || initial.iter().any(|x| !x.is_finite())
        || capacity.iter().any(|x| !x.is_finite() || *x <= 0.)
        || radial
            .iter()
            .chain(axial)
            .any(|x| !x.is_finite() || *x < 0.)
        || !dt.is_finite()
        || dt < 0.
        || !tol.is_finite()
        || tol <= 0.
        || tol >= 1.
    {
        return Err("invalid diffusion fields, timestep or tolerance".into());
    }
    for b in boundaries {
        if b.cell >= n
            || !b.reservoir.is_finite()
            || [b.area_m2, b.half_width_m]
                .iter()
                .any(|x| !x.is_finite() || *x <= 0.)
            || !b.conductivity.is_finite()
            || b.conductivity < 0.
            || b.transfer.is_nan()
            || b.transfer < 0.
        {
            return Err("invalid diffusion boundary".into());
        }
    }
    if dt == 0. {
        return Ok(DiffusionSolution {
            inventory_relative_tolerance: inventory_tol,
            max_inventory_relative_residual: inventory_tol.map(|_|0.0),
            values: initial.to_vec(),
            internal_outflow: Vec::new(),
            boundary_outflow: vec![0.; boundaries.len()],
            cell_boundary_outflow: vec![0.; n],
            total_boundary_outflow: 0.,
            iterations: 0,
            relative_residual: 0.,
        });
    }
    let mass: Vec<_> = capacity
        .iter()
        .enumerate()
        .map(|(i, c)| c * grid.volume(i))
        .collect();
    if inventory_tol.is_some() && mass.iter().zip(initial).any(|(m,v)|!(m*v).is_finite() || m*v<=0.0) {
        return Err("unrepresentable initial particle inventory".into());
    }
    let mut diagonal = mass.clone();
    let mut rhs = vec![0.; n];
    let mut edges = Vec::new();
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(a) = grid.index(r, z) else { continue };
            let inner = r as f64 * grid.dr;
            let outer = inner + grid.dr;
            if r + 1 < grid.nr {
                if let Some(b) = grid.index(r + 1, z) {
                    edges.push((
                        a,
                        b,
                        dt * harmonic(radial[a], radial[b]) * 2. * PI * outer * grid.dz / grid.dr,
                    ));
                }
            }
            if z + 1 < grid.nz {
                if let Some(b) = grid.index(r, z + 1) {
                    edges.push((
                        a,
                        b,
                        dt * harmonic(axial[a], axial[b]) * PI * (outer * outer - inner * inner)
                            / grid.dz,
                    ));
                }
            }
        }
    }
    for &(a, b, g) in &edges {
        diagonal[a] += g;
        diagonal[b] += g;
        let q = g * (initial[a] - initial[b]);
        rhs[a] -= q;
        rhs[b] += q;
    }
    let boundary_g: Vec<_> = boundaries
        .iter()
        .map(|b| {
            if b.conductivity == 0. || b.transfer == 0. {
                0.
            } else {
                dt * b.area_m2 / (b.half_width_m / b.conductivity + 1. / b.transfer)
            }
        })
        .collect();
    for (b, g) in boundaries.iter().zip(&boundary_g) {
        diagonal[b.cell] += g;
        rhs[b.cell] += g * (b.reservoir - initial[b.cell]);
    }
    if mass.iter().any(|x| !x.is_finite() || *x <= 0.)
        || mass.iter().zip(initial).any(|(m, v)| !(m * v).is_finite())
        || diagonal.iter().any(|x| !x.is_finite())
        || boundary_g.iter().any(|x| !x.is_finite())
    {
        return Err("nonfinite diffusion operator".into());
    }
    // Old-field coordinates retain small increments. Mean coordinates remove
    // stiff internal flux forcing, protecting the closed-system conserved mode.
    // This is a single deterministic coordinate choice before CG, not a retry.
    let total_mass: f64 = mass.iter().sum();
    let mean = mass.iter().zip(initial).map(|(m, v)| m * v).sum::<f64>() / total_mass;
    let mut centered: Vec<_> = mass
        .iter()
        .zip(initial)
        .map(|(m, v)| m * (v - mean))
        .collect();
    for (b, g) in boundaries.iter().zip(&boundary_g) {
        centered[b.cell] += g * (b.reservoir - mean);
    }
    let old_norm = norm(&rhs);
    let mean_norm = norm(&centered);
    let use_mean = total_mass.is_finite()
        && total_mass > 0.
        && mean.is_finite()
        && mean_norm.is_finite()
        && centered.iter().all(|v| v.is_finite())
        && (rhs.iter().any(|v| !v.is_finite()) || !old_norm.is_finite() || mean_norm < old_norm);
    let reference = if use_mean {
        rhs = centered;
        vec![mean; n]
    } else {
        initial.to_vec()
    };
    if rhs.iter().any(|v| !v.is_finite()) || !norm(&rhs).is_finite() {
        return Err("nonfinite diffusion forcing".into());
    }
    let multiply = |x: &[f64]| {
        let mut y: Vec<_> = mass.iter().zip(x).map(|(m, v)| m * v).collect();
        for &(a, b, g) in &edges {
            let q = g * (x[a] - x[b]);
            y[a] += q;
            y[b] -= q;
        }
        for (b, g) in boundaries.iter().zip(&boundary_g) {
            y[b.cell] += g * x[b.cell];
        }
        y
    };
    let inventory_residual=|x:&[f64]| {
        let mut net=vec![0.0;n];
        for (b,g) in boundaries.iter().zip(&boundary_g) {net[b.cell]+=g*(x[b.cell]-b.reservoir);}
        for &(a,b,g) in &edges {let q=g*(x[a]-x[b]);net[a]+=q;net[b]-=q;}
        (0..n).map(|i|(mass[i]*x[i]-mass[i]*initial[i]+net[i]).abs()/(mass[i]*initial[i])).fold(0.0_f64,f64::max)
    };
    // Solve the correction from zero around the selected reference.
    let mut x = vec![0.; n];
    let mut residual = rhs.clone();
    let scale = norm(&rhs);
    let target = tol * scale;
    let mut z: Vec<_> = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
    let mut direction = z.clone();
    let mut rz = dot(&residual, &z);
    let mut iterations = 0;
    let limit = 100usize.max(n.saturating_mul(20));
    loop {
        if norm(&residual) <= target {
            residual = rhs.iter().zip(multiply(&x)).map(|(b, a)| b - a).collect();
            let local_ok = inventory_tol.is_none_or(|tol| {
                let endpoint: Vec<_> = reference.iter().zip(&x).map(|(v, d)| v + d).collect();
                inventory_residual(&endpoint) <= tol
            });
            if norm(&residual) <= target && local_ok {
                break;
            }
            z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
            direction.clone_from(&z);
            rz = dot(&residual, &z);
        }
        if iterations >= limit {
            return Err("diffusion solver did not converge".into());
        }
        let ad = multiply(&direction);
        let curvature = dot(&direction, &ad);
        if !curvature.is_finite() || curvature <= 0. || !rz.is_finite() || rz <= 0. {
            return Err("invalid positive diffusion operator or residual".into());
        }
        let step = rz / curvature;
        for i in 0..n {
            x[i] += step * direction[i];
            residual[i] -= step * ad[i];
        }
        z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
        let next = dot(&residual, &z);
        let beta = next / rz;
        for i in 0..n {
            direction[i] = z[i] + beta * direction[i];
        }
        rz = next;
        iterations += 1;
    }
    let relative_residual = if scale == 0. {
        0.
    } else {
        norm(&residual) / scale
    };
    if !relative_residual.is_finite() || relative_residual > tol || x.iter().any(|v| !v.is_finite())
    {
        return Err("true diffusion residual exceeds tolerance".into());
    }
    let x: Vec<_> = reference.iter().zip(&x).map(|(v, d)| v + d).collect();
    if x.iter().any(|v| !v.is_finite()) {
        return Err("nonfinite diffusion endpoint".into());
    }
    let boundary_outflow: Vec<_> = boundaries
        .iter()
        .zip(&boundary_g)
        .map(|(b, g)| g * (x[b.cell] - b.reservoir))
        .collect();
    let mut cell_boundary_outflow = vec![0.; n];
    for (b, q) in boundaries.iter().zip(&boundary_outflow) {
        cell_boundary_outflow[b.cell] += q;
    }
    let total_boundary_outflow = boundary_outflow.iter().sum();
    let internal_outflow=edges.iter().map(|&(a,b,g)|(a,b,g*(x[a]-x[b]))).collect();
    Ok(DiffusionSolution {
        inventory_relative_tolerance: inventory_tol,
        max_inventory_relative_residual: inventory_tol.map(|_|inventory_residual(&x)),
        internal_outflow,
        values: x,
        boundary_outflow,
        cell_boundary_outflow,
        total_boundary_outflow,
        iterations,
        relative_residual,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge::Geometry;
    fn grid(n: usize) -> Grid {
        Grid::new(
            Geometry {
                radius: 1.,
                length: 1.,
                cathode_radius: 0.,
                cathode_length: 0.,
            },
            2,
            n,
        )
        .unwrap()
    }
    fn inventory(g: &Grid, values: &[f64], capacity: &[f64]) -> f64 {
        values
            .iter()
            .zip(capacity)
            .enumerate()
            .map(|(i, (v, c))| v * c * g.volume(i))
            .sum()
    }
    #[test]
    fn stiff_closed_signed_field_conserves_mean() {
        let g = grid(2);
        let initial = vec![-8., 1., 2., 3.];
        let c = vec![1., 2., 3., 4.];
        let k = vec![1e12; 4];
        let before = inventory(&g, &initial, &c);
        let mean = before / inventory(&g, &vec![1.; 4], &c);
        let solved = solve(&g, &initial, &c, &k, &k, 1., &[], 1e-12).unwrap();
        eprintln!(
            "stiff signed endpoint={:?}, mean={mean}, inventory error={}",
            solved.values,
            inventory(&g, &solved.values, &c) - before
        );
        for value in &solved.values {
            assert!((value - mean).abs() < 1e-10);
        }
        assert!((inventory(&g, &solved.values, &c) - before).abs() < 1e-10);
    }


    #[test]
    fn small_step_closed_diffusion_and_wall_decay() {
        let g = grid(2);
        let n = g.centers.len();
        let one = vec![1.; n];
        let zero = vec![0.; n];
        let initial: Vec<_> = g.centers.iter().map(|p| if p[1] < 0.5 { 3. } else { 1. }).collect();
        for dt in [1e-10, 0.1, 100.] {
            let s = solve(&g, &initial, &one, &zero, &one, dt, &[], 1e-6).unwrap();
            let increment = 2. * (dt / g.dz.powi(2)) / (1. + 2. * dt / g.dz.powi(2));
            eprintln!("dt={dt:e}, iterations={}, delta={:e}, analytic={increment:e}", s.iterations, initial[0]-s.values[0]);
            for (v, old) in s.values.iter().zip(&initial) {
                let expected = if *old == 3. { -increment } else { increment };
                assert!(((v-old)-expected).abs() < 4.*f64::EPSILON*old.abs() + 1e-8*increment);
            }
            assert!((inventory(&g, &s.values, &one)-inventory(&g, &initial, &one)).abs()<1e-12);
            let b = Boundary::dirichlet(0, 1., 1., 1., 0.);
            let wall = solve(&g, &one, &one, &zero, &zero, dt, &[b], 1e-6).unwrap();
            let loss = dt / (g.volume(0)+dt);
            assert!(((1.-wall.values[0])-loss).abs()<4.*f64::EPSILON+1e-8*loss);
            assert!((g.volume(0)*(wall.values[0]-1.)+wall.total_boundary_outflow).abs()<1e-14);
        }
    }
    #[test]
    fn zero_forcing_signed_equilibrium() {
        let g = grid(2);
        let n = g.centers.len();
        for value in [-3., 0., 3.] {
            let initial = vec![value; n];
            let b = Boundary::dirichlet(0, 1., 1., 1., value);
            let s = solve(&g, &initial, &vec![1.;n], &vec![1.;n], &vec![1.;n], 100., &[b], 1e-12).unwrap();
            assert_eq!(s.values, initial);
            assert_eq!(s.iterations, 0);
            assert_eq!(s.relative_residual, 0.);
            assert_eq!(s.total_boundary_outflow, 0.);
        }
    }
    #[test]
    fn number_mode_preserves_dilute_cell_inventory() {
        let g = grid(2);
        let n = g.centers.len();
        let mut initial = vec![1e22; n];
        initial[0] = 1e6;
        let k: Vec<_> = (0..n).map(|i| 1. + i as f64).collect();
        let dt = 1e-12;
        let legacy = solve(&g, &initial, &vec![1.0; n], &k, &k, dt, &[], 1e-10).unwrap();
        let local = |plan: &DiffusionSolution| {
            let mut net = plan.cell_boundary_outflow.clone();
            for &(a, b, f) in &plan.internal_outflow {
                net[a] += f;
                net[b] -= f;
            }
            (0..n)
                .map(|i| {
                    ((plan.values[i] - initial[i]) * g.volume(i) + net[i]).abs()
                        / (initial[i] * g.volume(i))
                })
                .fold(0.0_f64, f64::max)
        };
        assert!(legacy.relative_residual < 1e-10);
        assert!(local(&legacy) > 1e-10);
        let solved = solve_number(&g, &initial, &k, &k, dt, &[], 1e-10, 1e-10).unwrap();
        assert!(solved.relative_residual <= 1e-10);
        assert!(solved.max_inventory_relative_residual.unwrap() <= 1e-10);
        assert!(local(&solved) < 1e-10);
        assert!(solved.iterations > legacy.iterations);
        assert_eq!(solved.inventory_relative_tolerance, Some(1e-10));
    }


    #[test]
    fn closed_constant_and_inventory_with_insulators() {
        let g = grid(12);
        let n = g.centers.len();
        let c: Vec<_> = (0..n).map(|i| 1. + i as f64 / n as f64).collect();
        let k: Vec<_> = (0..n).map(|i| if i % 5 == 0 { 0. } else { 2. }).collect();
        let constant = solve(&g, &vec![3.; n], &c, &k, &k, 10., &[], 1e-12).unwrap();
        assert_eq!(constant.values, vec![3.; n]);
        let initial: Vec<_> = (0..n).map(|i| 0.1 + (i % 7) as f64).collect();
        let s = solve(&g, &initial, &c, &k, &k, 10., &[], 1e-12).unwrap();
        assert!((inventory(&g, &s.values, &c) / inventory(&g, &initial, &c) - 1.).abs() < 1e-11);
        assert_eq!(s.total_boundary_outflow, 0.);
        assert!(s.values.iter().all(|v| *v >= 0.1 && *v <= 6.1));
    }
    #[test]
    fn axial_mode_and_spatial_refinement() {
        let mut errors = Vec::new();
        for nz in [8, 16, 32] {
            let g = grid(nz);
            let n = g.centers.len();
            let dt = 0.1;
            let initial: Vec<_> = g.centers.iter().map(|p| (PI * p[1]).cos()).collect();
            let s = solve(
                &g,
                &initial,
                &vec![1.; n],
                &vec![0.; n],
                &vec![1.; n],
                dt,
                &[],
                1e-12,
            )
            .unwrap();
            let discrete = 4. * (PI / (2. * nz as f64)).sin().powi(2) / g.dz.powi(2);
            for (v, a) in s.values.iter().zip(&initial) {
                assert!((v - a / (1. + dt * discrete)).abs() < 1e-10);
            }
            errors.push(
                s.values
                    .iter()
                    .zip(&initial)
                    .map(|(v, a)| (v - a / (1. + dt * PI * PI)).abs())
                    .fold(0_f64, f64::max),
            );
        }
        for p in errors.windows(2) {
            assert!(p[0] / p[1] > 3.8, "{errors:?}");
        }
    }
    #[test]
    fn backward_euler_time_refinement() {
        let g = grid(16);
        let n = g.centers.len();
        let initial: Vec<_> = g.centers.iter().map(|p| (PI * p[1]).cos()).collect();
        let lambda = 4. * (PI / 32.).sin().powi(2) / g.dz.powi(2);
        let mut errors = Vec::new();
        for steps in [10, 20, 40] {
            let mut values = initial.clone();
            for _ in 0..steps {
                values = solve(
                    &g,
                    &values,
                    &vec![1.; n],
                    &vec![0.; n],
                    &vec![1.; n],
                    0.1 / steps as f64,
                    &[],
                    1e-12,
                )
                .unwrap()
                .values;
            }
            errors.push((values[0] - initial[0] * (-0.1 * lambda).exp()).abs());
        }
        for p in errors.windows(2) {
            assert!(p[0] / p[1] > 1.9, "{errors:?}");
        }
    }
    #[test]
    fn robin_series_resistance_and_signed_inventory() {
        let g = grid(2);
        let n = g.centers.len();
        let b = Boundary {
            cell: 0,
            area_m2: 2.,
            half_width_m: 0.25,
            conductivity: 3.,
            transfer: 4.,
            reservoir: 2.,
        };
        let conductance = 2. / (0.25 / 3. + 1. / 4.);
        let mass = 5. * g.volume(0);
        let s = solve(
            &g,
            &vec![10.; n],
            &vec![5.; n],
            &vec![0.; n],
            &vec![0.; n],
            0.3,
            &[b],
            1e-12,
        )
        .unwrap();
        let expected = (mass * 10. + 0.3 * conductance * 2.) / (mass + 0.3 * conductance);
        assert!((s.values[0] - expected).abs() < 1e-12);
        assert!((s.total_boundary_outflow - mass * (10. - expected)).abs() < 1e-12);
        assert_eq!(s.cell_boundary_outflow[0], s.boundary_outflow[0]);
        for insulating in [
            Boundary { transfer: 0., ..b },
            Boundary {
                conductivity: 0.,
                ..b
            },
        ] {
            let s = solve(
                &g,
                &vec![10.; n],
                &vec![5.; n],
                &vec![0.; n],
                &vec![0.; n],
                0.3,
                &[insulating],
                1e-12,
            )
            .unwrap();
            assert_eq!(s.values, vec![10.; n]);
            assert_eq!(s.total_boundary_outflow, 0.);
        }
        let hot = Boundary {
            reservoir: 20.,
            ..b
        };
        let s = solve(
            &g,
            &vec![10.; n],
            &vec![5.; n],
            &vec![0.; n],
            &vec![0.; n],
            0.3,
            &[hot],
            1e-12,
        )
        .unwrap();
        assert!(s.total_boundary_outflow < 0.);
    }
    #[test]
    fn density_stays_positive_and_wall_inventory_closes() {
        let g = grid(20);
        let n = g.centers.len();
        let initial: Vec<_> = (0..n).map(|i| if i == 0 { 100. } else { 0. }).collect();
        let boundaries: Vec<_> = wall_faces(&g)
            .iter()
            .map(|f| Boundary {
                cell: f.cell,
                area_m2: f.area_m2,
                half_width_m: f.half_width_m,
                conductivity: 1.,
                transfer: 0.2,
                reservoir: 0.,
            })
            .collect();
        let s = solve(
            &g,
            &initial,
            &vec![1.; n],
            &vec![1.; n],
            &vec![1.; n],
            10.,
            &boundaries,
            1e-12,
        )
        .unwrap();
        assert!(s.values.iter().all(|v| *v > 0.));
        let delta = inventory(&g, &s.values, &vec![1.; n]) - inventory(&g, &initial, &vec![1.; n]);
        assert!((delta + s.total_boundary_outflow).abs() < 1e-10);
        assert!(s.relative_residual <= 1e-12);
    }
    #[test]
    fn exact_dirichlet_half_cell_flux_and_invalid_infinities() {
        let g = grid(2);
        let n = g.centers.len();
        let b = Boundary::dirichlet(0, 2., 0.25, 3., 2.);
        let mass = 5. * g.volume(0);
        let dt = 0.3;
        let conductance = 3. * 2. / 0.25;
        let initial = vec![10.; n];
        let capacity = vec![5.; n];
        let zero = vec![0.; n];
        let result = solve(&g, &initial, &capacity, &zero, &zero, dt, &[b], 1e-12).unwrap();
        let expected = (mass * 10. + dt * conductance * 2.) / (mass + dt * conductance);
        assert!((result.values[0] - expected).abs() < 1e-12);
        assert!((result.boundary_outflow[0] - dt * conductance * (expected - 2.)).abs() < 1e-12);
        assert!((result.total_boundary_outflow - mass * (10. - expected)).abs() < 1e-12);
        for bad in [
            Boundary {
                transfer: f64::NAN,
                ..b
            },
            Boundary {
                transfer: f64::NEG_INFINITY,
                ..b
            },
            Boundary {
                area_m2: f64::INFINITY,
                ..b
            },
            Boundary {
                half_width_m: f64::INFINITY,
                ..b
            },
            Boundary {
                conductivity: f64::INFINITY,
                ..b
            },
            Boundary {
                reservoir: f64::INFINITY,
                ..b
            },
        ] {
            assert!(solve(&g, &initial, &capacity, &zero, &zero, dt, &[bad], 1e-12).is_err());
        }
    }
    #[test]
    fn masked_cathode_wall_areas() {
        let geom = Geometry::PUBLISHED;
        let g = Grid::new(geom, 72, 34).unwrap();
        let faces = wall_faces(&g);
        for (kind, expected) in [
            (WallKind::Sidewall, 2. * PI * geom.radius * geom.length),
            (
                WallKind::Endwall,
                PI * (geom.radius.powi(2) - geom.cathode_radius.powi(2)),
            ),
            (
                WallKind::CathodeSide,
                2. * PI * geom.cathode_radius * geom.cathode_length,
            ),
            (WallKind::CathodeTip, PI * geom.cathode_radius.powi(2)),
        ] {
            let area: f64 = faces
                .iter()
                .filter(|f| f.kind == kind)
                .map(|f| f.area_m2)
                .sum();
            assert!((area - expected).abs() < 1e-12);
        }
    }
    #[test]
    fn zero_dt_and_invalid_inputs() {
        let g = grid(2);
        let n = g.centers.len();
        let field = vec![1.; n];
        let s = solve(&g, &field, &field, &field, &field, 0., &[], 1e-10).unwrap();
        assert_eq!(s.values, field);
        assert_eq!(s.iterations, 0);
        for (initial, capacity, radial, dt, tol) in [
            (vec![], field.clone(), field.clone(), 1., 1e-10),
            (field.clone(), vec![0.; n], field.clone(), 1., 1e-10),
            (field.clone(), field.clone(), vec![-1.; n], 1., 1e-10),
            (vec![f64::NAN; n], field.clone(), field.clone(), 1., 1e-10),
            (field.clone(), field.clone(), field.clone(), -1., 1e-10),
            (field.clone(), field.clone(), field.clone(), 1., 0.),
        ] {
            assert!(solve(&g, &initial, &capacity, &radial, &field, dt, &[], tol).is_err());
        }
        let b = Boundary {
            cell: n,
            area_m2: 1.,
            half_width_m: 1.,
            conductivity: 1.,
            transfer: 1.,
            reservoir: 0.,
        };
        assert!(solve(&g, &field, &field, &field, &field, 0., &[b], 1e-10).is_err());
    }
}
