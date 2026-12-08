//! Common-endpoint backward Euler for four temperatures with frozen populations.
//! Physical coefficients are refreshed by the outer nonlinear iteration. Sources
//! are signed W/m³, applied once against unchanged stage-input temperatures.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_exchange::{Input, Species},
    discharge_ion_heat, discharge_neutral_diffusion, discharge_sources,
    discharge_state::{Cell, EV_J, KB, MASSES},
    discharge_transport::{self, Boundary, WallKind},
};
use std::f64::consts::PI;

/// A failed candidate is retryable only at a known numerical failure origin.
/// Invalid inputs and unsupported physical coefficients remain domain errors.
#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    Domain(String),
    NumericalNonconvergence,
    NonpositiveTrialEndpoint,
}
impl From<String> for Error {
    fn from(message: String) -> Self {
        Self::Domain(message)
    }
}
impl From<&str> for Error {
    fn from(message: &str) -> Self {
        Self::Domain(message.into())
    }
}
impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Domain(message) => f.write_str(message),
            Self::NumericalNonconvergence => {
                f.write_str("coupled thermal numerical solve did not converge")
            }
            Self::NonpositiveTrialEndpoint => f.write_str("nonpositive coupled thermal endpoint"),
        }
    }
}
impl std::error::Error for Error {}

#[derive(Debug)]
pub struct Solution {
    /// Electron, ion, H, D; kBT in eV.
    pub temperatures_ev: Vec<[f64; 4]>,
    pub energy_change_j: [f64; 4],
    pub source_energy_j: [f64; 4],
    /// Positive energy leaving the gas through walls, by species.
    pub boundary_outflow_j: [f64; 4],
    pub exchange_energy_j: [f64; 4],
    pub energy_balance_residual_j: f64,
    /// True correction-system residual divided by the chosen RHS norm.
    /// Exactly zero forcing reports zero.
    pub relative_residual: f64,
    pub iterations: usize,
}
#[derive(Clone, Copy)]
struct Edge {
    a: usize,
    b: usize,
    g: f64,
    local: bool,
}
#[derive(Clone, Copy)]
struct Wall {
    node: usize,
    g: f64,
    temperature: f64,
    heating_only: bool,
}
struct System {
    capacity: Vec<f64>,
    initial: Vec<f64>,
    edges: Vec<Edge>,
    walls: Vec<Wall>,
}
fn temperatures(c: &Cell) -> [f64; 4] {
    [
        c.electron_temperature_ev,
        c.ion_temperature_ev,
        c.neutrals[0].temperature_ev,
        c.neutrals[1].temperature_ev,
    ]
}
fn harmonic(a: f64, b: f64) -> f64 {
    if a == 0. || b == 0. {
        0.
    } else {
        2. * a.min(b) / (1. + a.min(b) / a.max(b))
    }
}
fn wall_conductance(b: Boundary) -> f64 {
    if b.conductivity == 0. || b.transfer == 0. {
        0.
    } else {
        b.area_m2 / (b.half_width_m / b.conductivity + 1. / b.transfer)
    }
}
fn build(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    lambda: Option<&[[f64; 2]]>,
) -> Result<System, String> {
    let n = g.centers.len();
    if n == 0 || old.len() != n || endpoint.len() != n || plasma.len() != n {
        return Err("thermal grid/state/coefficient size mismatch".into());
    }
    if let Some(l) = lambda {
        if l.len() != n || l.iter().flatten().any(|v| !v.is_finite() || *v <= 0.) {
            return Err("thermal wall mean free paths must be finite positive".into());
        }
    }
    let mut sys = System {
        capacity: Vec::with_capacity(4 * n),
        initial: Vec::with_capacity(4 * n),
        edges: Vec::new(),
        walls: Vec::new(),
    };
    let mut radial = vec![[0.; 4]; n];
    let mut axial = radial.clone();
    for i in 0..n {
        old[i].validate()?;
        endpoint[i].validate()?;
        let c = &endpoint[i];
        let density = [
            c.electron_density_m3,
            c.electron_density_m3,
            c.neutrals[0].number_density_m3,
            c.neutrals[1].number_density_m3,
        ];
        if c.electron_density_m3 != old[i].electron_density_m3
            || c.ion_h_fraction != old[i].ion_h_fraction
            || (0..2)
                .any(|s| c.neutrals[s].number_density_m3 != old[i].neutrals[s].number_density_m3)
        {
            return Err("thermal stage requires unchanged populations".into());
        }
        sys.capacity
            .extend(density.map(|v| 1.5 * v * EV_J * g.volume(i)));
        sys.initial.extend(temperatures(&old[i]));
        for (a, b, k) in discharge_sources::validated_thermal_pairs(c, &plasma[i])? {
            sys.edges.push(Edge {
                a: 4 * i + a,
                b: 4 * i + b,
                g: k * EV_J * g.volume(i),
                local: true,
            });
        }
        let species = std::array::from_fn(|s| Species {
            number_density_m3: c.neutrals[s].number_density_m3,
            mass_kg: MASSES[s],
            velocity_m_s: c.neutrals[s].velocity_m_s,
            thermal_energy_j: c.neutrals[s].temperature_ev * EV_J,
        });
        let mixture = c
            .neutrals
            .iter()
            .map(|s| s.number_density_m3 * s.temperature_ev)
            .sum::<f64>()
            / c.neutral_density()
            * EV_J
            / KB;
        let pair = Input::from_bruno(species, mixture)?;
        sys.edges.push(Edge {
            a: 4 * i + 2,
            b: 4 * i + 3,
            g: pair.thermal_conductance_m3_s * EV_J * g.volume(i),
            local: true,
        });
        let ion = discharge_ion_heat::coefficients(c, &plasma[i])?;
        let neutral = discharge_neutral_diffusion::coefficients(c)?;
        radial[i][0] = plasma[i].electron_thermal_conductivity_w_m_k[1] * EV_J / KB;
        axial[i][0] = plasma[i].electron_thermal_conductivity_w_m_k[0] * EV_J / KB;
        radial[i][1] = ion.conductivity_w_m_k[1] * EV_J / KB;
        axial[i][1] = ion.conductivity_w_m_k[0] * EV_J / KB;
        for s in 0..2 {
            let factor = lambda.map_or(1., |l| 1. / (1. + l[i][s] / g.geometry.radius));
            radial[i][s + 2] = neutral.conductivity_w_m_k[s] * factor * EV_J / KB;
            axial[i][s + 2] = radial[i][s + 2];
        }
    }
    // Same finite-volume harmonic face conductance as discharge_transport.
    for z in 0..g.nz {
        for r in 0..g.nr {
            let Some(i) = g.index(r, z) else { continue };
            let inner = r as f64 * g.dr;
            let outer = inner + g.dr;
            for (neighbor, coefficient, area_over_width) in [
                (
                    if r + 1 < g.nr {
                        g.index(r + 1, z)
                    } else {
                        None
                    },
                    &radial,
                    2. * PI * outer * g.dz / g.dr,
                ),
                (
                    if z + 1 < g.nz {
                        g.index(r, z + 1)
                    } else {
                        None
                    },
                    &axial,
                    PI * (outer * outer - inner * inner) / g.dz,
                ),
            ] {
                if let Some(j) = neighbor {
                    for s in 0..4 {
                        sys.edges.push(Edge {
                            a: 4 * i + s,
                            b: 4 * j + s,
                            g: harmonic(coefficient[i][s], coefficient[j][s]) * area_over_width,
                            local: false,
                        });
                    }
                }
            }
        }
    }
    for w in discharge_transport::wall_faces(g) {
        let i = w.cell;
        let c = &endpoint[i];
        // Cathode side is a radial face, like the outer sidewall.
        let k = if matches!(w.kind, WallKind::Sidewall | WallKind::CathodeSide) {
            radial[i]
        } else {
            axial[i]
        };
        let cs = (EV_J * c.electron_temperature_ev / plasma[i].material.ion_mass_kg).sqrt();
        let b = Boundary {
            cell: i,
            area_m2: w.area_m2,
            half_width_m: w.half_width_m,
            conductivity: k[0],
            transfer: 7. * c.electron_density_m3 * cs * EV_J,
            reservoir: 0.,
        };
        sys.walls.push(Wall {
            node: 4 * i,
            g: wall_conductance(b),
            temperature: 0.,
            heating_only: false,
        });
        if let Some(l) = lambda {
            for s in 0..2 {
                let accommodation = [0.12, 0.22][s];
                let jump = (2. - accommodation) / accommodation * 1.875 * l[i][s];
                let tip = w.kind == WallKind::CathodeTip;
                let b = Boundary {
                    conductivity: k[s + 2],
                    transfer: k[s + 2] / jump,
                    reservoir: if tip { 1200. } else { 300. } * KB / EV_J,
                    ..b
                };
                sys.walls.push(Wall {
                    node: 4 * i + s + 2,
                    g: wall_conductance(b),
                    temperature: b.reservoir,
                    heating_only: tip,
                });
            }
        }
    }
    if sys.capacity.iter().any(|v| !v.is_finite() || *v <= 0.)
        || sys.edges.iter().any(|e| !e.g.is_finite() || e.g < 0.)
        || sys.walls.iter().any(|w| !w.g.is_finite() || w.g < 0.)
    {
        return Err("unrepresentable thermal conductance/capacity".into());
    }
    Ok(sys)
}
fn norm(a: &[f64]) -> f64 {
    let scale = a.iter().fold(0_f64, |m, x| m.max(x.abs()));
    if scale == 0. {
        0.
    } else {
        scale * a.iter().map(|x| (x / scale).powi(2)).sum::<f64>().sqrt()
    }
}
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(a, b)| a * b).sum()
}
fn linear(
    sys: &System,
    source: &[f64],
    loss: &[f64],
    dt: f64,
    active: &[bool],
    tol: f64,
) -> Result<(Vec<f64>, usize, f64), Error> {
    let mut diagonal: Vec<_> = sys
        .capacity
        .iter()
        .zip(loss)
        .map(|(c, l)| c + dt * l)
        .collect();
    // Assemble the increment forcing from initial fluxes, without subtracting
    // full energy vectors (which would erase small, representable heating).
    let mut rhs: Vec<_> = source
        .iter()
        .zip(loss)
        .zip(&sys.initial)
        .map(|((q, l), t)| q - l * t)
        .collect();
    for e in &sys.edges {
        diagonal[e.a] += dt * e.g;
        diagonal[e.b] += dt * e.g;
        let q = e.g * (sys.initial[e.a] - sys.initial[e.b]);
        rhs[e.a] -= q;
        rhs[e.b] += q;
    }
    for (w, on) in sys.walls.iter().zip(active) {
        if *on {
            diagonal[w.node] += dt * w.g;
            rhs[w.node] -= w.g * (sys.initial[w.node] - w.temperature);
        }
    }
    for q in &mut rhs {
        *q *= dt;
    }
    // Old-field coordinates resolve tiny increments; mean coordinates keep
    // stiff internal exchange out of the RHS and preserve the conserved mode.
    // Choose once before CG: both coordinates represent the same equation.
    let total_capacity: f64 = sys.capacity.iter().sum();
    let mean = sys
        .capacity
        .iter()
        .zip(&sys.initial)
        .map(|(c, t)| c * t)
        .sum::<f64>()
        / total_capacity;
    let mut centered: Vec<_> = sys
        .capacity
        .iter()
        .zip(&sys.initial)
        .zip(source.iter().zip(loss))
        .map(|((c, t), (q, l))| c * (t - mean) + dt * (q - l * mean))
        .collect();
    for (w, on) in sys.walls.iter().zip(active) {
        if *on {
            centered[w.node] += dt * w.g * (w.temperature - mean);
        }
    }
    let old_norm = norm(&rhs);
    let mean_norm = norm(&centered);
    let use_mean = total_capacity.is_finite()
        && total_capacity > 0.
        && mean.is_finite()
        && mean_norm.is_finite()
        && centered.iter().all(|v| v.is_finite())
        && (rhs.iter().any(|v| !v.is_finite()) || !old_norm.is_finite() || mean_norm < old_norm);
    let reference = if use_mean {
        rhs = centered;
        vec![mean; sys.initial.len()]
    } else {
        sys.initial.clone()
    };
    let scale = norm(&rhs);
    if diagonal.iter().chain(&rhs).any(|v| !v.is_finite()) || !scale.is_finite() {
        return Err(Error::NumericalNonconvergence);
    }
    if scale == 0. {
        return Ok((reference, 0, 0.));
    }
    let multiply = |x: &[f64]| {
        let mut y: Vec<_> = sys
            .capacity
            .iter()
            .zip(loss)
            .zip(x)
            .map(|((c, l), t)| (c + dt * l) * t)
            .collect();
        for e in &sys.edges {
            let q = dt * e.g * (x[e.a] - x[e.b]);
            y[e.a] += q;
            y[e.b] -= q;
        }
        for (w, on) in sys.walls.iter().zip(active) {
            if *on {
                y[w.node] += dt * w.g * x[w.node];
            }
        }
        y
    };
    let mut x = vec![0.; rhs.len()];
    let mut residual = rhs.clone();
    let mut z: Vec<_> = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
    let mut p = z.clone();
    let mut rz = dot(&residual, &z);
    let mut iterations = 0;
    loop {
        if norm(&residual) <= tol * scale {
            residual = rhs.iter().zip(multiply(&x)).map(|(b, a)| b - a).collect();
            if norm(&residual) <= tol * scale {
                break;
            }
            z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
            p.clone_from(&z);
            rz = dot(&residual, &z);
        }
        if iterations >= 100.max(20 * x.len()) {
            return Err(Error::NumericalNonconvergence);
        }
        let ap = multiply(&p);
        let curvature = dot(&p, &ap);
        if !curvature.is_finite() || curvature <= 0. || !rz.is_finite() || rz <= 0. {
            return Err(Error::NumericalNonconvergence);
        }
        let alpha = rz / curvature;
        for i in 0..x.len() {
            x[i] += alpha * p[i];
            residual[i] -= alpha * ap[i];
        }
        z = residual.iter().zip(&diagonal).map(|(r, d)| r / d).collect();
        let next = dot(&residual, &z);
        let beta = next / rz;
        for i in 0..p.len() {
            p[i] = z[i] + beta * p[i];
        }
        rz = next;
        iterations += 1;
    }
    for (t, initial) in x.iter_mut().zip(&reference) {
        *t += initial;
    }
    if x.iter().any(|t| !t.is_finite()) {
        return Err(Error::NumericalNonconvergence);
    }
    if x.iter().any(|t| *t <= 0.) {
        return Err(Error::NonpositiveTrialEndpoint);
    }
    Ok((x, iterations, norm(&residual) / scale))
}
#[cfg(test)]
fn advance(sys: System, source: Vec<f64>, dt: f64, tol: f64) -> Result<Solution, Error> {
    let loss = vec![0.; sys.initial.len()];
    advance_linearized(sys, source, loss, dt, tol)
}
fn advance_linearized(
    sys: System,
    source: Vec<f64>,
    loss: Vec<f64>,
    dt: f64,
    tol: f64,
) -> Result<Solution, Error> {
    if !dt.is_finite()
        || dt < 0.
        || !tol.is_finite()
        || tol <= 0.
        || tol >= 1.
        || source.len() != sys.initial.len()
        || source.iter().any(|q| !q.is_finite())
        || loss.len() != sys.initial.len()
        || loss.iter().any(|g| !g.is_finite() || *g < 0.)
    {
        return Err("invalid coupled thermal timestep/tolerance/source".into());
    }
    let mut active: Vec<_> = sys
        .walls
        .iter()
        .map(|w| !w.heating_only || sys.initial[w.node] < w.temperature)
        .collect();
    let mut iterations = 0;
    for _ in 0..64 {
        let (x, count, relative_residual) = linear(&sys, &source, &loss, dt, &active, tol)?;
        iterations += count;
        let next: Vec<_> = sys
            .walls
            .iter()
            .map(|w| !w.heating_only || x[w.node] < w.temperature)
            .collect();
        if next != active {
            active = next;
            continue;
        }
        let mut energy_change_j = [0.; 4];
        let mut source_energy_j = [0.; 4];
        let mut boundary_outflow_j = [0.; 4];
        let mut exchange_energy_j = [0.; 4];
        for i in 0..x.len() {
            energy_change_j[i % 4] += sys.capacity[i] * (x[i] - sys.initial[i]);
            source_energy_j[i % 4] += dt * (source[i] - loss[i] * x[i]);
        }
        for (w, on) in sys.walls.iter().zip(&active) {
            if *on {
                boundary_outflow_j[w.node % 4] += dt * w.g * (x[w.node] - w.temperature);
            }
        }
        for e in sys.edges.iter().filter(|e| e.local) {
            let q = dt * e.g * (x[e.b] - x[e.a]);
            exchange_energy_j[e.a % 4] += q;
            exchange_energy_j[e.b % 4] -= q;
        }
        let energy_balance_residual_j = energy_change_j.iter().sum::<f64>()
            - source_energy_j.iter().sum::<f64>()
            + boundary_outflow_j.iter().sum::<f64>();
        return Ok(Solution {
            temperatures_ev: x
                .chunks_exact(4)
                .map(|t| [t[0], t[1], t[2], t[3]])
                .collect(),
            energy_change_j,
            source_energy_j,
            boundary_outflow_j,
            exchange_energy_j,
            energy_balance_residual_j,
            relative_residual,
            iterations,
        });
    }
    Err(Error::NumericalNonconvergence)
}
/// Freeze all coefficients at endpoint, but advance from old exactly once.
/// Chemistry/radiation enters as signed external power; this solver never
/// changes populations or creates heat to cancel an energy residual.
#[allow(clippy::too_many_arguments)]
pub fn solve(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    power_w_m3: &[[f64; 4]],
    dt: f64,
    wall_mean_free_paths_m: Option<&[[f64; 2]]>,
    tol: f64,
) -> Result<Solution, String> {
    solve_linearized(
        g,
        old,
        endpoint,
        plasma,
        power_w_m3,
        &vec![[0.; 4]; old.len()],
        dt,
        wall_mean_free_paths_m,
        tol,
    )
}
/// Implicit signed power q-g*T with finite nonnegative g, in W/(m³ eV).
/// This diagonal is a loss coefficient, never an added heat capacity. For a
/// nonlinear loss L, supply q=heating-L(Tguess)+g*Tguess and iterate externally.
/// The reported source energy includes the actual endpoint loss -g*Tnew.
#[allow(clippy::too_many_arguments)]
pub fn solve_linearized(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    power_w_m3: &[[f64; 4]],
    loss_w_m3_ev: &[[f64; 4]],
    dt: f64,
    wall_mean_free_paths_m: Option<&[[f64; 2]]>,
    tol: f64,
) -> Result<Solution, String> {
    solve_linearized_checked(
        g,
        old,
        endpoint,
        plasma,
        power_w_m3,
        loss_w_m3_ev,
        dt,
        wall_mean_free_paths_m,
        tol,
    )
    .map_err(|error| error.to_string())
}

/// Typed entry point for adaptive callers. Domain errors are terminal; a
/// numerical/nonpositive candidate may be retried with a smaller interval.
#[allow(clippy::too_many_arguments)]
pub fn solve_linearized_checked(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    power_w_m3: &[[f64; 4]],
    loss_w_m3_ev: &[[f64; 4]],
    dt: f64,
    wall_mean_free_paths_m: Option<&[[f64; 2]]>,
    tol: f64,
) -> Result<Solution, Error> {
    solve_endpoint(
        g,
        old,
        endpoint,
        plasma,
        power_w_m3,
        loss_w_m3_ev,
        dt,
        wall_mean_free_paths_m,
        tol,
        false,
    )
}
pub(crate) fn solve_with_reactions(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    power_w_m3: &[[f64; 4]],
    loss_w_m3_ev: &[[f64; 4]],
    dt: f64,
    wall_mean_free_paths_m: Option<&[[f64; 2]]>,
    tol: f64,
) -> Result<Solution, Error> {
    solve_endpoint(
        g,
        old,
        endpoint,
        plasma,
        power_w_m3,
        loss_w_m3_ev,
        dt,
        wall_mean_free_paths_m,
        tol,
        true,
    )
}
fn solve_endpoint(
    g: &Grid,
    old: &[Cell],
    endpoint: &[Cell],
    plasma: &[Coefficients],
    power_w_m3: &[[f64; 4]],
    loss_w_m3_ev: &[[f64; 4]],
    dt: f64,
    wall_mean_free_paths_m: Option<&[[f64; 2]]>,
    tol: f64,
    reactions: bool,
) -> Result<Solution, Error> {
    if power_w_m3.len() != old.len() || loss_w_m3_ev.len() != old.len() {
        return Err("thermal source size mismatch".into());
    }
    let mut system = build(g, old, endpoint, plasma, wall_mean_free_paths_m)?;
    if reactions {
        for (i, c) in endpoint.iter().enumerate() {
            let rates = crate::discharge_plasma::balanced_turnover_rates(c)?;
            for species in 0..2 {
                system.edges.push(Edge {
                    a: 4 * i + 1,
                    b: 4 * i + 2 + species,
                    g: 1.5 * EV_J * rates[species] * g.volume(i),
                    local: true,
                });
            }
        }
    }
    let source = power_w_m3
        .iter()
        .enumerate()
        .flat_map(|(i, q)| q.map(|v| v * g.volume(i)))
        .collect();
    let loss = loss_w_m3_ev
        .iter()
        .enumerate()
        .flat_map(|(i, q)| q.map(|v| v * g.volume(i)))
        .collect();
    advance_linearized(system, source, loss, dt, tol)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn isolated(initial: [f64; 4]) -> System {
        System {
            capacity: vec![1., 2., 3., 4.],
            initial: initial.to_vec(),
            edges: vec![
                Edge {
                    a: 0,
                    b: 1,
                    g: 1e5,
                    local: true,
                },
                Edge {
                    a: 1,
                    b: 2,
                    g: 2e5,
                    local: true,
                },
                Edge {
                    a: 2,
                    b: 3,
                    g: 3e5,
                    local: true,
                },
            ],
            walls: vec![],
        }
    }
    #[test]
    fn zero_centered_rhs_returns_reference_not_old_state() {
        let sys = isolated([1., 2., 3., 4.]);
        // Weighted mean is 3. These signed powers put the exact endpoint at
        // that mean, so the chosen centered equation has zero RHS.
        let solved = advance(sys, vec![2., 2., 0., -4.], 1., 1e-12).unwrap();
        assert_eq!(solved.temperatures_ev[0], [3.; 4]);
        assert_eq!(solved.iterations, 0);
        assert_eq!(solved.relative_residual, 0.);
        assert_eq!(solved.energy_balance_residual_j, 0.);
    }
    #[test]
    fn stiff_closed_unequal_capacities_conserve_mean() {
        let mut sys = isolated([8., 1., 2., 3.]);
        for e in &mut sys.edges {
            e.g *= 1e7;
        }
        let solved = advance(sys, vec![0.; 4], 1., 1e-12).unwrap();
        let t = solved.temperatures_ev[0];
        eprintln!(
            "stiff endpoint={t:?}, energy={}",
            t.iter()
                .zip([1., 2., 3., 4.])
                .map(|(t, c)| t * c)
                .sum::<f64>()
        );
        for value in t {
            assert!((value - 2.8).abs() < 1e-10);
        }
        assert!(
            (t.iter()
                .zip([1., 2., 3., 4.])
                .map(|(t, c)| t * c)
                .sum::<f64>()
                - 28.)
                .abs()
                < 1e-10
        );
    }


    #[test]
    fn zero_increment_returns_exact_initial_state() {
        for dt in [0., 10.] {
            let mut sys = isolated([2.; 4]);
            sys.walls.push(Wall {
                node: 0,
                g: 8.,
                temperature: 1.,
                heating_only: false,
            });
            // Source balances both the active wall and the implicit loss.
            let solved =
                advance_linearized(sys, vec![10., 2., 2., 2.], vec![1.; 4], dt, 1e-12).unwrap();
            assert_eq!(solved.temperatures_ev, vec![[2.; 4]]);
            assert_eq!(solved.iterations, 0);
            assert_eq!(solved.relative_residual, 0.);
            assert_eq!(solved.energy_balance_residual_j, 0.);
        }
    }

    #[test]
    fn tiny_exchange_is_conservative_under_common_temperature_shift() {
        let dt = 2_f64.powi(-38);
        let mut increments = Vec::new();
        for shift in [0., 16.] {
            let initial = [1. + shift, 2. + shift, 3. + shift, 4. + shift];
            let mut sys = isolated(initial);
            sys.edges = vec![Edge {
                a: 0,
                b: 1,
                g: 1.,
                local: true,
            }];
            // C0=1, C1=2: the temperature difference relaxes by
            // 1 / (1 + dt*g*(1/C0 + 1/C1)).
            let delta = dt / (1. + 1.5 * dt);
            let solved = advance(sys, vec![0.; 4], dt, 1e-10).unwrap();
            let actual = solved.temperatures_ev[0];
            assert!(delta < 1e-10 * initial[0]);
            for (i, expected) in [delta, -0.5 * delta, 0., 0.].iter().enumerate() {
                assert!(
                    (actual[i] - (initial[i] + expected)).abs() <= 2. * f64::EPSILON * initial[i]
                );
            }
            assert!(actual[0] > initial[0]);
            assert!(actual[1] < initial[1]);
            assert!(solved.energy_balance_residual_j.abs() <= 8. * f64::EPSILON * initial[1]);
            assert_eq!(solved.exchange_energy_j.iter().sum::<f64>(), 0.);
            assert!(solved.relative_residual <= 1e-10);
            increments.push(actual[0] - initial[0]);
        }
        assert!((increments[0] - increments[1]).abs() <= 4. * f64::EPSILON * 17.);
    }

    #[test]
    fn stiff_cooling_reconstruction_preserves_endpoint_error_mapping() {
        let cooling = || {
            let mut sys = isolated([1.; 4]);
            sys.edges.clear();
            sys
        };
        let solved =
            advance_linearized(cooling(), vec![0.; 4], vec![1e8, 0., 0., 0.], 1., 1e-12).unwrap();
        let expected = 1. / (1. + 1e8);
        assert!((solved.temperatures_ev[0][0] - expected).abs() < f64::EPSILON);
        // At extreme stiffness the increment rounds to -Told. Reconstruction
        // loses the positive endpoint, which must remain a retryable error.
        assert_eq!(
            advance_linearized(cooling(), vec![0.; 4], vec![1e20, 0., 0., 0.], 1., 1e-12,)
                .unwrap_err(),
            Error::NonpositiveTrialEndpoint
        );
    }

    #[test]
    fn tiny_uniform_heating_is_resolved() {
        let initial = 1.;
        let delta = 2_f64.powi(-40);
        let mut sys = isolated([initial; 4]);
        sys.edges.clear();
        let power = sys.capacity.iter().map(|c| c * delta).collect();
        let solved = advance(sys, power, 1., 1e-10).unwrap();
        assert!(delta < 1e-10 * initial);
        for t in solved.temperatures_ev[0] {
            assert_eq!(t, initial + delta);
        }
        assert!(solved.iterations > 0);
        assert!(solved.relative_residual <= 1e-10);
    }

    #[test]
    fn stiff_forced_equilibrium_uses_one_common_endpoint() {
        let equilibrium = [4., 3., 2., 1.];
        let system = isolated(equilibrium);
        let mut power = vec![0.; 4];
        for e in &system.edges {
            let q = e.g * (equilibrium[e.a] - equilibrium[e.b]);
            power[e.a] += q;
            power[e.b] -= q;
        }
        // dt far exceeds every pair relaxation time; splitting these cancelling
        // powers would produce huge intermediate temperatures.
        let solved = advance(system, power, 10., 1e-12).unwrap();
        for s in 0..4 {
            assert!((solved.temperatures_ev[0][s] - equilibrium[s]).abs() < 1e-10);
        }
        assert!(solved.energy_balance_residual_j.abs() < 1e-9);
    }
    #[test]
    fn reciprocal_exchange_conserves_heat_and_relaxes() {
        let solved = advance(isolated([8., 1., 2., 3.]), vec![0.; 4], 1., 1e-12).unwrap();
        let equilibrium = (8. + 2. + 6. + 12.) / 10.;
        for t in solved.temperatures_ev[0] {
            assert!((t - equilibrium).abs() < 1e-4);
        }
        assert!(solved.energy_balance_residual_j.abs() < 1e-8);
        assert!(solved.exchange_energy_j.iter().sum::<f64>().abs() < 1e-9);
        for s in 0..4 {
            assert!((solved.energy_change_j[s] - solved.exchange_energy_j[s]).abs() < 1e-8);
        }
    }
    #[test]
    fn heated_cathode_is_one_way_and_wall_ledger_closes() {
        let mut sys = isolated([2.; 4]);
        sys.edges.clear();
        sys.walls.push(Wall {
            node: 2,
            g: 100.,
            temperature: 1.,
            heating_only: true,
        });
        let hot = advance(sys, vec![0.; 4], 1., 1e-12).unwrap();
        assert_eq!(hot.temperatures_ev[0][2], 2.);
        assert_eq!(hot.boundary_outflow_j[2], 0.);
        let mut sys = isolated([0.5; 4]);
        sys.edges.clear();
        sys.walls.push(Wall {
            node: 2,
            g: 100.,
            temperature: 1.,
            heating_only: true,
        });
        let cold = advance(sys, vec![0.; 4], 1., 1e-12).unwrap();
        assert!((cold.temperatures_ev[0][2] - (1.5 + 100.) / 103.).abs() < 1e-12);
        assert!(cold.boundary_outflow_j[2] < 0.);
        assert!(cold.energy_balance_residual_j.abs() < 1e-12);
    }
    fn physical() -> (Grid, Vec<Cell>, Vec<Coefficients>) {
        let grid = Grid::new(
            crate::discharge::Geometry {
                radius: 0.18,
                length: 0.425,
                cathode_radius: 0.045,
                cathode_length: 0.10625,
            },
            4,
            4,
        )
        .unwrap();
        let cells = vec![Cell::published_cold(); grid.centers.len()];
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        let coeff = cells
            .iter()
            .map(|c| {
                crate::discharge_coefficients::evaluate(c.coefficients_state(0.5), &table).unwrap()
            })
            .collect();
        (grid, cells, coeff)
    }
    #[test]
    fn spatial_conduction_matches_scalar_transport_on_masked_grid() {
        let (grid, cells, coeff) = physical();
        let mut sys = build(&grid, &cells, &cells, &coeff, None).unwrap();
        sys.edges.retain(|e| !e.local);
        sys.walls.clear();
        for i in 0..cells.len() {
            for s in 0..4 {
                sys.initial[4 * i + s] = 0.03 + 0.001 * i as f64;
            }
        }
        let initial: Vec<_> = (0..cells.len()).map(|i| sys.initial[4 * i]).collect();
        let cap: Vec<_> = cells
            .iter()
            .map(|c| 1.5 * c.electron_density_m3 * EV_J)
            .collect();
        let radial: Vec<_> = coeff
            .iter()
            .map(|c| c.electron_thermal_conductivity_w_m_k[1] * EV_J / KB)
            .collect();
        let axial: Vec<_> = coeff
            .iter()
            .map(|c| c.electron_thermal_conductivity_w_m_k[0] * EV_J / KB)
            .collect();
        let expected =
            discharge_transport::solve(&grid, &initial, &cap, &radial, &axial, 1e-7, &[], 1e-12)
                .unwrap();
        let solved = advance(sys, vec![0.; 4 * cells.len()], 1e-7, 1e-13).unwrap();
        for (i, t) in expected.values.iter().enumerate() {
            assert!((solved.temperatures_ev[i][0] - t).abs() < 1e-10);
        }
        assert!(solved.energy_balance_residual_j.abs() < 1e-12);
    }
    #[test]
    fn population_changes_and_invalid_sources_are_rejected_without_mutation() {
        let (g, cells, c) = physical();
        let mut endpoint = cells.clone();
        endpoint[0].electron_density_m3 *= 2.;
        let input = cells.clone();
        let power = vec![[0.; 4]; cells.len()];
        assert!(solve(&g, &cells, &endpoint, &c, &power, 1e-8, None, 1e-10).is_err());
        assert_eq!(cells, input);
        assert!(advance(isolated([1.; 4]), vec![f64::NAN; 4], 1., 1e-10).is_err());
        assert!(advance(isolated([1.; 4]), vec![0.; 4], -1., 1e-10).is_err());
    }
    #[test]
    fn cathode_side_uses_perpendicular_electron_conductivity() {
        let (g, cells, c) = physical();
        let system = build(&g, &cells, &cells, &c, None).unwrap();
        let faces = discharge_transport::wall_faces(&g);
        let (index, face) = faces
            .iter()
            .enumerate()
            .find(|(_, w)| w.kind == WallKind::CathodeSide)
            .unwrap();
        let i = face.cell;
        let cs = (EV_J * cells[i].electron_temperature_ev / c[i].material.ion_mass_kg).sqrt();
        let perpendicular = c[i].electron_thermal_conductivity_w_m_k[1] * EV_J / KB;
        let expected = face.area_m2
            / (face.half_width_m / perpendicular
                + 1. / (7. * cells[i].electron_density_m3 * cs * EV_J));
        assert!((system.walls[index].g / expected - 1.).abs() < 1e-14);
        assert!(
            c[i].electron_thermal_conductivity_w_m_k[0]
                > c[i].electron_thermal_conductivity_w_m_k[1]
        );
    }

    #[test]
    fn implicit_cooling_retains_positive_endpoint_and_signed_energy() {
        let mut system = isolated([10.; 4]);
        system.edges.clear();
        let solved = advance_linearized(
            system,
            vec![2., 0., 0., 0.],
            vec![100., 0., 0., 0.],
            2.,
            1e-12,
        )
        .unwrap();
        let expected = (10. + 2. * 2.) / (1. + 2. * 100.);
        assert!((solved.temperatures_ev[0][0] - expected).abs() < 1e-12);
        assert!(solved.source_energy_j[0] < 0.);
        assert!((solved.source_energy_j[0] - 2. * (2. - 100. * expected)).abs() < 1e-10);
        assert!((solved.energy_change_j[0] - (expected - 10.)).abs() < 1e-12);
        assert!(solved.energy_balance_residual_j.abs() < 1e-10);
        for invalid in [-1., f64::NAN, f64::INFINITY] {
            assert!(
                advance_linearized(isolated([1.; 4]), vec![0.; 4], vec![invalid; 4], 1., 1e-10)
                    .is_err()
            );
        }
    }
    #[test]
    fn typed_trial_failure_is_distinct_from_invalid_input_and_retries() {
        let cooling = || {
            let mut system = isolated([1.; 4]);
            system.edges.clear();
            system
        };
        let source = vec![-2., 0., 0., 0.];
        let failure =
            advance_linearized(cooling(), source.clone(), vec![0.; 4], 1., 1e-12).unwrap_err();
        assert_eq!(failure, Error::NonpositiveTrialEndpoint);
        let accepted = advance_linearized(cooling(), source, vec![0.; 4], 0.1, 1e-12).unwrap();
        assert!((accepted.temperatures_ev[0][0] - 0.8).abs() < 1e-12);
        assert!(matches!(
            advance_linearized(cooling(), vec![0.; 4], vec![-1.; 4], 1., 1e-12),
            Err(Error::Domain(_))
        ));
        let (grid, old, coeff) = physical();
        let mut wrong = old.clone();
        wrong[0].electron_density_m3 *= 2.;
        assert!(matches!(
            solve_linearized_checked(
                &grid,
                &old,
                &wrong,
                &coeff,
                &vec![[0.; 4]; old.len()],
                &vec![[0.; 4]; old.len()],
                1e-8,
                None,
                1e-10
            ),
            Err(Error::Domain(_))
        ));
    }

    #[test]
    fn zero_loss_slope_preserves_public_solver() {
        let (g, cells, c) = physical();
        let source = vec![[1., 2., 3., 4.]; cells.len()];
        let plain = solve(&g, &cells, &cells, &c, &source, 1e-8, None, 1e-10).unwrap();
        let linearized = solve_linearized(
            &g,
            &cells,
            &cells,
            &c,
            &source,
            &vec![[0.; 4]; cells.len()],
            1e-8,
            None,
            1e-10,
        )
        .unwrap();
        assert_eq!(plain.temperatures_ev, linearized.temperatures_ev);
        assert_eq!(plain.source_energy_j, linearized.source_energy_j);
        assert_eq!(plain.energy_change_j, linearized.energy_change_j);
    }
}
