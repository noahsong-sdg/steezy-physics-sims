//! Prototype shared-cell dynamic perpendicular/electrical block, frozen rates.
//! The outer torque-adjoint reconstruction is a declared discretization choice.
//! Parallel conduction remains a separately reported passive algebraic port.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_material::{ELECTRON_MASS_KG as ME, ELEMENTARY_CHARGE_C as E},
    discharge_state::{Cell, EV_J, MASSES},
};
use std::f64::consts::PI;
/// Integrated cell energies (J), not energy densities. Pair order ei,eH,eD,iH,iD.
#[derive(Debug, Default, Clone)]
pub struct CellDissipation {
    pub perpendicular_pair_heat_j: [f64; 5],
    pub parallel_pair_heat_j: [f64; 5],
    pub numerical_damping_j: f64,
}
#[derive(Debug, Default)]
pub struct Report {
    pub cell_dissipation: Vec<CellDissipation>,
    /// Integrated physical heat (J) by cell and fluid, excluding BE damping.
    /// Retained for local positivity checks in conservative time extrapolation.
    pub cell_physical_heat_j: Vec<[f64; 4]>,
    pub boundary_energy_j: f64,
    /// Total physical heat (perpendicular plus passive parallel), e,ion,H,D.
    pub heat_j: [f64; 4],
    /// Perpendicular pair heat only, ei,eH,eD,iH,iD.
    pub pair_heat_j: [f64; 5],
    /// Passive parallel heat, already included in heat_j.
    pub parallel_heat_j: f64,
    pub kinetic_change_j: f64,
    pub numerical_damping_j: f64,
    pub energy_residual_j: f64,
    pub relative_residual: f64,
    pub max_cell_current_residual_a: f64,
    pub max_junction_current_residual_a: f64,
    pub iterations: usize,
    pub cathode_current_a: f64,
    pub anode_current_a: f64,
    pub torque_nm: f64,
    pub angular_momentum_change_kg_m2_s: f64,
    pub angular_momentum_residual_kg_m2_s: f64,
    pub angular_momentum_roundoff_bound_kg_m2_s: f64,
    pub angular_momentum_solve_error_bound_kg_m2_s: f64,
    pub potential_v: Vec<f64>,
    pub schur_relative_asymmetry: f64,
    /// Common-endpoint angular viscous heat; included in heat_j.
    pub angular_viscous_heat_j: [f64; 2],
    pub hd_angular_heat_j: [f64; 2],
    pub hd_meridional_heat_j: [f64; 2],
    pub balanced_reaction_heat_j: [f64; 2],
    /// Signed impulse on gas from the imposed zero ion radial/axial constraints.
    /// Same gas-side sign as the net reaction impulse; the apparatus gets its opposite.
    /// These constraints do no work because their prescribed velocity is zero.
    pub balanced_reaction_constraint_impulse_kg_m_s: [f64; 2],
    /// Signed work of the declared thermal force, not reciprocal Dufour heat.
    pub neutral_thermal_force_work_j: f64,
    pub spatial_momentum_work_j: f64,
    pub spatial_angular_impulse_kg_m2_s: f64,
    pub angular_wall_loss_j: f64,
    pub angular_wall_momentum_outflow_kg_m2_s: f64,
}
pub struct Step {
    pub report: Report,
    initial: Vec<Cell>,
    endpoint: Vec<[f64; 5]>,
    axial_endpoint: Option<Vec<[f64; 2]>>,
    /// Physical friction energy density (J/m^3), ordered e,ion,H,D.
    heat_j_m3: Vec<[f64; 4]>,
}
#[derive(Clone, Copy)]
struct Port {
    node: Option<usize>,
    area: f64,
    h: f64,
    s: f64,
    normal: f64,
}
struct Local {
    ports: Vec<Port>,
    a: Vec<Vec<f64>>,
    zero: Vec<f64>,
    schur: Vec<Vec<f64>>,
    offset: Vec<f64>,
    mass: [f64; 5],
    old: [f64; 5],
    pairs: [f64; 5],
    b: f64,
    q: f64,
    angular: Option<(f64, usize)>,
    meridional: Meridional,
}
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(a, b)| a * b).sum()
}
fn norm(a: &[f64]) -> f64 {
    a.iter().fold(0f64, |n, x| n.hypot(*x))
}
fn stable_scaled_norm(values: impl Iterator<Item = f64>) -> f64 {
    let mut scale = 0f64;
    let mut ssq = 1f64;
    for value in values {
        let magnitude = value.abs();
        if magnitude.is_nan() {
            return f64::NAN;
        }
        if magnitude.is_infinite() {
            scale = f64::INFINITY;
        } else if magnitude != 0. && !scale.is_infinite() {
            if magnitude > scale {
                ssq = 1. + ssq * (scale / magnitude).powi(2);
                scale = magnitude;
            } else {
                ssq += (magnitude / scale).powi(2);
            }
        }
    }
    scale * ssq.sqrt()
}
fn dense(mut a: Vec<Vec<f64>>, mut b: Vec<f64>) -> Result<Vec<f64>, String> {
    let n = b.len();
    for i in 0..n {
        let scale = a[i].iter().fold(0f64, |m, v| m.max(v.abs()));
        if !scale.is_finite() || scale == 0. {
            return Err("singular dynamic-grid local row".into());
        }
        for v in &mut a[i] {
            *v /= scale;
        }
        b[i] /= scale;
    }
    for k in 0..n {
        let p = (k..n)
            .max_by(|i, j| a[*i][k].abs().total_cmp(&a[*j][k].abs()))
            .unwrap();
        if a[p][k] == 0. {
            return Err("singular dynamic-grid local pivot".into());
        }
        a.swap(k, p);
        b.swap(k, p);
        for i in k + 1..n {
            let f = a[i][k] / a[k][k];
            for j in k..n {
                a[i][j] -= f * a[k][j];
            }
            b[i] -= f * b[k];
        }
    }
    let mut x = vec![0.; n];
    for i in (0..n).rev() {
        x[i] = (b[i] - dot(&a[i][i + 1..], &x[i + 1..])) / a[i][i];
    }
    if x.iter().any(|v| !v.is_finite()) {
        return Err("nonfinite dynamic-grid local endpoint".into());
    }
    Ok(x)
}
fn mapped(port: usize, s: f64) -> [[(usize, f64); 2]; 4] {
    [
        [(5 + 3 * port, 1.), (6 + 3 * port, 1.)],
        [(7 + 3 * port, 1.), (0, s)],
        [(1, s), (2, s)],
        [(3, s), (4, s)],
    ]
}
const PAIRS: [(usize, usize); 5] = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3)];
fn cvector(n: usize, h: usize, p: Port, q: f64) -> Vec<f64> {
    let mut c = vec![0.; n];
    c[5 + 3 * h] = -p.normal * p.area * q;
    c[7 + 3 * h] = p.normal * p.area * q;
    c
}
#[derive(Clone, Copy, Default)]
pub(crate) struct Meridional {
    /// Integrated reciprocal H-D friction in kg/s.
    pub friction: f64,
    /// Balanced reaction momentum exchange, integrated kg/s for H and D.
    pub reaction: [f64; 2],
    /// Integrated force on H in N; D gets the opposite, radial then axial.
    pub force: [f64; 2],
}
/// Angular momentum conductances act on angular velocity, not linear velocity.
#[derive(Default)]
pub(crate) struct AngularOperator {
    pub edges: Vec<(usize, usize, usize, f64)>,
    pub hd: Vec<(usize, f64)>,
    pub meridional: Vec<Meridional>,
    /// cell, species, conductance, fraction dissipated in the gas half-cell.
    pub walls: Vec<(usize, usize, f64, f64)>,
}
fn endpoint(a: &[Vec<f64>], rhs: &[f64], prescribed: Option<[f64; 2]>) -> Result<Vec<f64>, String> {
    let Some(theta) = prescribed else {
        return dense(a.to_vec(), rhs.to_vec());
    };
    let free: Vec<_> = (0..a.len()).filter(|&j| j != 2 && j != 4).collect();
    let matrix = free
        .iter()
        .map(|&i| free.iter().map(|&j| a[i][j]).collect())
        .collect();
    let forcing = free
        .iter()
        .map(|&i| rhs[i] - a[i][2] * theta[0] - a[i][4] * theta[1])
        .collect();
    let solved = dense(matrix, forcing)?;
    let mut result = vec![0.; a.len()];
    result[2] = theta[0];
    result[4] = theta[1];
    for (&i, value) in free.iter().zip(solved) {
        result[i] = value;
    }
    Ok(result)
}
fn bindings(l: &Local, cell: usize, slot: usize) -> [(Option<usize>, f64); 2] {
    if slot < l.ports.len() {
        [(Some(cell), 1.), (l.ports[slot].node, -1.)]
    } else {
        [
            (Some(l.angular.unwrap().1 + slot - l.ports.len()), 1.),
            (None, 0.),
        ]
    }
}
fn local(
    grid: &Grid,
    i: usize,
    cell: &Cell,
    c: &Coefficients,
    ports: Vec<Port>,
    dt: f64,
    angular: Option<(f64, usize)>,
    meridional: Meridional,
) -> Result<Local, String> {
    // Reuse the qualified local-domain/frozen-population admission contract.
    crate::discharge_dynamic::Response::new(cell, c, dt)?;
    let volume = grid.volume(i);
    let ne = cell.electron_density_m3;
    let rho = [
        ME * ne,
        cell.ion_mass() * ne,
        MASSES[0] * cell.neutrals[0].number_density_m3,
        MASSES[1] * cell.neutrals[1].number_density_m3,
    ];
    let mass = [
        rho[1] * volume,
        rho[2] * volume,
        rho[2] * volume,
        rho[3] * volume,
        rho[3] * volume,
    ];
    let old = [
        cell.ion_azimuthal_velocity_m_s,
        cell.neutrals[0].velocity_m_s[0],
        cell.neutrals[0].velocity_m_s[1],
        cell.neutrals[1].velocity_m_s[0],
        cell.neutrals[1].velocity_m_s[1],
    ];
    let pairs = [
        rho[0] * c.material.nu_ei_s,
        rho[0] * c.electron_neutral_rate_m3_s * cell.neutrals[0].number_density_m3,
        rho[0] * c.electron_neutral_rate_m3_s * cell.neutrals[1].number_density_m3,
        rho[1] * c.ion_neutral_momentum_frequency_s[0],
        rho[1] * c.ion_neutral_momentum_frequency_s[1],
    ];
    let n = 5 + 3 * ports.len();
    let mut a = vec![vec![0.; n]; n];
    let mut rhs = vec![0.; n];
    for j in 0..5 {
        a[j][j] = mass[j] / dt;
        rhs[j] = a[j][j] * old[j];
    }
    a[1][1] += meridional.friction;
    a[3][3] += meridional.friction;
    a[1][3] -= meridional.friction;
    a[3][1] -= meridional.friction;
    rhs[1] += meridional.force[0];
    rhs[3] -= meridional.force[0];
    for s in 0..2 {
        let radial = 1 + 2 * s;
        let theta = radial + 1;
        let drag = meridional.reaction[s];
        a[radial][radial] += drag; // constrained ion radial velocity is zero
        a[0][0] += drag;
        a[theta][theta] += drag;
        a[0][theta] -= drag;
        a[theta][0] -= drag;
    }
    let q = ne * E;
    let b = c.material.magnetic_field_t;
    for (h, p) in ports.iter().enumerate() {
        let map = mapped(h, p.s);
        let v = p.area * p.h;
        for (pair, (s, t)) in PAIRS.into_iter().enumerate() {
            for axis in 0..2 {
                let (j, x) = map[s][axis];
                let (k, y) = map[t][axis];
                let drag = v * pairs[pair];
                a[j][j] += drag * x * x;
                a[k][k] += drag * y * y;
                a[j][k] -= drag * x * y;
                a[k][j] -= drag * y * x;
            }
        }
        for (species, sign) in [(0, 1.), (1, -1.)] {
            let (r, x) = map[species][0];
            let (t, y) = map[species][1];
            let magnetic = v * sign * q * b * x * y;
            a[r][t] += magnetic;
            a[t][r] -= magnetic;
        }
    }
    let zero = endpoint(&a, &rhs, angular.map(|_| [0.; 2]))?;
    let count = ports.len() + if angular.is_some() { 2 } else { 0 };
    let mut columns = Vec::with_capacity(count);
    for slot in 0..count {
        let forcing = if slot < ports.len() {
            cvector(n, slot, ports[slot], q)
        } else {
            vec![0.; n]
        };
        let prescribed = angular.map(|(radius, _)| {
            std::array::from_fn(|s| if slot == ports.len() + s { radius } else { 0. })
        });
        columns.push(endpoint(&a, &forcing, prescribed)?);
    }
    let evaluate = |v: &[f64], slot: usize| {
        if slot < ports.len() {
            dot(&cvector(n, slot, ports[slot], q), v)
        } else {
            angular.unwrap().0 * dot(&a[2 + 2 * (slot - ports.len())], v)
        }
    };
    let offset = (0..count)
        .map(|slot| {
            evaluate(&zero, slot)
                - if slot < ports.len() {
                    0.
                } else {
                    angular.unwrap().0 * rhs[2 + 2 * (slot - ports.len())]
                }
        })
        .collect();
    let schur = (0..count)
        .map(|slot| columns.iter().map(|v| evaluate(v, slot)).collect())
        .collect();
    Ok(Local {
        ports,
        a,
        zero,
        schur,
        offset,
        mass,
        old,
        pairs,
        b,
        q,
        angular,
        meridional,
    })
}
struct Reconstruction {
    velocity: Vec<Vec<f64>>,
    currents: Vec<Vec<f64>>,
    actual: Vec<f64>,
    cancellation: Vec<f64>,
    flux: f64,
}
fn reconstruct(
    locals: &[Local],
    x: &[f64],
    axial: &[(usize, usize, f64)],
    imposed: f64,
    dt: f64,
    angular: Option<&AngularOperator>,
    electrical_nodes: usize,
) -> Result<Reconstruction, String> {
    let mut r = Reconstruction {
        velocity: Vec::new(),
        currents: Vec::new(),
        actual: vec![0.; x.len()],
        cancellation: vec![0.; x.len()],
        flux: imposed.abs(),
    };
    for (i, l) in locals.iter().enumerate() {
        let mut forcing = vec![0.; l.zero.len()];
        for j in 0..5 {
            forcing[j] = l.mass[j] * l.old[j] / dt;
        }
        forcing[1] += l.meridional.force[0];
        forcing[3] -= l.meridional.force[0];
        for (h, p) in l.ports.iter().enumerate() {
            let drop = x[i] - p.node.map_or(0., |j| x[j]);
            let cv = cvector(forcing.len(), h, *p, l.q);
            for j in 0..forcing.len() {
                forcing[j] += cv[j] * drop;
            }
        }
        let v = endpoint(
            &l.a,
            &forcing,
            l.angular
                .map(|(radius, base)| [radius * x[base], radius * x[base + 1]]),
        )?;
        if let Some((radius, base)) = l.angular {
            for species in 0..2 {
                let row = 2 + 2 * species;
                r.actual[base + species] += radius * (dot(&l.a[row], &v) - forcing[row]);
                r.cancellation[base + species] += radius
                    * (l.a[row]
                        .iter()
                        .zip(&v)
                        .map(|(a, v)| (a * v).abs())
                        .sum::<f64>()
                        + forcing[row].abs());
            }
        }
        let mut currents = Vec::new();
        for (h, p) in l.ports.iter().enumerate() {
            let cv = cvector(v.len(), h, *p, l.q);
            let current = dot(&cv, &v);
            currents.push(current);
            let scale = cv.iter().zip(&v).map(|(a, v)| (a * v).abs()).sum::<f64>();
            r.flux = r.flux.max(current.abs());
            r.actual[i] += current;
            r.cancellation[i] += scale;
            if let Some(j) = p.node {
                r.actual[j] -= current;
                r.cancellation[j] += scale;
            }
        }
        r.velocity.push(v);
        r.currents.push(currents);
    }
    for &(a, b, g) in axial {
        let q = g * (x[a] - x[b]);
        r.actual[a] += q;
        r.actual[b] -= q;
        r.flux = r.flux.max(q.abs());
        let scale = g * (x[a].abs() + x[b].abs());
        r.cancellation[a] += scale;
        r.cancellation[b] += scale;
    }
    if let Some(angular) = angular {
        for &(i, j, s, g) in &angular.edges {
            let (a, b) = (electrical_nodes + 2 * i + s, electrical_nodes + 2 * j + s);
            let torque = g * (x[a] - x[b]);
            r.actual[a] += torque;
            r.actual[b] -= torque;
            let scale = g * (x[a].abs() + x[b].abs());
            r.cancellation[a] += scale;
            r.cancellation[b] += scale;
        }
        for &(i, g) in &angular.hd {
            let a = electrical_nodes + 2 * i;
            let b = a + 1;
            let torque = g * (x[a] - x[b]);
            r.actual[a] += torque;
            r.actual[b] -= torque;
            let scale = g * (x[a].abs() + x[b].abs());
            r.cancellation[a] += scale;
            r.cancellation[b] += scale;
        }
        for &(i, s, g, _) in &angular.walls {
            let a = electrical_nodes + 2 * i + s;
            r.actual[a] += g * x[a];
            r.cancellation[a] += (g * x[a]).abs();
        }
    }
    Ok(r)
}
fn harmonic(a: f64, b: f64) -> f64 {
    2. * a.min(b) / (1. + a.min(b) / a.max(b))
}
fn allocate(heat: &mut [f64; 4], pair_heat: &mut [f64; 5], diss: [f64; 5], mi: f64) {
    allocate_with_split(
        heat,
        pair_heat,
        diss,
        mi,
        cfg!(feature = "ion-neutral-mass-split"),
    );
}
fn allocate_with_split(
    heat: &mut [f64; 4],
    pair_heat: &mut [f64; 5],
    diss: [f64; 5],
    mi: f64,
    mass_split: bool,
) {
    let masses = [ME, mi, MASSES[0], MASSES[1]];
    for (p, (s, t)) in PAIRS.into_iter().enumerate() {
        let share = if s == 1 && !mass_split {
            0.5
        } else {
            masses[t] / (masses[s] + masses[t])
        };
        heat[s] += share * diss[p];
        heat[t] += (1. - share) * diss[p];
        pair_heat[p] += diss[p];
    }
}
/// Shared-cell update with no reactions, transport, viscosity or H-D exchange.
/// The radial Schur operator is symmetric: with radial/theta ordering,
/// A=[Ar,G;-G^T,At], and eliminating theta yields Ar+G At^-1 G^T.
/// Electric ports act only on radial DOFs. Numerical symmetry is checked too.
pub fn solve(
    grid: &Grid,
    cells: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
) -> Result<Step, String> {
    solve_with_angular(grid, cells, coefficients, dt, current_a, tol, None)
}
pub(crate) fn solve_with_angular(
    grid: &Grid,
    cells: &[Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
    angular: Option<&AngularOperator>,
) -> Result<Step, String> {
    let n = cells.len();
    if n != grid.centers.len()
        || coefficients.len() != n
        || !dt.is_finite()
        || dt <= 0.
        || !current_a.is_finite()
        || !tol.is_finite()
        || tol <= 0.
        || tol >= 1.
        || (grid.geometry.cathode_radius == 0. && current_a != 0.)
    {
        return Err("invalid shared dynamic-grid inputs".into());
    }
    if let Some(op) = angular {
        if (!op.meridional.is_empty() && op.meridional.len() != n)
            || op.meridional.iter().any(|m| {
                !m.friction.is_finite()
                    || m.friction < 0.
                    || m.force.iter().any(|f| !f.is_finite())
                    || m.reaction.iter().any(|g| !g.is_finite() || *g < 0.)
            })
        {
            return Err("invalid common meridional force/friction".into());
        }
    }
    let mut ports = vec![Vec::new(); n];
    let mut nodes = n;
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(a) = grid.index(r, z) else { continue };
            let h = grid.dr / 2.;
            let rf = (r + 1) as f64 * grid.dr;
            if r + 1 == grid.nr {
                let rc = grid.centers[a][0];
                let s = (rf * rf - rc * rc) / (2. * rc * h);
                ports[a].push(Port {
                    node: None,
                    area: 2. * PI * rf * grid.dz,
                    h,
                    s,
                    normal: 1.,
                });
            } else if let Some(b) = grid.index(r + 1, z) {
                let node = Some(nodes);
                nodes += 1;
                let area = 2. * PI * rf * grid.dz;
                ports[a].push(Port {
                    node,
                    area,
                    h,
                    s: 1.,
                    normal: 1.,
                });
                ports[b].push(Port {
                    node,
                    area,
                    h,
                    s: 1.,
                    normal: -1.,
                });
            }
            if r > 0 && grid.index(r - 1, z).is_none() {
                ports[a].push(Port {
                    node: Some(nodes),
                    area: 2. * PI * r as f64 * grid.dr * grid.dz,
                    h,
                    s: 1.,
                    normal: -1.,
                });
                nodes += 1;
            }
        }
    }
    let electrical_nodes = nodes;
    if angular.is_some() {
        nodes += 2 * n;
    }
    let mut locals = Vec::new();
    let mut asymmetry = 0f64;
    for i in 0..n {
        let l = local(
            grid,
            i,
            &cells[i],
            &coefficients[i],
            std::mem::take(&mut ports[i]),
            dt,
            angular.map(|_| (grid.centers[i][0], electrical_nodes + 2 * i)),
            angular
                .and_then(|op| op.meridional.get(i))
                .copied()
                .unwrap_or_default(),
        )?;
        for h in 0..l.schur.len() {
            for k in 0..l.schur.len() {
                let scale = l.schur[h][k]
                    .abs()
                    .max(l.schur[k][h].abs())
                    .max(l.schur[h][h].abs())
                    .max(l.schur[k][k].abs());
                if scale > 0. {
                    asymmetry = asymmetry.max((l.schur[h][k] - l.schur[k][h]).abs() / scale);
                }
            }
        }
        locals.push(l);
    }
    if asymmetry > 1e-10 {
        return Err("radial multiport Schur symmetry check failed".into());
    }
    let sigma: Vec<_> = coefficients
        .iter()
        .map(|c| {
            c.material
                .evaluate([0.; 3])
                .map(|r| r.conductivity.parallel)
                .map_err(str::to_owned)
        })
        .collect::<Result<_, _>>()?;
    let mut axial = Vec::new();
    let mut tips = Vec::new();
    let mut injection = vec![0.; nodes];
    for z in 0..grid.nz {
        for r in 0..grid.nr {
            let Some(a) = grid.index(r, z) else { continue };
            let inner = r as f64 * grid.dr;
            let outer = inner + grid.dr;
            let area = PI * (outer * outer - inner * inner);
            if z + 1 < grid.nz {
                if let Some(b) = grid.index(r, z + 1) {
                    axial.push((a, b, harmonic(sigma[a], sigma[b]) * area / grid.dz));
                }
            }
            if z > 0 && grid.index(r, z - 1).is_none() {
                let width = grid.geometry.cathode_radius / 3.;
                let fraction = ((-inner * inner / (2. * width * width)).exp()
                    - (-outer * outer / (2. * width * width)).exp())
                    / (1. - (-grid.geometry.cathode_radius.powi(2) / (2. * width * width)).exp());
                let q = current_a * fraction;
                injection[a] -= q;
                tips.push((a, q, grid.dz / 2., area));
            }
        }
    }
    let mut rhs = injection.clone();
    let mut diagonal = vec![0.; nodes];
    for (i, l) in locals.iter().enumerate() {
        for h in 0..l.schur.len() {
            for (node, sign) in bindings(l, i, h) {
                if let Some(node) = node {
                    rhs[node] -= sign * l.offset[h];
                }
            }
            for k in 0..l.schur.len() {
                for (a, x) in bindings(l, i, h) {
                    for (b, y) in bindings(l, i, k) {
                        if let (Some(a), Some(b)) = (a, b) {
                            if a == b {
                                diagonal[a] += x * y * l.schur[h][k];
                            }
                        }
                    }
                }
            }
        }
    }
    if let Some(angular) = angular {
        for &(i, j, s, g) in &angular.edges {
            diagonal[electrical_nodes + 2 * i + s] += g;
            diagonal[electrical_nodes + 2 * j + s] += g;
        }
        for &(i, g) in &angular.hd {
            diagonal[electrical_nodes + 2 * i] += g;
            diagonal[electrical_nodes + 2 * i + 1] += g;
        }
        for &(i, s, g, _) in &angular.walls {
            diagonal[electrical_nodes + 2 * i + s] += g;
        }
    }
    for &(a, b, g) in &axial {
        diagonal[a] += g;
        diagonal[b] += g;
    }
    if diagonal.iter().any(|d| !d.is_finite() || *d <= 0.) {
        return Err("nonpositive dynamic-grid Schur diagonal".into());
    }
    let inverse_sqrt_diagonal = angular
        .is_some()
        .then(|| diagonal.iter().map(|d| 1. / d.sqrt()).collect::<Vec<_>>());
    let multiply = |x: &[f64]| {
        let mut y = vec![0.; nodes];
        for (i, l) in locals.iter().enumerate() {
            let values: Vec<_> = (0..l.schur.len())
                .map(|slot| {
                    bindings(l, i, slot)
                        .iter()
                        .map(|(node, sign)| node.map_or(0., |node| sign * x[node]))
                        .sum()
                })
                .collect();
            for h in 0..l.schur.len() {
                let value = dot(&l.schur[h], &values);
                for (node, sign) in bindings(l, i, h) {
                    if let Some(node) = node {
                        y[node] += sign * value;
                    }
                }
            }
        }
        if let Some(angular) = angular {
            for &(i, j, s, g) in &angular.edges {
                let (a, b) = (electrical_nodes + 2 * i + s, electrical_nodes + 2 * j + s);
                let torque = g * (x[a] - x[b]);
                y[a] += torque;
                y[b] -= torque;
            }
            for &(i, g) in &angular.hd {
                let a = electrical_nodes + 2 * i;
                let b = a + 1;
                let torque = g * (x[a] - x[b]);
                y[a] += torque;
                y[b] -= torque;
            }
            for &(i, s, g, _) in &angular.walls {
                let a = electrical_nodes + 2 * i + s;
                y[a] += g * x[a];
            }
        }
        for &(a, b, g) in &axial {
            let q = g * (x[a] - x[b]);
            y[a] += q;
            y[b] -= q;
        }
        y
    };
    let mut x = vec![0.; nodes];
    let mut residual = rhs.clone();
    let residual_norm = |v: &[f64]| {
        if let Some(inverse_sqrt) = &inverse_sqrt_diagonal {
            stable_scaled_norm(v.iter().zip(inverse_sqrt).map(|(v, w)| v * w))
        } else {
            norm(v)
        }
    };
    let scale = residual_norm(&rhs);
    let mut z: Vec<_> = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
    let mut direction = z.clone();
    let mut rz = dot(&residual, &z);
    let mut iterations = 0;
    let mut target = tol * scale;
    let accepted;
    loop {
        if residual_norm(&residual) <= target {
            residual = rhs.iter().zip(multiply(&x)).map(|(b, a)| b - a).collect();
            let state = reconstruct(
                &locals,
                &x,
                &axial,
                current_a,
                dt,
                angular,
                electrical_nodes,
            )?;
            let actual_gate = check_continuity(
                &state.actual[..electrical_nodes],
                &injection[..electrical_nodes],
                &state.cancellation[..electrical_nodes],
                state.flux,
                tol,
            );
            let momentum_ok = (electrical_nodes..nodes).all(|i| {
                state.actual[i].abs() <= (tol + 256. * f64::EPSILON) * state.cancellation[i]
            });
            if residual_norm(&residual) <= tol * scale && actual_gate.is_ok() && momentum_ok {
                accepted = state;
                break;
            }
            if actual_gate.is_err() || !momentum_ok {
                residual = injection
                    .iter()
                    .zip(&state.actual)
                    .map(|(b, a)| b - a)
                    .collect();
                for (node, ((defect, roundoff), rhs)) in residual
                    .iter()
                    .zip(&state.cancellation)
                    .zip(&injection)
                    .enumerate()
                {
                    let allowed = if node < electrical_nodes {
                        tol * state.flux + 256. * f64::EPSILON * (roundoff + rhs.abs())
                    } else {
                        (tol + 256. * f64::EPSILON) * roundoff
                    };
                    if !allowed.is_finite() {
                        return Err("nonfinite reconstructed current/torque allowance".into());
                    }
                    if defect.abs() > allowed {
                        target = if angular.is_some() {
                            target.min(allowed / diagonal[node].sqrt())
                        } else {
                            target.min(allowed)
                        };
                    }
                }
            } else {
                target = tol * scale;
            }
            z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
            direction.clone_from(&z);
            rz = dot(&residual, &z);
        }
        if iterations >= nodes.saturating_mul(20).max(100) {
            return Err("dynamic-grid field did not converge".into());
        }
        let ap = multiply(&direction);
        let pap = dot(&direction, &ap);
        if !pap.is_finite() || pap <= 0. || !rz.is_finite() || rz <= 0. {
            return Err("nonpositive dynamic-grid Schur operator".into());
        }
        let alpha = rz / pap;
        for i in 0..nodes {
            x[i] += alpha * direction[i];
            residual[i] -= alpha * ap[i];
        }
        z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
        let next = dot(&residual, &z);
        let beta = next / rz;
        for i in 0..nodes {
            direction[i] = z[i] + beta * direction[i];
        }
        rz = next;
        iterations += 1;
    }
    let relative = if scale == 0. {
        0.
    } else {
        residual_norm(&residual) / scale
    };
    let mut report = Report {
        relative_residual: relative,
        iterations,
        cathode_current_a: tips.iter().map(|t| t.1).sum(),
        potential_v: x[..n].to_vec(),
        schur_relative_asymmetry: asymmetry,
        ..Report::default()
    };
    let mut angular_cancellation = 0.;
    report.angular_momentum_solve_error_bound_kg_m2_s = dt
        * accepted.actual[electrical_nodes..]
            .iter()
            .map(|r| r.abs())
            .sum::<f64>();
    let mut endpoint = Vec::new();
    let mut heat = vec![[0.; 4]; n];
    report.cell_dissipation = vec![CellDissipation::default(); n];
    let continuity = &accepted.actual;
    let cancellation_scale = &accepted.cancellation;
    let physical_flux_scale = accepted.flux;
    for (i, l) in locals.iter().enumerate() {
        let v = &accepted.velocity[i];
        let mut forcing = vec![0.; v.len()];
        for (h, p) in l.ports.iter().enumerate() {
            let drop = x[i] - p.node.map_or(0., |j| x[j]);
            let c = cvector(v.len(), h, *p, l.q);
            for j in 0..v.len() {
                forcing[j] += c[j] * drop;
            }
        }
        forcing[1] += l.meridional.force[0];
        forcing[3] -= l.meridional.force[0];
        // Independently evaluate the local momentum residual, not just its affine reconstruction.
        for j in 0..v.len() {
            if l.angular.is_some() && (j == 2 || j == 4) {
                continue;
            }
            let rhs = forcing[j] + if j < 5 { l.mass[j] * l.old[j] / dt } else { 0. };
            let lhs = dot(&l.a[j], &v);
            if j == 0 {
                report.angular_momentum_solve_error_bound_kg_m2_s +=
                    dt * grid.centers[i][0] * (lhs - rhs).abs();
            }
            let row_scale = l.a[j]
                .iter()
                .zip(v)
                .map(|(a, v)| (a * v).abs())
                .sum::<f64>()
                + rhs.abs();
            if !lhs.is_finite()
                || !rhs.is_finite()
                || !row_scale.is_finite()
                || (lhs - rhs).abs() > 1e-9 * row_scale
            {
                return Err("dynamic-grid true local residual failed".into());
            }
        }
        let mut end = [0.; 5];
        end.copy_from_slice(&v[..5]);
        endpoint.push(end);
        for j in 0..5 {
            report.kinetic_change_j += 0.5 * l.mass[j] * (v[j] - l.old[j]) * (v[j] + l.old[j]);
            report.numerical_damping_j += 0.5 * l.mass[j] * (v[j] - l.old[j]).powi(2);
            report.cell_dissipation[i].numerical_damping_j +=
                0.5 * l.mass[j] * (v[j] - l.old[j]).powi(2);
            if j == 0 || j == 2 || j == 4 {
                report.angular_momentum_change_kg_m2_s +=
                    grid.centers[i][0] * l.mass[j] * (v[j] - l.old[j]);
                angular_cancellation +=
                    grid.centers[i][0] * l.mass[j] * (v[j].abs() + l.old[j].abs());
            }
        }
        for (h, p) in l.ports.iter().enumerate() {
            let current = accepted.currents[i][h];
            if p.node.is_none() {
                report.anode_current_a += current;
            }
            report.torque_nm -= l.b * p.normal * current * p.h * p.s * grid.centers[i][0];
            angular_cancellation += dt
                * (l.b * p.h * p.s * grid.centers[i][0]).abs()
                * cvector(v.len(), h, *p, l.q)
                    .iter()
                    .zip(v)
                    .map(|(a, b)| (a * b).abs())
                    .sum::<f64>();
            let map = mapped(h, p.s);
            let mut diss = [0.; 5];
            for (pair, (s, t)) in PAIRS.into_iter().enumerate() {
                let mut square = 0.;
                for axis in 0..2 {
                    let (j, a) = map[s][axis];
                    let (k, b) = map[t][axis];
                    square += (a * v[j] - b * v[k]).powi(2);
                }
                diss[pair] = dt * p.area * p.h * l.pairs[pair] * square;
            }
            for pair in 0..5 {
                report.cell_dissipation[i].perpendicular_pair_heat_j[pair] += diss[pair];
            }
            allocate(
                &mut heat[i],
                &mut report.pair_heat_j,
                diss,
                cells[i].ion_mass(),
            );
        }
    }
    let mut axial_endpoint = angular
        .filter(|op| !op.meridional.is_empty())
        .map(|_| Vec::with_capacity(n));
    for (i, l) in locals.iter().enumerate() {
        let radial_slip = endpoint[i][1] - endpoint[i][3];
        let mut friction_heat = dt * l.meridional.friction * radial_slip.powi(2);
        report.neutral_thermal_force_work_j += dt * l.meridional.force[0] * radial_slip;
        if let Some(axial) = &mut axial_endpoint {
            let masses = [l.mass[1], l.mass[3]];
            let old = cells[i].neutrals.map(|s| s.velocity_m_s[2]);
            let drag = l.meridional.friction;
            let diagonal = [
                masses[0] / dt + drag + l.meridional.reaction[0],
                masses[1] / dt + drag + l.meridional.reaction[1],
            ];
            let rhs = [
                masses[0] / dt * old[0] + l.meridional.force[1],
                masses[1] / dt * old[1] - l.meridional.force[1],
            ];
            let diagonal_mass = [
                masses[0] / dt + l.meridional.reaction[0],
                masses[1] / dt + l.meridional.reaction[1],
            ];
            let determinant =
                diagonal_mass[0] * diagonal_mass[1] + drag * (diagonal_mass[0] + diagonal_mass[1]);
            let (velocity, slip) = if l.meridional.reaction == [0.; 2] {
                // Preserve the standalone nonreactive endpoint arithmetic.
                let rate = drag * (1. / masses[0] + 1. / masses[1]);
                let forced = l.meridional.force[1] * (1. / masses[0] + 1. / masses[1]);
                let slip = (old[0] - old[1] + dt * forced) / (1. + dt * rate);
                let center = (masses[0] * old[0] + masses[1] * old[1]) / (masses[0] + masses[1]);
                (
                    [
                        center + masses[1] / (masses[0] + masses[1]) * slip,
                        center - masses[0] / (masses[0] + masses[1]) * slip,
                    ],
                    slip,
                )
            } else {
                let velocity = [
                    (rhs[0] * diagonal[1] + drag * rhs[1]) / determinant,
                    (rhs[1] * diagonal[0] + drag * rhs[0]) / determinant,
                ];
                (velocity, velocity[0] - velocity[1])
            };
            if velocity.iter().any(|v| !v.is_finite()) {
                return Err("nonfinite common axial momentum endpoint".into());
            }
            axial.push(velocity);
            for s in 0..2 {
                report.kinetic_change_j +=
                    0.5 * masses[s] * (velocity[s] - old[s]) * (velocity[s] + old[s]);
                let damping = 0.5 * masses[s] * (velocity[s] - old[s]).powi(2);
                report.numerical_damping_j += damping;
                report.cell_dissipation[i].numerical_damping_j += damping;
                let force = if s == 0 {
                    l.meridional.force[1] - l.meridional.friction * slip
                } else {
                    -l.meridional.force[1] + l.meridional.friction * slip
                };
                let force = force - l.meridional.reaction[s] * velocity[s];
                let residual = masses[s] * (velocity[s] - old[s]) - dt * force;
                let scale = masses[s] * (velocity[s].abs() + old[s].abs())
                    + dt * (l.meridional.force[1].abs()
                        + l.meridional.friction * slip.abs()
                        + l.meridional.reaction[s] * velocity[s].abs());
                if residual.abs() > 1e-10 * scale {
                    return Err("common axial momentum residual failed".into());
                }
            }
            friction_heat += dt * l.meridional.friction * slip.powi(2);
            report.neutral_thermal_force_work_j += dt * l.meridional.force[1] * slip;
        }
        for s in 0..2 {
            let axial = axial_endpoint
                .as_ref()
                .map_or(cells[i].neutrals[s].velocity_m_s[2], |v| v[i][s]);
            let q = dt
                * l.meridional.reaction[s]
                * (endpoint[i][1 + 2 * s].powi(2)
                    + (endpoint[i][2 + 2 * s] - endpoint[i][0]).powi(2)
                    + axial.powi(2));
            heat[i][1] += 0.5 * q;
            heat[i][2 + s] += 0.5 * q;
            report.balanced_reaction_heat_j[s] += q;
            report.balanced_reaction_constraint_impulse_kg_m_s[0] -=
                dt * l.meridional.reaction[s] * endpoint[i][1 + 2 * s];
            report.balanced_reaction_constraint_impulse_kg_m_s[1] -=
                dt * l.meridional.reaction[s] * axial;
        }
        let h = friction_heat * MASSES[1] / (MASSES[0] + MASSES[1]);
        heat[i][2] += h;
        heat[i][3] += friction_heat - h;
        report.hd_meridional_heat_j[0] += h;
        report.hd_meridional_heat_j[1] += friction_heat - h;
    }
    // Legacy passive parallel port: actual pair friction is allocated from its
    // lab-frame parallel drifts, independently of perpendicular endpoints.
    let mut parallel_half = |i: usize, current: f64, h: f64, area: f64| -> Result<(), String> {
        let response = coefficients[i]
            .material
            .evaluate([0., 0., current / (area * sigma[i])])
            .map_err(str::to_owned)?;
        let velocities = [
            response.electron_drift_m_s[2],
            response.ion_drift_m_s[2],
            0.,
            0.,
        ];
        let mut diss = [0.; 5];
        for (p, (s, t)) in PAIRS.into_iter().enumerate() {
            diss[p] = dt * area * h * locals[i].pairs[p] * (velocities[s] - velocities[t]).powi(2);
        }
        report.parallel_heat_j += diss.iter().sum::<f64>();
        for pair in 0..5 {
            report.cell_dissipation[i].parallel_pair_heat_j[pair] += diss[pair];
        }
        let mut parallel_pairs = [0.; 5];
        allocate(&mut heat[i], &mut parallel_pairs, diss, cells[i].ion_mass());
        Ok(())
    };
    for &(a, b, g) in &axial {
        let q = g * (x[a] - x[b]);
        let area = 2. * PI * grid.centers[a][0] * grid.dr;
        parallel_half(a, q, grid.dz / 2., area)?;
        parallel_half(b, q, grid.dz / 2., area)?;
    }
    for &(i, q, h, area) in &tips {
        parallel_half(i, q, h, area)?;
        report.boundary_energy_j += dt * (-q * x[i] + q * q * h / (area * sigma[i]));
    }
    if let Some(angular) = angular {
        for &(i, j, s, g) in &angular.edges {
            let q = dt
                * g
                * (x[electrical_nodes + 2 * i + s] - x[electrical_nodes + 2 * j + s]).powi(2);
            heat[i][s + 2] += 0.5 * q;
            heat[j][s + 2] += 0.5 * q;
            report.angular_viscous_heat_j[s] += q;
        }
        for &(i, g) in &angular.hd {
            let q =
                dt * g * (x[electrical_nodes + 2 * i] - x[electrical_nodes + 2 * i + 1]).powi(2);
            let h = q * MASSES[1] / (MASSES[0] + MASSES[1]);
            heat[i][2] += h;
            heat[i][3] += q - h;
            report.hd_angular_heat_j[0] += h;
            report.hd_angular_heat_j[1] += q - h;
        }
        for &(i, s, g, fraction) in &angular.walls {
            let omega = x[electrical_nodes + 2 * i + s];
            let q = dt * g * omega * omega;
            heat[i][s + 2] += fraction * q;
            report.angular_viscous_heat_j[s] += fraction * q;
            report.angular_wall_loss_j += (1. - fraction) * q;
            report.angular_wall_momentum_outflow_kg_m2_s += dt * g * omega;
            angular_cancellation += (dt * g * omega).abs();
        }
    }
    for i in 0..n {
        for s in 0..4 {
            report.heat_j[s] += heat[i][s];
        }
        report.max_cell_current_residual_a = report
            .max_cell_current_residual_a
            .max((continuity[i] - injection[i]).abs());
    }
    report.max_junction_current_residual_a = continuity[n..electrical_nodes]
        .iter()
        .fold(0f64, |m, v| m.max(v.abs()));
    check_continuity(
        &continuity[..electrical_nodes],
        &injection[..electrical_nodes],
        &cancellation_scale[..electrical_nodes],
        physical_flux_scale,
        tol,
    )?;
    report.energy_residual_j = report.kinetic_change_j
        + report.heat_j.iter().sum::<f64>()
        + report.numerical_damping_j
        + report.angular_wall_loss_j
        - report.boundary_energy_j
        - report.neutral_thermal_force_work_j;
    report.angular_momentum_residual_kg_m2_s = report.angular_momentum_change_kg_m2_s
        + report.angular_wall_momentum_outflow_kg_m2_s
        - dt * report.torque_nm;
    let torque_scale = report.angular_momentum_change_kg_m2_s.abs()
        + report.angular_wall_momentum_outflow_kg_m2_s.abs()
        + (dt * report.torque_nm).abs();
    // Bound arithmetic cancellation using actual operands, not net torque.
    // Four operations per inertial contribution, up to sixteen per port-current
    // torque and four per wall contribution, including their summations.
    let operations = 12 * n
        + 16 * locals.iter().map(|l| l.ports.len()).sum::<usize>()
        + 4 * angular.map_or(0, |op| op.walls.len())
        + 4;
    report.angular_momentum_roundoff_bound_kg_m2_s =
        angular_roundoff_bound(angular_cancellation, operations)?;
    if angular.is_some() {
        check_angular_balance(
            report.angular_momentum_residual_kg_m2_s,
            torque_scale,
            report.angular_momentum_roundoff_bound_kg_m2_s,
            report.angular_momentum_solve_error_bound_kg_m2_s,
        )?;
    }
    let energy_scale = report.kinetic_change_j.abs()
        + report.heat_j.iter().sum::<f64>()
        + report.numerical_damping_j
        + report.boundary_energy_j.abs()
        + report.angular_wall_loss_j
        + report.neutral_thermal_force_work_j.abs();
    if !relative.is_finite()
        || relative > tol
        || !report.energy_residual_j.is_finite()
        || report.energy_residual_j.abs() > 1e-7 * energy_scale.max(f64::MIN_POSITIVE)
    {
        return Err("shared dynamic-grid energy/residual gate failed".into());
    }
    report.cell_physical_heat_j = heat.clone();
    Ok(Step {
        report,
        initial: cells.to_vec(),
        endpoint,
        axial_endpoint,
        heat_j_m3: heat
            .into_iter()
            .enumerate()
            .map(|(i, energy)| energy.map(|joules| joules / grid.volume(i)))
            .collect(),
    })
}
fn angular_roundoff_bound(cancellation: f64, operations: usize) -> Result<f64, String> {
    let accumulated = operations as f64 * f64::EPSILON;
    if !cancellation.is_finite() || cancellation < 0. || accumulated >= 1. {
        return Err("unrepresentable angular roundoff bound".into());
    }
    Ok(accumulated / (1. - accumulated) * cancellation)
}
fn check_angular_balance(
    residual: f64,
    scale: f64,
    roundoff: f64,
    solve_error: f64,
) -> Result<(), String> {
    let allowed = 1e-7 * scale + roundoff + solve_error;
    if !residual.is_finite() || !allowed.is_finite() || residual.abs() > allowed {
        return Err(format!(
            "coupled angular momentum balance failed: residual={residual:.17e}, net_scale={scale:.17e}, roundoff_bound={roundoff:.17e}, solve_error_bound={solve_error:.17e}, allowed={allowed:.17e}"
        ));
    }
    Ok(())
}
// The second term bounds floating-point cancellation in reconstructed species
// currents/potential drops; it is not a current or tolerance floor.
fn check_continuity(
    actual: &[f64],
    injection: &[f64],
    cancellation: &[f64],
    flux_scale: f64,
    tol: f64,
) -> Result<(), String> {
    for (node, ((actual, rhs), roundoff)) in
        actual.iter().zip(injection).zip(cancellation).enumerate()
    {
        let allowed = tol * flux_scale + 256. * f64::EPSILON * (roundoff + rhs.abs());
        if !actual.is_finite() || !allowed.is_finite() || (actual - rhs).abs() > allowed {
            return Err(format!(
                "reconstructed dynamic-grid current continuity failed: node={node}, residual_A={:.17e}, allowed_A={allowed:.17e}, physical_flux_A={flux_scale:.17e}, cancellation_A={roundoff:.17e}, injection_A={rhs:.17e}",
                (actual - rhs).abs()
            ));
        }
    }
    Ok(())
}
impl Step {
    /// Physical endpoint dissipation allocated to e, ion, H, D in J/m³.
    pub fn cell_heat_j_m3(&self) -> &[[f64; 4]] {
        &self.heat_j_m3
    }
    pub fn apply(&self, cells: &mut [Cell]) -> Result<(), String> {
        if cells != self.initial.as_slice() {
            return Err("shared dynamic endpoint initial state changed".into());
        }
        let mut next = self.initial.clone();
        for (i, cell) in next.iter_mut().enumerate() {
            let v = self.endpoint[i];
            let heat = self.heat_j_m3[i];
            let ne = cell.electron_density_m3;
            cell.ion_azimuthal_velocity_m_s = v[0];
            cell.electron_temperature_ev += heat[0] / (1.5 * ne * EV_J);
            cell.ion_temperature_ev += heat[1] / (1.5 * ne * EV_J);
            for s in 0..2 {
                cell.neutrals[s].velocity_m_s[..2].copy_from_slice(&v[1 + 2 * s..3 + 2 * s]);
                if let Some(axial) = &self.axial_endpoint {
                    cell.neutrals[s].velocity_m_s[2] = axial[i][s];
                }
                cell.neutrals[s].temperature_ev +=
                    heat[s + 2] / (1.5 * cell.neutrals[s].number_density_m3 * EV_J);
            }
            cell.validate()?;
        }
        cells.copy_from_slice(&next);
        Ok(())
    }
}
pub fn advance(
    grid: &Grid,
    cells: &mut [Cell],
    coefficients: &[Coefficients],
    dt: f64,
    current_a: f64,
    tol: f64,
) -> Result<Report, String> {
    let step = solve(grid, cells, coefficients, dt, current_a, tol)?;
    step.apply(cells)?;
    Ok(step.report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{discharge::Geometry, discharge_material::Input};

    fn assert_norm_close(actual: f64, expected: f64) {
        assert!(actual.is_finite(), "non-finite norm: {actual}");
        let tolerance = (8. * f64::EPSILON * expected.abs()).max(2. * f64::from_bits(1));
        assert!(
            (actual - expected).abs() <= tolerance,
            "norm={actual:e}, expected={expected:e}, tolerance={tolerance:e}"
        );
    }

    #[test]
    fn split_preserves_each_pairs_heat() {
        for (p, (s, t)) in PAIRS.into_iter().enumerate() {
            let mut diss = [0.; 5];
            diss[p] = 1.;
            let mut shares = [[0.; 4]; 2];
            for (mode, heat) in shares.iter_mut().enumerate() {
                let mut pair_heat = [0.; 5];
                allocate_with_split(heat, &mut pair_heat, diss, 1.5 * MASSES[0], mode == 1);
                assert_eq!(pair_heat, diss);
                assert_eq!(heat[s] + heat[t], 1.);
            }
            if s == 1 {
                assert_eq!(shares[0][s], 0.5);
                let neutral_mass = MASSES[t - 2];
                assert_eq!(
                    shares[1][s],
                    neutral_mass / (1.5 * MASSES[0] + neutral_mass)
                );
            } else {
                assert_eq!(shares[0], shares[1]);
            }
        }
    }
    #[test]
    fn stable_scaled_norm_empty_and_zeros() {
        assert_eq!(stable_scaled_norm(std::iter::empty::<f64>()), 0.);
        assert_eq!(stable_scaled_norm([0., -0., 0.].into_iter()), 0.);
    }

    #[test]
    fn stable_scaled_norm_mixed_signed_finite_values() {
        assert_norm_close(stable_scaled_norm([3., -4., 12., 0.].into_iter()), 13.);
    }

    #[test]
    fn stable_scaled_norm_extreme_finite_values() {
        for values in [[3e307, -4e307], [f64::MAX, 0.]] {
            let expected = values.into_iter().fold(0f64, f64::hypot);
            assert_norm_close(stable_scaled_norm(values.into_iter()), expected);
        }
    }

    #[test]
    fn stable_scaled_norm_subnormal_values_and_mixed_scales() {
        let smallest = f64::from_bits(1);
        for values in [
            [smallest, 0., 0.],
            [3. * smallest, -4. * smallest, 0.],
            [1e-310, -2e-310, 3e-310],
            [smallest, -1., 1e300],
        ] {
            let expected = values.into_iter().fold(0f64, f64::hypot);
            let actual = stable_scaled_norm(values.into_iter());
            assert!(actual > 0., "nonzero inputs must have a positive norm");
            assert_norm_close(actual, expected);
        }
    }

    #[test]
    fn stable_scaled_norm_precomputed_weighting_matches_hypot_fold() {
        let smallest = f64::from_bits(1);
        for (residuals, diagonal) in [
            ([3., -8., 12.], [1., 4., 9.]),
            ([smallest, -2. * smallest, 0.], [smallest, smallest, 1.]),
            ([f64::MAX, -f64::MAX / 2., 0.], [f64::MAX, f64::MAX, 1.]),
            (
                [smallest.sqrt(), -f64::MAX.sqrt(), 3.],
                [smallest, f64::MAX, 4.],
            ),
        ] {
            let inverse_sqrt = diagonal.map(|d| 1. / d.sqrt());
            let expected = residuals
                .iter()
                .zip(diagonal)
                .fold(0f64, |n, (v, d)| n.hypot(v / d.sqrt()));
            let actual =
                stable_scaled_norm(residuals.into_iter().zip(inverse_sqrt).map(|(v, w)| v * w));
            assert!(actual > 0.);
            assert_norm_close(actual, expected);
        }
    }

    #[test]
    fn stable_scaled_norm_nan_propagates_even_with_infinity() {
        for values in [
            [f64::NAN, 1.],
            [f64::NAN, f64::INFINITY],
            [f64::INFINITY, f64::NAN],
            [f64::NAN, f64::NEG_INFINITY],
            [f64::NEG_INFINITY, f64::NAN],
        ] {
            assert!(stable_scaled_norm(values.into_iter()).is_nan());
        }
    }

    #[test]
    fn stable_scaled_norm_infinity_is_positive_and_nonzero() {
        for values in [
            [f64::INFINITY, 0.],
            [0., f64::NEG_INFINITY],
            [f64::NEG_INFINITY, f64::INFINITY],
        ] {
            assert_eq!(stable_scaled_norm(values.into_iter()), f64::INFINITY);
        }
    }

    fn coefficients(cell: &Cell, b: f64) -> Coefficients {
        let ne = cell.electron_density_m3;
        let nn = cell.neutral_density();
        let material = Input {
            electron_density_m3: ne,
            ion_mass_kg: cell.ion_mass(),
            magnetic_field_t: b,
            nu_en_s: 2e7,
            nu_in_s: 3e6,
            nu_ei_s: 5e6,
        };
        Coefficients {
            material,
            conductivity: material.evaluate([0.; 3]).unwrap().conductivity,
            electron_neutral_rate_m3_s: 2e7 / nn,
            electron_rate_kernel_coverage: 1.,
            electron_rate_support_ev: [0., 100.],
            charge_exchange_frequency_s: [0.; 2],
            ion_neutral_momentum_frequency_s: [1e6, 2e6],
            debye_length_m: 1e-5,
            coulomb_logarithm: 10.,
            ambipolar_diffusion_m2_s: [0.; 2],
            electron_thermal_conductivity_w_m_k: [0.; 2],
        }
    }
    fn fixture(mask: bool, b: f64) -> (Grid, Vec<Cell>, Vec<Coefficients>) {
        let geometry = Geometry {
            radius: 1.,
            length: 1.,
            cathode_radius: if mask { 0.25 } else { 0. },
            cathode_length: if mask { 0.5 } else { 0. },
        };
        let grid = Grid::new(geometry, 8, 8).unwrap();
        let mut cell = Cell::published_cold();
        cell.electron_density_m3 = 1e19;
        let cells = vec![cell; grid.centers.len()];
        let coeff = cells.iter().map(|c| coefficients(c, b)).collect();
        (grid, cells, coeff)
    }
    fn inventory(grid: &Grid, cells: &[Cell]) -> f64 {
        cells
            .iter()
            .enumerate()
            .map(|(i, c)| {
                let thermal = 1.5
                    * EV_J
                    * (c.electron_density_m3 * (c.electron_temperature_ev + c.ion_temperature_ev)
                        + c.neutrals
                            .iter()
                            .map(|s| s.number_density_m3 * s.temperature_ev)
                            .sum::<f64>());
                let kinetic = 0.5
                    * c.electron_density_m3
                    * c.ion_mass()
                    * c.ion_azimuthal_velocity_m_s.powi(2)
                    + c.neutrals
                        .iter()
                        .zip(MASSES)
                        .map(|(s, m)| {
                            0.5 * m
                                * s.number_density_m3
                                * s.velocity_m_s.iter().map(|v| v * v).sum::<f64>()
                        })
                        .sum::<f64>();
                grid.volume(i) * (thermal + kinetic)
            })
            .sum()
    }
    fn stored_energy(grid: &Grid, before: &[Cell], after: &[Cell], report: &Report) {
        let delta = inventory(grid, after) - inventory(grid, before);
        let defect = delta + report.numerical_damping_j - report.boundary_energy_j;
        let scale = inventory(grid, before).abs() + inventory(grid, after).abs();
        assert!(
            defect.abs() < 1e-12 * scale,
            "stored defect={defect:e}, report={report:?}"
        );
        let stored_heat = delta - report.kinetic_change_j;
        assert!((stored_heat - report.heat_j.iter().sum::<f64>()).abs() < 1e-12 * scale);
    }
    fn energy(r: &Report) {
        let total =
            r.boundary_energy_j.abs() + r.heat_j.iter().sum::<f64>() + r.numerical_damping_j;
        assert_eq!(r.cell_physical_heat_j.len(), r.cell_dissipation.len());
        for fluid in 0..4 {
            let sum: f64 = r.cell_physical_heat_j.iter().map(|q| q[fluid]).sum();
            assert!((sum - r.heat_j[fluid]).abs() < 1e-12 * total.max(1e-100));
            assert!(r.cell_physical_heat_j.iter().all(|q| q[fluid] >= 0.));
        }
        for pair in 0..5 {
            let sum: f64 = r
                .cell_dissipation
                .iter()
                .map(|c| c.perpendicular_pair_heat_j[pair])
                .sum();
            assert!((sum - r.pair_heat_j[pair]).abs() < 1e-12 * total.max(1e-100));
        }
        let parallel: f64 = r
            .cell_dissipation
            .iter()
            .flat_map(|c| c.parallel_pair_heat_j)
            .sum();
        let damping: f64 = r
            .cell_dissipation
            .iter()
            .map(|c| c.numerical_damping_j)
            .sum();
        assert!((parallel - r.parallel_heat_j).abs() < 1e-12 * total.max(1e-100));
        assert!((damping - r.numerical_damping_j).abs() < 1e-12 * total.max(1e-100));
        let scale = r.boundary_energy_j.abs()
            + r.kinetic_change_j.abs()
            + r.heat_j.iter().sum::<f64>()
            + r.numerical_damping_j;
        assert!(
            r.energy_residual_j.abs() < 2e-8 * scale.max(1e-100),
            "{r:?}"
        );
        assert!(
            (r.heat_j.iter().sum::<f64>() - r.pair_heat_j.iter().sum::<f64>() - r.parallel_heat_j)
                .abs()
                < 1e-12 * scale.max(1e-100)
        );
        assert!(r.heat_j.iter().all(|h| *h >= 0.));
    }
    #[test]
    fn angular_gate_accepts_operand_roundoff_but_rejects_resolved_defects() {
        let scale = 3.928195881636839e-49;
        let cancellation = 4.649955824635542e-35;
        let bound = angular_roundoff_bound(cancellation, 32_000).unwrap();
        assert!(check_angular_balance(-5.644562737672234e-51, scale, bound, 0.).is_ok());
        assert!(check_angular_balance(2. * bound, scale, bound, 0.).is_err());
        assert!(check_angular_balance(1e-100, 0., 0., 0.).is_err());
        assert!(check_angular_balance(f64::NAN, scale, bound, 0.).is_err());
    }
    #[test]
    fn reconstructed_continuity_gate_has_no_absolute_floor() {
        // A global relative-L2 solve can pass while a physical node fails.
        assert!(1.006e-7 < 1e-10 * 10000.);
        assert!(check_continuity(&[1e-30], &[0.], &[0.], 0., 1e-10).is_err());
        assert!(check_continuity(&[0.], &[0.], &[f64::INFINITY], 0., 1e-10).is_err());
        assert!(check_continuity(&[1e-8], &[0.], &[1.], 1., 1e-10).is_err());
        assert!(check_continuity(&[1e-12], &[0.], &[1.], 1., 1e-10).is_ok());
        // Explicit cancellation of two large species currents may be bounded
        // by roundoff even when the physical net flux is exactly zero.
        assert!(check_continuity(&[1e-8], &[0.], &[1e6], 0., 1e-10).is_ok());
    }
    #[test]
    fn local_shared_mass_electric_adjoint_and_magnetic_skew() {
        let (grid, cells, c) = fixture(false, 0.5);
        let i = 1;
        let dt = 1e-7;
        let ports = vec![
            Port {
                node: Some(1),
                area: 0.7,
                h: 0.05,
                s: 1.3,
                normal: -1.,
            },
            Port {
                node: None,
                area: 0.9,
                h: 0.05,
                s: 1.,
                normal: 1.,
            },
        ];
        let l = local(
            &grid,
            i,
            &cells[i],
            &c[i],
            ports,
            dt,
            None,
            Meridional::default(),
        )
        .unwrap();
        assert_eq!(
            l.mass[0],
            cells[i].electron_density_m3 * cells[i].ion_mass() * grid.volume(i)
        );
        assert_eq!(
            l.mass[1],
            cells[i].neutrals[0].number_density_m3 * MASSES[0] * grid.volume(i)
        );
        let v: Vec<_> = (0..l.zero.len()).map(|i| i as f64 - 3.).collect();
        let drops = [2., -0.3];
        let mut electrical_force = vec![0.; v.len()];
        let mut work = 0.;
        for (h, p) in l.ports.iter().enumerate() {
            let cv = cvector(v.len(), h, *p, l.q);
            work += drops[h] * dot(&cv, &v);
            for j in 0..v.len() {
                electrical_force[j] += cv[j] * drops[h];
            }
        }
        assert!((dot(&v, &electrical_force) - work).abs() < 1e-12 * work.abs());
        let mut magnetic = vec![vec![0.; v.len()]; v.len()];
        for (h, p) in l.ports.iter().enumerate() {
            let map = mapped(h, p.s);
            for (species, sign) in [(0, 1.), (1, -1.)] {
                let (r, x) = map[species][0];
                let (t, y) = map[species][1];
                let k = p.area * p.h * sign * l.q * l.b * x * y;
                magnetic[r][t] += k;
                magnetic[t][r] -= k;
            }
        }
        let mv: Vec<_> = magnetic.iter().map(|r| dot(r, &v)).collect();
        assert!(dot(&v, &mv).abs() < 1e-12 * norm(&v) * norm(&mv));
        for h in 0..l.ports.len() {
            for k in 0..l.ports.len() {
                assert!((l.schur[h][k] - l.schur[k][h]).abs() < 1e-12 * l.schur[h][h].abs());
            }
        }
    }
    #[test]
    fn masked_current_power_continuity_and_shared_angular_momentum() {
        for b in [-0.5, 0., 0.5] {
            let (grid, mut cells, c) = fixture(true, b);
            let step = solve(&grid, &cells, &c, 1e-7, 760., 1e-11).unwrap();
            let r = &step.report;
            energy(r);
            assert!(r.relative_residual <= 1e-11);
            assert!(r.max_cell_current_residual_a < 1e-6);
            assert!(r.max_junction_current_residual_a < 1e-6);
            assert!((r.cathode_current_a - 760.).abs() < 1e-10);
            assert!((r.anode_current_a + 760.).abs() < 1e-6);
            assert!(
                r.angular_momentum_residual_kg_m2_s.abs()
                    < 1e-8 * (r.angular_momentum_change_kg_m2_s.abs() + 1e-100)
            );
            let before = cells.clone();
            step.apply(&mut cells).unwrap();
            stored_energy(&grid, &before, &cells, &step.report);
            assert!(step.apply(&mut cells).is_err());
        }
    }
    #[test]
    fn passive_slip_zero_current_and_transactional_errors() {
        let (grid, mut cells, mut c) = fixture(false, 0.5);
        for (i, cell) in cells.iter_mut().enumerate() {
            cell.ion_azimuthal_velocity_m_s = 100. + i as f64;
            cell.neutrals[0].velocity_m_s = [20., -30., 7.];
            cell.neutrals[1].velocity_m_s = [-10., 10., 8.];
            c[i] = coefficients(cell, 0.5);
        }
        let initial = cells.clone();
        let r = advance(&grid, &mut cells, &c, 1e-7, 0., 1e-11).unwrap();
        energy(&r);
        stored_energy(&grid, &initial, &cells, &r);
        assert_eq!(r.boundary_energy_j, 0.);
        assert!(r.kinetic_change_j < 0.);
        assert_eq!(cells[0].neutrals[0].velocity_m_s[2], 7.);
        let mut bad = c.clone();
        bad[0].material.nu_in_s *= 2.;
        let before = cells.clone();
        assert!(advance(&grid, &mut cells, &bad, 1e-7, 0., 1e-11).is_err());
        assert_eq!(cells, before);
        assert!(solve(&grid, &initial, &c, 0., 0., 1e-11).is_err());
    }
    #[test]
    fn published_mask_and_heterogeneous_coefficients() {
        let grid = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let cells = vec![Cell::published_cold(); grid.centers.len()];
        let mut c: Vec<_> = cells.iter().map(|cell| coefficients(cell, 0.5)).collect();
        for (i, c) in c.iter_mut().enumerate() {
            c.material.nu_ei_s *= 1. + i as f64 / cells.len() as f64;
        }
        let step = solve(&grid, &cells, &c, 1e-7, 760., 1e-10).unwrap();
        energy(&step.report);
        assert!(step.report.schur_relative_asymmetry < 1e-12);
    }
}
