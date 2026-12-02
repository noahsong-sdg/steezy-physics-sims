//! Coupled Scharfetter–Gummel radial species transport and thermal PDE solver.
//! Pure zero-dependency deterministic f64 implementation matching
//! `src/fuel-transport.ts`, `src/fuel-thermal.ts`, `src/fuel-gas.ts`,
//! `src/fuel-gas-thermal.ts`, `src/fuel-time-control.ts`, and `src/fuel-operation.ts`.

const K_BOLTZMANN: f64 = 1.380649e-23;
const ION_SPEED_LIMIT_MS: f64 = 299792458.0 * 0.01;

const FUEL_LINER_MIN_K: f64 = 300.0;
const FUEL_LINER_MAX_K: f64 = 1900.0;
const MOLAR_KG: f64 = 0.18384;
const DENSITY_KGM3: f64 = 19250.0;
const SHOMATE_A: f64 = 23.95930;
const SHOMATE_B: f64 = 2.639680e-3;
const SHOMATE_C: f64 = 1.257750e-6;
const SHOMATE_D: f64 = -0.254642e-9;
const SHOMATE_E: f64 = -0.048407e6;

const ERR_INVALID_ARG: i32 = 1;
const ERR_STIFFNESS: i32 = 2;
const ERR_CONSERVATION: i32 = 3;
const ERR_COUPLING: i32 = 4;
const ERR_NONFINITE: i32 = 5;
const ERR_LINER_DOMAIN: i32 = 6;
const ERR_THERMAL: i32 = 7;
const ERR_RELATIVISTIC: i32 = 8;
const ERR_TIME_CONTROL: i32 = 9;
const ERR_BUDGET: i32 = 10;

const MAX_CELLS: usize = 1024;
const MAX_LINER_CELLS: usize = 128;
const MAX_STEPS: usize = 32768;
const MAX_EVENTS: usize = 128;

// ---------------------------------------------------------------------------
// Scalar helpers
// ---------------------------------------------------------------------------

#[inline]
fn is_nonneg_finite(v: f64) -> bool {
    v.is_finite() && v >= 0.0
}

#[inline]
fn is_pos_finite(v: f64) -> bool {
    v.is_finite() && v > 0.0
}

#[inline]
fn is_safe_int_in_range(v: f64, min: usize, max: usize) -> Option<usize> {
    if !v.is_finite() || v.fract() != 0.0 || v < (min as f64) || v > (max as f64) {
        return None;
    }
    Some(v as usize)
}

#[inline]
fn sum_slice(a: &[f64]) -> f64 {
    let mut total = 0.0;
    for &v in a {
        total += v;
    }
    total
}

#[inline]
fn relative_error(error: f64, scale: f64) -> f64 {
    if scale > 0.0 {
        error.abs() / scale
    } else if error == 0.0 {
        0.0
    } else {
        f64::INFINITY
    }
}

#[inline]
fn bernoulli(z: f64) -> f64 {
    if z < 1e-5 {
        let z2 = z * z;
        1.0 - z / 2.0 + z2 / 12.0 - (z2 * z2) / 720.0
    } else if z > 50.0 {
        z * (-z).exp() / -(-z).exp_m1()
    } else {
        z / z.exp_m1()
    }
}

// ---------------------------------------------------------------------------
// Tungsten liner properties and enthalpy inversion (fuel-thermal.ts)
// ---------------------------------------------------------------------------

#[inline]
fn check_liner_temperature(t: f64) -> Result<(), i32> {
    if !t.is_finite() || !(FUEL_LINER_MIN_K..=FUEL_LINER_MAX_K).contains(&t) {
        Err(ERR_LINER_DOMAIN)
    } else {
        Ok(())
    }
}

#[inline]
fn mean_heat_capacity(a: f64, b: f64) -> f64 {
    (SHOMATE_A
        + SHOMATE_B * (a + b) / 2.0
        + SHOMATE_C * (a * a + a * b + b * b) / 3.0
        + SHOMATE_D * (a * a * a + a * a * b + a * b * b + b * b * b) / 4.0
        + SHOMATE_E / (a * b))
        / MOLAR_KG
}

#[inline]
fn tungsten_enthalpy(t: f64) -> f64 {
    (t - FUEL_LINER_MIN_K) * mean_heat_capacity(t, FUEL_LINER_MIN_K)
}

#[inline]
fn tungsten_conductivity(t: f64) -> Result<f64, i32> {
    check_liner_temperature(t)?;
    let t2 = t * t;
    Ok(149.441 - 0.045466 * t + 13.193e-6 * t2 - 1.484e-9 * t2 * t + 3.866e6 / t2)
}

#[inline]
fn tungsten_heat_capacity(t: f64) -> Result<f64, i32> {
    check_liner_temperature(t)?;
    let t2 = t * t;
    Ok((SHOMATE_A + SHOMATE_B * t + SHOMATE_C * t2 + SHOMATE_D * t2 * t + SHOMATE_E / t2)
        / MOLAR_KG)
}

fn invert_tungsten_enthalpy(value: f64) -> Result<f64, i32> {
    let maximum = tungsten_enthalpy(FUEL_LINER_MAX_K);
    if !value.is_finite() || value < 0.0 || value > maximum * (1.0 + 8.0 * f64::EPSILON) {
        return Err(ERR_LINER_DOMAIN);
    }
    if value >= maximum {
        return Ok(FUEL_LINER_MAX_K);
    }
    let mut lo = FUEL_LINER_MIN_K;
    let mut hi = FUEL_LINER_MAX_K;
    let mut t = lo + (hi - lo) * value / maximum;
    for _ in 0..40 {
        let residual = tungsten_enthalpy(t) - value;
        if residual.abs() <= 2e-10 + 2e-14 * value.abs() {
            return Ok(t);
        }
        if residual > 0.0 {
            hi = t;
        } else {
            lo = t;
        }
        let cp = tungsten_heat_capacity(t)?;
        let next = t - residual / cp;
        t = if next > lo && next < hi {
            next
        } else {
            (lo + hi) / 2.0
        };
    }
    Err(ERR_LINER_DOMAIN)
}

#[derive(Clone)]
struct LinerGrid {
    radius_edges_m: Vec<f64>,
    radius_centers_m: Vec<f64>,
    masses_kg: Vec<f64>,
    total_mass_kg: f64,
    length_m: f64,
}

impl LinerGrid {
    fn create(radius_m: f64, length_m: f64, thickness_m: f64, cells: usize) -> Result<Self, i32> {
        if !is_pos_finite(radius_m)
            || !is_pos_finite(length_m)
            || !is_pos_finite(thickness_m)
            || !(2..=MAX_LINER_CELLS).contains(&cells)
        {
            return Err(ERR_INVALID_ARG);
        }
        let mut radius_edges_m = Vec::with_capacity(cells + 1);
        for i in 0..=cells {
            let edge = radius_m + thickness_m * (i as f64) / (cells as f64);
            if !edge.is_finite() || (i > 0 && edge <= radius_edges_m[i - 1]) {
                return Err(ERR_INVALID_ARG);
            }
            radius_edges_m.push(edge);
        }
        Self::from_edges(radius_edges_m, length_m)
    }

    fn from_edges(radius_edges_m: Vec<f64>, length_m: f64) -> Result<Self, i32> {
        let cells = radius_edges_m.len().saturating_sub(1);
        if !is_pos_finite(length_m) || !(2..=MAX_LINER_CELLS).contains(&cells) {
            return Err(ERR_INVALID_ARG);
        }
        for i in 0..=cells {
            if !is_pos_finite(radius_edges_m[i]) || (i > 0 && radius_edges_m[i] <= radius_edges_m[i - 1]) {
                return Err(ERR_INVALID_ARG);
            }
        }
        let mut radius_centers_m = Vec::with_capacity(cells);
        let mut masses_kg = Vec::with_capacity(cells);
        let mut total_mass_kg = 0.0;
        for i in 0..cells {
            let r0 = radius_edges_m[i];
            let r1 = radius_edges_m[i + 1];
            let center = (r0 * r1).sqrt();
            let vol = std::f64::consts::PI * length_m * (r1 - r0) * (r1 + r0);
            if !is_pos_finite(center) || !is_pos_finite(vol) {
                return Err(ERR_INVALID_ARG);
            }
            let mass = DENSITY_KGM3 * vol;
            if !is_pos_finite(mass) {
                return Err(ERR_INVALID_ARG);
            }
            radius_centers_m.push(center);
            masses_kg.push(mass);
            total_mass_kg += mass;
        }
        Ok(Self {
            radius_edges_m,
            radius_centers_m,
            masses_kg,
            total_mass_kg,
            length_m,
        })
    }

    fn from_raw_parts(
        length_m: f64,
        radius_edges_m: &[f64],
        radius_centers_m: &[f64],
        masses_kg: &[f64],
    ) -> Result<Self, i32> {
        let cells = masses_kg.len();
        if !is_pos_finite(length_m)
            || !(2..=MAX_LINER_CELLS).contains(&cells)
            || radius_edges_m.len() != cells + 1
            || radius_centers_m.len() != cells
        {
            return Err(ERR_INVALID_ARG);
        }
        for i in 0..=cells {
            if !is_pos_finite(radius_edges_m[i]) || (i > 0 && radius_edges_m[i] <= radius_edges_m[i - 1]) {
                return Err(ERR_INVALID_ARG);
            }
        }
        let mut total_mass_kg = 0.0;
        for i in 0..cells {
            if !is_pos_finite(radius_centers_m[i]) || !is_pos_finite(masses_kg[i]) {
                return Err(ERR_INVALID_ARG);
            }
            total_mass_kg += masses_kg[i];
        }
        Ok(Self {
            radius_edges_m: radius_edges_m.to_vec(),
            radius_centers_m: radius_centers_m.to_vec(),
            masses_kg: masses_kg.to_vec(),
            total_mass_kg,
            length_m,
        })
    }

    fn initial_energy(&self, temp_k: f64) -> Result<Vec<f64>, i32> {
        check_liner_temperature(temp_k)?;
        let h = tungsten_enthalpy(temp_k);
        Ok(self.masses_kg.iter().map(|&m| m * h).collect())
    }
}

#[derive(Clone, Copy)]
struct LinerBoundary {
    gas_wall_wk: f64,
    cooling_wk: f64,
    coolant_k: f64,
}

#[derive(Clone)]
struct LinerState {
    cell_energy_j: Vec<f64>,
    temperature_k: Vec<f64>,
    mean_k: f64,
    inner_k: f64,
    outer_k: f64,
    energy_j: f64,
    min_k: f64,
    max_k: f64,
}

fn compute_liner_state(grid: &LinerGrid, cell_energy_j: &[f64]) -> Result<LinerState, i32> {
    let nw = grid.masses_kg.len();
    if cell_energy_j.len() != nw {
        return Err(ERR_INVALID_ARG);
    }
    let mut temperature_k = Vec::with_capacity(nw);
    let mut weighted_t = 0.0;
    let mut energy_j = 0.0;
    let mut min_k = f64::INFINITY;
    let mut max_k = f64::NEG_INFINITY;
    for i in 0..nw {
        let u = cell_energy_j[i];
        let t = invert_tungsten_enthalpy(u / grid.masses_kg[i])?;
        temperature_k.push(t);
        weighted_t += t * grid.masses_kg[i];
        energy_j += u;
        if t < min_k {
            min_k = t;
        }
        if t > max_k {
            max_k = t;
        }
    }
    let mean_k = weighted_t / grid.total_mass_kg;
    Ok(LinerState {
        cell_energy_j: cell_energy_j.to_vec(),
        inner_k: temperature_k[0],
        outer_k: temperature_k[nw - 1],
        temperature_k,
        mean_k,
        energy_j,
        min_k,
        max_k,
    })
}

fn compute_conductances(
    grid: &LinerGrid,
    temps: &[f64],
    boundary: LinerBoundary,
    internal_out: &mut [f64],
) -> Result<(f64, f64), i32> {
    let nw = grid.radius_centers_m.len();
    if temps.len() != nw || internal_out.len() != nw - 1 {
        return Err(ERR_INVALID_ARG);
    }
    let mut k = [0.0; MAX_LINER_CELLS];
    for i in 0..nw {
        k[i] = tungsten_conductivity(temps[i])?;
    }
    let factor = 2.0 * std::f64::consts::PI * grid.length_m;
    let r = &grid.radius_edges_m;
    let x = &grid.radius_centers_m;
    for i in 0..nw - 1 {
        internal_out[i] =
            factor / ((r[i + 1] / x[i]).ln() / k[i] + (x[i + 1] / r[i + 1]).ln() / k[i + 1]);
    }
    let inner = if boundary.gas_wall_wk == 0.0 {
        0.0
    } else {
        1.0 / (1.0 / boundary.gas_wall_wk + (x[0] / r[0]).ln() / (factor * k[0]))
    };
    let outer = if boundary.cooling_wk == 0.0 {
        0.0
    } else {
        1.0 / (1.0 / boundary.cooling_wk + (r[nw] / x[nw - 1]).ln() / (factor * k[nw - 1]))
    };
    Ok((inner, outer))
}

// ---------------------------------------------------------------------------
// Radial Scharfetter–Gummel transport (fuel-transport.ts & fuel-gas.ts)
// ---------------------------------------------------------------------------

struct RadialScratch {
    outward: Vec<f64>,
    inward: Vec<f64>,
    forcing: Vec<f64>,
    diagonal: Vec<f64>,
    rhs: Vec<f64>,
    face_diagonal: Vec<f64>,
    face_rhs: Vec<f64>,
}

impl RadialScratch {
    fn new(n: usize) -> Self {
        Self {
            outward: vec![0.0; n.saturating_sub(1)],
            inward: vec![0.0; n.saturating_sub(1)],
            forcing: vec![0.0; n.saturating_sub(1)],
            diagonal: vec![0.0; n],
            rhs: vec![0.0; n],
            face_diagonal: vec![0.0; n.saturating_sub(1)],
            face_rhs: vec![0.0; n.saturating_sub(1)],
        }
    }
}

fn advance_radial_mass_with_scratch(
    mass: &[f64],
    beta: f64,
    diffusion_rate_s: f64,
    dt_s: f64,
    out: &mut [f64],
    scratch: &mut RadialScratch,
) -> Result<(), i32> {
    let n = mass.len();
    if !(2..=MAX_CELLS).contains(&n)
        || out.len() != n
        || !is_nonneg_finite(beta)
        || !is_nonneg_finite(diffusion_rate_s)
        || !is_nonneg_finite(dt_s)
    {
        return Err(ERR_INVALID_ARG);
    }
    let mut mass_sum = 0.0;
    for &v in mass {
        if !is_nonneg_finite(v) {
            return Err(ERR_INVALID_ARG);
        }
        mass_sum += v;
    }
    if dt_s == 0.0 || diffusion_rate_s == 0.0 {
        out.copy_from_slice(mass);
        return Ok(());
    }
    let nf = n as f64;
    let z = beta / nf;
    let b = bernoulli(z);
    for i in 0..n - 1 {
        let scale = dt_s * diffusion_rate_s * ((i + 1) as f64) * nf;
        scratch.outward[i] = scale * (b + z);
        scratch.inward[i] = scale * b;
    }
    let mut retained = 1.0;
    for i in 0..n {
        let remainder = 1.0
            + if i > 0 {
                scratch.inward[i - 1] * retained
            } else {
                0.0
            };
        let pivot = remainder
            + if i < n - 1 {
                scratch.outward[i]
            } else {
                0.0
            };
        if !pivot.is_finite() || pivot <= 0.0 {
            return Err(ERR_STIFFNESS);
        }
        scratch.diagonal[i] = pivot;
        scratch.rhs[i] = mass[i]
            + if i > 0 {
                scratch.outward[i - 1] * scratch.rhs[i - 1] / scratch.diagonal[i - 1]
            } else {
                0.0
            };
        retained = remainder / pivot;
    }
    out[n - 1] = scratch.rhs[n - 1] / scratch.diagonal[n - 1];
    for i in (0..n - 1).rev() {
        out[i] = (scratch.rhs[i] + scratch.inward[i] * out[i + 1]) / scratch.diagonal[i];
    }
    let mut next_sum = 0.0;
    for &v in out.iter() {
        if !v.is_finite() || v < 0.0 {
            return Err(ERR_CONSERVATION);
        }
        next_sum += v;
    }
    let err = (next_sum - mass_sum).abs();
    if err > 2e-10 * mass_sum.max(1.0) {
        return Err(ERR_CONSERVATION);
    }
    Ok(())
}

/// Non-isothermal SG mass advance matching `advanceFuelGasMass` in `src/fuel-gas.ts`.
#[allow(clippy::too_many_arguments)]
fn advance_gas_mass_with_scratch(
    mass: &[f64],
    temperature_k: &[f64],
    reference_k: &[f64],
    increment_k: Option<&[f64]>,
    species_mass_kg: f64,
    omega: f64,
    radius_m: f64,
    diffusivity_m2_s: f64,
    dt_s: f64,
    out_mass: &mut [f64],
    out_faces: &mut [f64],
    scratch: &mut RadialScratch,
) -> Result<(), i32> {
    let n = mass.len();
    if !(2..=MAX_CELLS).contains(&n)
        || temperature_k.len() != n
        || reference_k.len() != n
        || out_mass.len() != n
        || out_faces.len() != n - 1
        || !is_pos_finite(species_mass_kg)
        || !is_pos_finite(radius_m)
        || !omega.is_finite()
        || !is_nonneg_finite(diffusivity_m2_s)
        || !is_nonneg_finite(dt_s)
    {
        return Err(ERR_INVALID_ARG);
    }
    if let Some(inc) = increment_k {
        if inc.len() != n {
            return Err(ERR_INVALID_ARG);
        }
    }
    let mut mass_sum = 0.0;
    for i in 0..n {
        if !is_nonneg_finite(mass[i]) || !is_pos_finite(temperature_k[i]) || !is_pos_finite(reference_k[i]) {
            return Err(ERR_INVALID_ARG);
        }
        if let Some(inc) = increment_k {
            if !inc[i].is_finite() || reference_k[i] + inc[i] != temperature_k[i] {
                return Err(ERR_INVALID_ARG);
            }
        }
        mass_sum += mass[i];
    }
    if (mass_sum - 1.0).abs() > 2e-8 {
        return Err(ERR_INVALID_ARG);
    }
    if dt_s == 0.0 || diffusivity_m2_s == 0.0 {
        out_mass.copy_from_slice(mass);
        out_faces.fill(0.0);
        return Ok(());
    }
    let nf = n as f64;
    let r2 = radius_m * radius_m;
    let omega_sq_avg = 0.5 * omega * omega + 0.5 * omega * omega;
    let coeff = species_mass_kg * r2 / (2.0 * K_BOLTZMANN * nf) * omega_sq_avg;
    let base_rate = dt_s * 4.0 * diffusivity_m2_s / r2;
    for i in 0..n - 1 {
        let inv_t = 0.5 / temperature_k[i] + 0.5 / temperature_k[i + 1];
        let z = coeff * inv_t;
        let b = bernoulli(z);
        let scale = base_rate * ((i + 1) as f64) * nf * inv_t;
        scratch.outward[i] = scale * temperature_k[i] * (b + z);
        scratch.inward[i] = scale * temperature_k[i + 1] * b;
        let mut pressure_diff = reference_k[i] * (mass[i] - mass[i + 1])
            + mass[i + 1] * (reference_k[i] - reference_k[i + 1]);
        if let Some(inc) = increment_k {
            pressure_diff += inc[i] * (mass[i] - mass[i + 1])
                + mass[i + 1] * (inc[i] - inc[i + 1]);
        }
        scratch.forcing[i] = scale * (b * pressure_diff + z * temperature_k[i] * mass[i]);
    }
    let mut retained = 1.0;
    for i in 0..n {
        let remainder = 1.0
            + if i > 0 {
                scratch.inward[i - 1] * retained
            } else {
                0.0
            };
        let pivot = remainder
            + if i < n - 1 {
                scratch.outward[i]
            } else {
                0.0
            };
        if !pivot.is_finite() || pivot <= 0.0 {
            return Err(ERR_STIFFNESS);
        }
        scratch.diagonal[i] = pivot;
        scratch.rhs[i] = mass[i]
            + if i > 0 {
                scratch.outward[i - 1] * scratch.rhs[i - 1] / scratch.diagonal[i - 1]
            } else {
                0.0
            };
        retained = remainder / pivot;
    }
    out_mass[n - 1] = scratch.rhs[n - 1] / scratch.diagonal[n - 1];
    for i in (0..n - 1).rev() {
        out_mass[i] = (scratch.rhs[i] + scratch.inward[i] * out_mass[i + 1]) / scratch.diagonal[i];
    }
    let mut next_sum = 0.0;
    for &v in out_mass.iter() {
        if !v.is_finite() || v < 0.0 {
            return Err(ERR_CONSERVATION);
        }
        next_sum += v;
    }
    if (next_sum - mass_sum).abs() > 2e-10 {
        return Err(ERR_CONSERVATION);
    }
    // Strictly diagonally dominant face system
    retained = 1.0;
    for i in 0..n - 1 {
        let remainder = 1.0 + scratch.outward[i] * retained;
        let pivot = remainder + scratch.inward[i];
        if !pivot.is_finite() || pivot <= 0.0 {
            return Err(ERR_STIFFNESS);
        }
        scratch.face_diagonal[i] = pivot;
        scratch.face_rhs[i] = scratch.forcing[i]
            + if i > 0 {
                scratch.outward[i] * scratch.face_rhs[i - 1] / scratch.face_diagonal[i - 1]
            } else {
                0.0
            };
        retained = remainder / pivot;
    }
    out_faces[n - 2] = scratch.face_rhs[n - 2] / scratch.face_diagonal[n - 2];
    for i in (0..n - 2).rev() {
        out_faces[i] =
            (scratch.face_rhs[i] + scratch.inward[i] * out_faces[i + 1]) / scratch.face_diagonal[i];
    }
    for &v in out_faces.iter() {
        if !v.is_finite() {
            return Err(ERR_NONFINITE);
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Coupled two-rotor / radial species step (fuel-transport.ts)
// ---------------------------------------------------------------------------

#[derive(Clone, Copy)]
struct CoupledModel {
    radius_m: f64,
    light_fraction: f64,
    diffusivity_m2_s: f64,
    ml: f64,
    mh: f64,
    ii: f64,
    nn: f64,
    gamma: f64,
    drag: f64,
    torque: f64,
}

impl CoupledModel {
    #[inline]
    fn light_weight(&self) -> f64 {
        let x = self.light_fraction;
        x * self.ml / (x * self.ml + (1.0 - x) * self.mh)
    }

    #[inline]
    fn inertia(&self, light: &[f64], heavy: &[f64]) -> f64 {
        let w = self.light_weight();
        let n = light.len() as f64;
        let mut ml_mom = 0.0;
        let mut mh_mom = 0.0;
        for i in 0..light.len() {
            let y = (i as f64 + 0.5) / n;
            ml_mom += light[i] * y;
            mh_mom += heavy[i] * y;
        }
        2.0 * self.nn * (w * ml_mom + (1.0 - w) * mh_mom)
    }
}

#[derive(Clone, Copy, Default)]
struct EnergyIncrement {
    drive_work_j: f64,
    slip_dissipation_j: f64,
    drag_dissipation_j: f64,
    redistribution_work_j: f64,
    numerical_dissipation_j: f64,
}

#[derive(Clone, Copy, Default)]
struct Ledger {
    drive_impulse: f64,
    drag_impulse: f64,
    ion_phase: f64,
    neutral_phase: f64,
    drive_work_j: f64,
    slip_dissipation_j: f64,
    drag_dissipation_j: f64,
    redistribution_work_j: f64,
    numerical_dissipation_j: f64,
}

#[derive(Clone, Copy)]
struct CoupledStepScalars {
    neutral_inertia_kg_m2: f64,
    ion_rad_s: f64,
    neutral_rad_s: f64,
    li1: f64,
    ln1: f64,
    drive_impulse: f64,
    drag_impulse: f64,
    energy: EnergyIncrement,
    iterations: usize,
}

#[derive(Clone)]
struct CoupledStepResult {
    light_mass: Vec<f64>,
    heavy_mass: Vec<f64>,
    light_faces: Vec<f64>,
    heavy_faces: Vec<f64>,
    neutral_inertia_kg_m2: f64,
    ion_rad_s: f64,
    neutral_rad_s: f64,
    li1: f64,
    ln1: f64,
    drive_impulse: f64,
    drag_impulse: f64,
    energy: EnergyIncrement,
    iterations: usize,
}

struct CoupledEvalBuffers {
    light: Vec<f64>,
    heavy: Vec<f64>,
    light_faces: Vec<f64>,
    heavy_faces: Vec<f64>,
    scratch: RadialScratch,
}

impl CoupledEvalBuffers {
    fn new(n: usize) -> Self {
        Self {
            light: vec![0.0; n],
            heavy: vec![0.0; n],
            light_faces: vec![0.0; n.saturating_sub(1)],
            heavy_faces: vec![0.0; n.saturating_sub(1)],
            scratch: RadialScratch::new(n),
        }
    }
}

enum GasTempMode<'a> {
    Isothermal(f64),
    Spatial {
        temperatures_k: &'a [f64],
        reference_k: &'a [f64],
        increment_k: &'a [f64],
    },
}

#[allow(clippy::too_many_arguments)]
fn advance_coupled_step_inplace(
    model: &CoupledModel,
    light_in: &[f64],
    heavy_in: &[f64],
    li0: f64,
    ln0: f64,
    dt_s: f64,
    temp_mode: GasTempMode<'_>,
    bufs: &mut CoupledEvalBuffers,
) -> Result<CoupledStepScalars, i32> {
    let n = light_in.len();
    if !(2..=MAX_CELLS).contains(&n)
        || heavy_in.len() != n
        || !is_nonneg_finite(dt_s)
        || !is_pos_finite(model.ii)
        || !is_pos_finite(model.nn)
        || !is_pos_finite(model.radius_m)
        || !is_nonneg_finite(model.gamma)
        || !is_nonneg_finite(model.drag)
        || !is_nonneg_finite(model.diffusivity_m2_s)
        || !model.light_fraction.is_finite()
        || model.light_fraction < 0.0
        || model.light_fraction > 1.0
        || !is_pos_finite(model.ml)
        || !is_pos_finite(model.mh)
        || !li0.is_finite()
        || !ln0.is_finite()
        || !model.torque.is_finite()
    {
        return Err(ERR_INVALID_ARG);
    }
    if let GasTempMode::Isothermal(gas_k) = temp_mode {
        if !is_pos_finite(gas_k) {
            return Err(ERR_INVALID_ARG);
        }
    }
    let mut sum_l = 0.0;
    let mut sum_h = 0.0;
    for i in 0..n {
        if !is_nonneg_finite(light_in[i]) || !is_nonneg_finite(heavy_in[i]) {
            return Err(ERR_INVALID_ARG);
        }
        sum_l += light_in[i];
        sum_h += heavy_in[i];
    }
    if (sum_l - 1.0).abs() > 2e-8 || (sum_h - 1.0).abs() > 2e-8 {
        return Err(ERR_INVALID_ARG);
    }

    let in0 = model.inertia(light_in, heavy_in);
    let drag_hz = model.drag / model.nn;
    let a = dt_s * model.gamma / model.ii;
    let h = dt_s * model.gamma / (1.0 + a);
    let u = (li0 + dt_s * model.torque) / model.ii;
    let target = ln0 + h * u;
    let scale = target.abs();
    let r2 = model.radius_m * model.radius_m;
    let rate = 4.0 * model.diffusivity_m2_s / r2;

    let evaluate = |speed: f64, bufs: &mut CoupledEvalBuffers| -> Result<(f64, f64), i32> {
        match temp_mode {
            GasTempMode::Isothermal(gas_k) => {
                let coeff = (speed * speed) * r2 / (2.0 * K_BOLTZMANN * gas_k);
                advance_radial_mass_with_scratch(
                    light_in,
                    model.ml * coeff,
                    rate,
                    dt_s,
                    &mut bufs.light,
                    &mut bufs.scratch,
                )?;
                advance_radial_mass_with_scratch(
                    heavy_in,
                    model.mh * coeff,
                    rate,
                    dt_s,
                    &mut bufs.heavy,
                    &mut bufs.scratch,
                )?;
            }
            GasTempMode::Spatial {
                temperatures_k,
                reference_k,
                increment_k,
            } => {
                advance_gas_mass_with_scratch(
                    light_in,
                    temperatures_k,
                    reference_k,
                    Some(increment_k),
                    model.ml,
                    speed,
                    model.radius_m,
                    model.diffusivity_m2_s,
                    dt_s,
                    &mut bufs.light,
                    &mut bufs.light_faces,
                    &mut bufs.scratch,
                )?;
                advance_gas_mass_with_scratch(
                    heavy_in,
                    temperatures_k,
                    reference_k,
                    Some(increment_k),
                    model.mh,
                    speed,
                    model.radius_m,
                    model.diffusivity_m2_s,
                    dt_s,
                    &mut bufs.heavy,
                    &mut bufs.heavy_faces,
                    &mut bufs.scratch,
                )?;
            }
        }
        let in1 = model.inertia(&bufs.light, &bufs.heavy);
        let residual = speed * (in1 * (1.0 + dt_s * drag_hz) + h) - scale;
        Ok((in1, residual))
    };

    let weight = model.light_weight();
    let minimum_inertia = (model.nn / (n as f64)) * (weight * sum_l + (1.0 - weight) * sum_h);
    let mut low = 0.0;
    let mut high = scale / (minimum_inertia * (1.0 + dt_s * drag_hz) + h);
    let mut f_low = -scale;
    let (mut chosen_inertia, mut chosen_residual) = evaluate(high, bufs)?;
    let mut f_high = chosen_residual;
    let mut side: i32 = 0;
    let mut iterations: usize = 1;

    if !high.is_finite() || !f_high.is_finite() || f_high < -4e-13 * scale {
        return Err(ERR_COUPLING);
    }

    while chosen_residual.abs() > 4e-13 * scale && iterations < 64 {
        let mut speed = (low * f_high - high * f_low) / (f_high - f_low);
        if !speed.is_finite() || speed <= low || speed >= high {
            speed = (low + high) / 2.0;
        }
        let (in1, res) = evaluate(speed, bufs)?;
        chosen_inertia = in1;
        chosen_residual = res;
        iterations += 1;
        if chosen_residual > 0.0 {
            high = speed;
            f_high = chosen_residual;
            if side == 1 {
                f_low *= 0.5;
            }
            side = 1;
        } else {
            low = speed;
            f_low = chosen_residual;
            if side == -1 {
                f_high *= 0.5;
            }
            side = -1;
        }
    }
    if !chosen_residual.is_finite() || chosen_residual.abs() > 4e-13 * scale {
        return Err(ERR_COUPLING);
    }

    let ln1 = target / (1.0 + dt_s * drag_hz + h / chosen_inertia);
    let neutral_rad_s = ln1 / chosen_inertia;
    let li1 = (li0 + dt_s * model.torque + dt_s * model.gamma * neutral_rad_s) / (1.0 + a);
    let ion_rad_s = li1 / model.ii;
    let drive_impulse = dt_s * model.torque;
    let drag_impulse = dt_s * drag_hz * ln1;
    let slip = ion_rad_s - neutral_rad_s;
    let di = ion_rad_s - li0 / model.ii;
    let dn = neutral_rad_s - ln0 / in0;
    let energy = EnergyIncrement {
        drive_work_j: drive_impulse * ion_rad_s,
        slip_dissipation_j: dt_s * model.gamma * slip * slip,
        drag_dissipation_j: drag_impulse * neutral_rad_s,
        redistribution_work_j: 0.5 * neutral_rad_s * neutral_rad_s * (chosen_inertia - in0),
        numerical_dissipation_j: 0.5 * model.ii * di * di + 0.5 * in0 * dn * dn,
    };
    if ![
        ion_rad_s,
        neutral_rad_s,
        li1,
        ln1,
        energy.drive_work_j,
        energy.slip_dissipation_j,
        energy.drag_dissipation_j,
        energy.redistribution_work_j,
        energy.numerical_dissipation_j,
    ]
    .iter()
    .all(|v| v.is_finite())
    {
        return Err(ERR_NONFINITE);
    }
    Ok(CoupledStepScalars {
        neutral_inertia_kg_m2: chosen_inertia,
        ion_rad_s,
        neutral_rad_s,
        li1,
        ln1,
        drive_impulse,
        drag_impulse,
        energy,
        iterations,
    })
}

#[allow(clippy::too_many_arguments)]
fn advance_coupled_step(
    model: &CoupledModel,
    light_in: &[f64],
    heavy_in: &[f64],
    li0: f64,
    ln0: f64,
    dt_s: f64,
    temp_mode: GasTempMode<'_>,
    bufs: &mut CoupledEvalBuffers,
) -> Result<CoupledStepResult, i32> {
    let has_faces = matches!(temp_mode, GasTempMode::Spatial { .. });
    let s = advance_coupled_step_inplace(model, light_in, heavy_in, li0, ln0, dt_s, temp_mode, bufs)?;
    Ok(CoupledStepResult {
        light_mass: bufs.light.clone(),
        heavy_mass: bufs.heavy.clone(),
        light_faces: if has_faces {
            bufs.light_faces.clone()
        } else {
            Vec::new()
        },
        heavy_faces: if has_faces {
            bufs.heavy_faces.clone()
        } else {
            Vec::new()
        },
        neutral_inertia_kg_m2: s.neutral_inertia_kg_m2,
        ion_rad_s: s.ion_rad_s,
        neutral_rad_s: s.neutral_rad_s,
        li1: s.li1,
        ln1: s.ln1,
        drive_impulse: s.drive_impulse,
        drag_impulse: s.drag_impulse,
        energy: s.energy,
        iterations: s.iterations,
    })
}

// ---------------------------------------------------------------------------
// Spatial solid tungsten liner & lumped gas thermal solver (fuel-thermal.ts)
// ---------------------------------------------------------------------------

struct ThermalStepResult<T> {
    liner: LinerState,
    gas_k: f64,
    gas_exchange_j: f64,
    cooling_energy_j: f64,
    residual_j: f64,
    payload: T,
    iterations: usize,
}

struct ThermalSource<T> {
    gas_energy_j: f64,
    drag_energy_j: f64,
    payload: T,
}

#[allow(clippy::too_many_arguments)]
fn advance_thermal<T, F>(
    grid: &LinerGrid,
    old_cell_energy_j: &[f64],
    old_gas_k: f64,
    gas_capacity_jk: Option<f64>,
    dt_s: f64,
    boundary: LinerBoundary,
    mut source_at_gas_temp: F,
) -> Result<ThermalStepResult<T>, i32>
where
    F: FnMut(f64) -> Result<ThermalSource<T>, i32>,
{
    if !is_pos_finite(old_gas_k)
        || !is_pos_finite(boundary.coolant_k)
        || !is_nonneg_finite(boundary.gas_wall_wk)
        || !is_nonneg_finite(boundary.cooling_wk)
        || !is_nonneg_finite(dt_s)
    {
        return Err(ERR_INVALID_ARG);
    }
    if let Some(cap) = gas_capacity_jk {
        if !is_pos_finite(cap) {
            return Err(ERR_INVALID_ARG);
        }
    }
    let old = compute_liner_state(grid, old_cell_energy_j)?;
    let offset: usize = if gas_capacity_jk.is_some() { 1 } else { 0 };
    let nw = old.temperature_k.len();
    let n = nw + offset;

    let mut old_values = Vec::with_capacity(n);
    if offset == 1 {
        old_values.push(old_gas_k);
    }
    old_values.extend_from_slice(&old.temperature_k);
    let mut values = old_values.clone();

    let mut scale = Vec::with_capacity(n);
    for i in 0..n {
        if i < offset {
            scale.push(gas_capacity_jk.unwrap_or(0.0) * old_values[i]);
        } else {
            let cp = tungsten_heat_capacity(old_values[i])?;
            scale.push(grid.masses_kg[i - offset] * cp * old_values[i]);
        }
    }

    let mut prev_gas_k: Option<f64> = None;
    let mut prev_gas_heat_j: Option<f64> = None;
    let mut internal = vec![0.0; nw - 1];
    let mut links = vec![0.0; n - 1];
    let mut changes = vec![0.0; n];
    let mut residual = vec![0.0; n];
    let mut flux_scale = vec![0.0; n];
    let mut capacity = vec![0.0; n];
    let mut diagonal = vec![0.0; n];
    let mut rhs = vec![0.0; n];
    let mut increment = vec![0.0; n];

    for iteration in 1..=160usize {
        let gas_k = if offset == 1 { values[0] } else { old_gas_k };
        let source = source_at_gas_temp(gas_k)?;
        if !source.gas_energy_j.is_finite()
            || !source.drag_energy_j.is_finite()
            || source.drag_energy_j < 0.0
        {
            return Err(ERR_THERMAL);
        }
        if dt_s == 0.0 {
            if source.gas_energy_j != 0.0 || source.drag_energy_j != 0.0 {
                return Err(ERR_THERMAL);
            }
            return Ok(ThermalStepResult {
                liner: old,
                gas_k,
                gas_exchange_j: 0.0,
                cooling_energy_j: 0.0,
                residual_j: 0.0,
                payload: source.payload,
                iterations: 0,
            });
        }
        let (inner_wk, outer_wk) =
            compute_conductances(grid, &values[offset..], boundary, &mut internal)?;
        let inner = dt_s * inner_wk;
        let outer = dt_s * outer_wk;
        if offset == 1 {
            links[0] = inner;
            for i in 0..nw - 1 {
                links[i + 1] = dt_s * internal[i];
            }
        } else {
            for i in 0..nw - 1 {
                links[i] = dt_s * internal[i];
            }
        }
        for i in 0..n {
            if i < offset {
                changes[i] = gas_capacity_jk.unwrap_or(0.0) * (values[i] - old_gas_k);
            } else {
                changes[i] = grid.masses_kg[i - offset]
                    * (values[i] - old_values[i])
                    * mean_heat_capacity(values[i], old_values[i]);
            }
            residual[i] = changes[i];
            flux_scale[i] = 0.0;
        }
        let gas_exchange_j = inner * (gas_k - values[offset]);
        let cooling_energy_j = outer * (values[n - 1] - boundary.coolant_k);
        residual[offset] -= source.drag_energy_j;
        flux_scale[offset] += source.drag_energy_j.abs();
        if offset == 1 {
            residual[0] -= source.gas_energy_j;
            flux_scale[0] += source.gas_energy_j.abs();
        } else {
            residual[0] -= gas_exchange_j;
            flux_scale[0] += gas_exchange_j.abs();
        }
        residual[n - 1] += cooling_energy_j;
        flux_scale[n - 1] += cooling_energy_j.abs();
        for i in 0..n - 1 {
            let heat = links[i] * (values[i] - values[i + 1]);
            residual[i] += heat;
            residual[i + 1] -= heat;
            let ah = heat.abs();
            flux_scale[i] += ah;
            flux_scale[i + 1] += ah;
        }
        let mut max_temp = old_gas_k.max(boundary.coolant_k);
        for &v in &values {
            if v > max_temp {
                max_temp = v;
            }
        }
        let mut converged = true;
        for i in 0..n {
            let conductance = (if i > 0 { links[i - 1] } else { 0.0 })
                + (if i < n - 1 { links[i] } else { 0.0 })
                + (if offset == 0 && i == 0 { inner } else { 0.0 })
                + (if i == n - 1 { outer } else { 0.0 });
            let roundoff = 8.0 * f64::EPSILON * conductance * max_temp;
            if residual[i].abs() > 2e-12 * (scale[i] + flux_scale[i]) + roundoff {
                converged = false;
                break;
            }
        }
        if converged {
            let mut cell_energy_j = Vec::with_capacity(nw);
            for i in 0..nw {
                cell_energy_j.push(grid.masses_kg[i] * tungsten_enthalpy(values[offset + i]));
            }
            let state = compute_liner_state(grid, &cell_energy_j)?;
            let residual_j = sum_slice(&changes)
                - (if offset == 1 {
                    source.gas_energy_j
                } else {
                    gas_exchange_j
                })
                - source.drag_energy_j
                + cooling_energy_j;
            if residual_j.abs() > 2e-10 * (sum_slice(&scale) + sum_slice(&flux_scale)) {
                return Err(ERR_THERMAL);
            }
            return Ok(ThermalStepResult {
                liner: state,
                gas_k,
                gas_exchange_j,
                cooling_energy_j,
                residual_j,
                payload: source.payload,
                iterations: iteration,
            });
        }

        let slope = if offset == 1 {
            if let (Some(pgk), Some(pgh)) = (prev_gas_k, prev_gas_heat_j) {
                if (gas_k - pgk).abs() > 1e-12 * gas_k.max(1.0) {
                    ((source.gas_energy_j - pgh) / (gas_k - pgk)).min(0.0)
                } else {
                    0.0
                }
            } else {
                0.0
            }
        } else {
            0.0
        };
        if !slope.is_finite() {
            return Err(ERR_THERMAL);
        }
        prev_gas_k = Some(gas_k);
        prev_gas_heat_j = Some(source.gas_energy_j);

        for i in 0..n {
            if i < offset {
                capacity[i] = gas_capacity_jk.unwrap_or(0.0) - slope;
            } else {
                capacity[i] =
                    grid.masses_kg[i - offset] * mean_heat_capacity(values[i], old_values[i]);
            }
        }

        let mut retained = 1.0;
        for i in 0..n {
            let left = if i > 0 { links[i - 1] } else { 0.0 };
            let right = if i < n - 1 { links[i] } else { 0.0 };
            let b = (if offset == 0 && i == 0 { inner } else { 0.0 })
                + (if i == n - 1 { outer } else { 0.0 });
            let remainder = capacity[i] + b + left * retained;
            let pivot = remainder + right;
            if !pivot.is_finite() || pivot <= 0.0 {
                return Err(ERR_STIFFNESS);
            }
            let input = (if i == offset {
                source.drag_energy_j
            } else {
                0.0
            }) + (if offset == 1 && i == 0 {
                source.gas_energy_j - slope * (gas_k - old_gas_k)
            } else {
                0.0
            }) + (if offset == 0 && i == 0 {
                inner * (old_gas_k - old_values[i])
            } else {
                0.0
            }) + (if i == n - 1 {
                outer * (boundary.coolant_k - old_values[i])
            } else {
                0.0
            }) + (if i > 0 {
                left * (old_values[i - 1] - old_values[i])
            } else {
                0.0
            }) + (if i < n - 1 {
                right * (old_values[i + 1] - old_values[i])
            } else {
                0.0
            });
            diagonal[i] = pivot;
            rhs[i] = input
                + if i > 0 {
                    left * rhs[i - 1] / diagonal[i - 1]
                } else {
                    0.0
                };
            retained = remainder / pivot;
        }
        increment[n - 1] = rhs[n - 1] / diagonal[n - 1];
        for i in (0..n - 1).rev() {
            increment[i] = (rhs[i] + links[i] * increment[i + 1]) / diagonal[i];
        }

        let mut damping = 1.0_f64;
        for i in 0..n {
            let next_i = old_values[i] + increment[i];
            let delta = next_i - values[i];
            if i >= offset && delta > 0.0 {
                damping = damping.min(0.9 * (FUEL_LINER_MAX_K - values[i]) / delta);
            }
            if delta < 0.0 {
                let floor = if i < offset { 0.0 } else { FUEL_LINER_MIN_K };
                damping = damping.min(0.9 * (values[i] - floor) / -delta);
            }
        }
        if !damping.is_finite() || damping <= 0.0 {
            return Err(ERR_THERMAL);
        }
        for i in 0..n {
            let next_i = old_values[i] + increment[i];
            values[i] += damping * (next_i - values[i]);
        }
    }
    Err(ERR_THERMAL)
}

// ---------------------------------------------------------------------------
// Spatial gas + spatial liner mixture thermal solver (fuel-gas-thermal.ts)
// ---------------------------------------------------------------------------

#[inline]
fn fuel_gas_face_temperature(left_k: f64, right_k: f64) -> Result<f64, i32> {
    if !is_pos_finite(left_k) || !is_pos_finite(right_k) {
        return Err(ERR_INVALID_ARG);
    }
    if left_k == right_k {
        return Ok(left_k);
    }
    let low = left_k.min(right_k);
    let high = left_k.max(right_k);
    let d = (high - low) / high;
    let num = if d < 0.5 {
        -(-d).ln_1p()
    } else {
        high.ln() - low.ln()
    };
    Ok(low * num / d)
}

#[inline]
fn face_derivatives(a: f64, b: f64) -> (f64, f64) {
    let d = (b - a) / a;
    if d.abs() < 1e-4 {
        let d2 = d * d;
        let d3 = d2 * d;
        (
            0.5 + d / 3.0 - d2 / 12.0 + d3 / 30.0,
            0.5 - d / 3.0 + d2 / 4.0 - d3 / 5.0,
        )
    } else {
        let log = d.ln_1p();
        let d2 = d * d;
        ((1.0 + d) * ((1.0 + d) * log - d) / d2, (d - log) / d2)
    }
}

fn solve_tridiagonal(
    diagonal: &[f64],
    lower: &[f64],
    upper: &[f64],
    rhs: &[f64],
    out: &mut [f64],
) -> Result<(), i32> {
    let n = diagonal.len();
    let mut d = diagonal.to_vec();
    let mut b = rhs.to_vec();
    for i in 1..n {
        if !d[i - 1].is_finite() || d[i - 1].abs() < f64::MIN_POSITIVE {
            return Err(ERR_THERMAL);
        }
        let f = lower[i - 1] / d[i - 1];
        d[i] -= f * upper[i - 1];
        b[i] -= f * b[i - 1];
    }
    out[n - 1] = b[n - 1] / d[n - 1];
    for i in (0..n - 1).rev() {
        out[i] = (b[i] - upper[i] * out[i + 1]) / d[i];
    }
    if out.iter().any(|v| !v.is_finite()) {
        return Err(ERR_THERMAL);
    }
    Ok(())
}

struct MixtureThermalResult {
    liner: LinerState,
    gas_energy_j: Vec<f64>,
    mean_gas_k: f64,
    cooling_energy_j: f64,
    coupled: CoupledStepResult,
}

#[allow(clippy::too_many_arguments)]
fn advance_mixture_thermal(
    grid: &LinerGrid,
    old_liner_energy: &[f64],
    old_gas_energy: &[f64],
    old_light: &[f64],
    old_heavy: &[f64],
    li0: f64,
    ln0: f64,
    number: f64,
    model: &CoupledModel,
    length_m: f64,
    dt: f64,
    boundary: LinerBoundary,
    gas_conductivity_wmk: f64,
    ohmic: f64,
    capacity: f64,
    gas_k_ref: f64,
    bufs: &mut CoupledEvalBuffers,
) -> Result<MixtureThermalResult, i32> {
    let ng = old_gas_energy.len();
    let nw = grid.masses_kg.len();
    let n = ng + nw;
    let x = model.light_fraction;
    let one_minus_x = 1.0 - x;
    if !(2..=MAX_CELLS).contains(&ng)
        || old_light.len() != ng
        || old_heavy.len() != ng
        || !is_pos_finite(number)
        || !is_pos_finite(length_m)
        || !is_pos_finite(boundary.coolant_k)
        || !is_nonneg_finite(dt)
        || !is_nonneg_finite(gas_conductivity_wmk)
        || !is_nonneg_finite(boundary.gas_wall_wk)
        || !is_nonneg_finite(boundary.cooling_wk)
        || (grid.radius_edges_m[0] - model.radius_m).abs() > 0.0
        || (grid.length_m - length_m).abs() > 0.0
    {
        return Err(ERR_INVALID_ARG);
    }
    let old_solid = compute_liner_state(grid, old_liner_energy)?;
    let mut old_t = Vec::with_capacity(ng);
    for i in 0..ng {
        let u = old_gas_energy[i];
        let count = number * (x * old_light[i] + one_minus_x * old_heavy[i]);
        if !is_pos_finite(u) || !is_pos_finite(count) {
            return Err(ERR_INVALID_ARG);
        }
        old_t.push(u / (1.5 * K_BOLTZMANN * count));
    }
    let mut old_values = Vec::with_capacity(n);
    old_values.extend_from_slice(&old_t);
    old_values.extend_from_slice(&old_solid.temperature_k);

    let mut old_energy = Vec::with_capacity(n);
    old_energy.extend_from_slice(old_gas_energy);
    old_energy.extend_from_slice(old_liner_energy);

    let mut base_scale = Vec::with_capacity(n);
    for i in 0..n {
        if i < ng {
            base_scale.push(old_gas_energy[i]);
        } else {
            let t = old_values[i];
            base_scale.push(grid.masses_kg[i - ng] * t * tungsten_heat_capacity(t)?);
        }
    }

    let factor = 4.0 * std::f64::consts::PI * length_m;
    let k = gas_conductivity_wmk;
    let mut gas_links = Vec::with_capacity(ng - 1);
    for i in 0..ng - 1 {
        gas_links.push(if k == 0.0 {
            0.0
        } else {
            factor * ((i + 1) as f64) * 2.0 / (1.0 / k + 1.0 / k)
        });
    }

    struct EvalState {
        coupled: CoupledStepResult,
        energy: Vec<f64>,
        residual: Vec<f64>,
        diagonal: Vec<f64>,
        lower: Vec<f64>,
        upper: Vec<f64>,
        cooling_energy_j: f64,
        scales: Vec<f64>,
        tolerance: Vec<f64>,
        merit: f64,
    }

    let evaluate = |change: &[f64], bufs: &mut CoupledEvalBuffers| -> Result<EvalState, i32> {
        let mut values = Vec::with_capacity(n);
        for i in 0..n {
            let t = old_values[i] + change[i];
            if !t.is_finite()
                || change[i] <= -old_values[i]
                || (i >= ng
                    && (change[i] < FUEL_LINER_MIN_K - old_values[i]
                        || change[i] > FUEL_LINER_MAX_K - old_values[i]))
            {
                return Err(ERR_THERMAL);
            }
            values.push(t);
        }
        let coupled = advance_coupled_step(
            model,
            old_light,
            old_heavy,
            li0,
            ln0,
            dt,
            GasTempMode::Spatial {
                temperatures_k: &values[..ng],
                reference_k: &old_t,
                increment_k: &change[..ng],
            },
            bufs,
        )?;
        let e = coupled.energy;
        let mut gas_source_j = Vec::with_capacity(ng);
        for i in 0..ng {
            let frac = x * coupled.light_mass[i] + one_minus_x * coupled.heavy_mass[i];
            gas_source_j.push(frac * (e.slip_dissipation_j + ohmic));
        }
        let mut work = 0.0;
        let face_coeff = 0.5 * coupled.neutral_rad_s * coupled.neutral_rad_s * model.radius_m * model.radius_m / (ng as f64);
        for i in 0..ng - 1 {
            let transfer = number * x * model.ml * coupled.light_faces[i]
                + number * one_minus_x * model.mh * coupled.heavy_faces[i];
            let face_work = face_coeff * transfer;
            gas_source_j[i] += face_work / 2.0;
            gas_source_j[i + 1] += face_work / 2.0;
            work += face_work;
        }
        if (work - e.redistribution_work_j).abs()
            > 2e-10
                * work
                    .abs()
                    .max(e.redistribution_work_j.abs())
                    .max(capacity * gas_k_ref)
        {
            return Err(ERR_THERMAL);
        }
        let drag_energy_j = e.drag_dissipation_j;
        if !drag_energy_j.is_finite() || drag_energy_j < 0.0 {
            return Err(ERR_THERMAL);
        }
        for i in 0..ng {
            let cl = (if i > 0 { coupled.light_faces[i - 1] } else { 0.0 })
                - (if i < ng - 1 { coupled.light_faces[i] } else { 0.0 });
            let ch = (if i > 0 { coupled.heavy_faces[i - 1] } else { 0.0 })
                - (if i < ng - 1 { coupled.heavy_faces[i] } else { 0.0 });
            if (coupled.light_mass[i] - old_light[i] - cl).abs() > 2e-10 * cl.abs().max(1.0)
                || (coupled.heavy_mass[i] - old_heavy[i] - ch).abs() > 2e-10 * ch.abs().max(1.0)
            {
                return Err(ERR_THERMAL);
            }
        }
        if dt == 0.0
            && (drag_energy_j != 0.0
                || gas_source_j.iter().any(|&v| v != 0.0)
                || coupled.light_faces.iter().any(|&v| v != 0.0)
                || coupled.heavy_faces.iter().any(|&v| v != 0.0))
        {
            return Err(ERR_THERMAL);
        }
        let mut numbers = Vec::with_capacity(ng);
        for i in 0..ng {
            let num = number * (x * coupled.light_mass[i] + one_minus_x * coupled.heavy_mass[i]);
            if !is_pos_finite(num) {
                return Err(ERR_THERMAL);
            }
            numbers.push(num);
        }
        let mut solid_internal = vec![0.0; nw - 1];
        let (solid_inner, solid_outer) =
            compute_conductances(grid, &values[ng..], boundary, &mut solid_internal)?;
        let inner = if k == 0.0 || solid_inner == 0.0 {
            0.0
        } else {
            1.0 / (1.0 / solid_inner + 1.0 / (2.0 * factor * k * (ng as f64)))
        };
        let mut links = Vec::with_capacity(n - 1);
        for &g in &gas_links {
            links.push(dt * g);
        }
        links.push(dt * inner);
        for &g in &solid_internal {
            links.push(dt * g);
        }
        let outer = dt * solid_outer;

        let mut energy_change = Vec::with_capacity(n);
        let mut energy = Vec::with_capacity(n);
        let mut residual = Vec::with_capacity(n);
        let mut roundoff_scale = Vec::with_capacity(n);
        let mut diagonal = Vec::with_capacity(n);
        let mut flux_scale = Vec::with_capacity(n);

        for i in 0..n {
            if i < ng {
                let cl = (if i > 0 { coupled.light_faces[i - 1] } else { 0.0 })
                    - (if i < ng - 1 { coupled.light_faces[i] } else { 0.0 });
                let ch = (if i > 0 { coupled.heavy_faces[i - 1] } else { 0.0 })
                    - (if i < ng - 1 { coupled.heavy_faces[i] } else { 0.0 });
                let num_change = number * (x * cl + one_minus_x * ch);
                let du = 1.5 * K_BOLTZMANN * (numbers[i] * change[i] + old_t[i] * num_change);
                energy_change.push(du);
                energy.push(old_energy[i] + du);
                residual.push(du - gas_source_j[i]);
                roundoff_scale.push(
                    1.5 * K_BOLTZMANN
                        * ((numbers[i] * change[i]).abs() + (old_t[i] * num_change).abs()),
                );
                diagonal.push(1.5 * K_BOLTZMANN * numbers[i]);
                flux_scale.push(gas_source_j[i].abs());
            } else {
                let idx = i - ng;
                let du =
                    grid.masses_kg[idx] * change[i] * mean_heat_capacity(values[i], old_values[i]);
                energy_change.push(du);
                energy.push(old_energy[i] + du);
                let src = if i == ng { drag_energy_j } else { 0.0 };
                residual.push(du - src);
                roundoff_scale.push(du.abs());
                diagonal.push(grid.masses_kg[idx] * tungsten_heat_capacity(values[i])?);
                flux_scale.push(src);
            }
        }

        let mut lower = vec![0.0; n - 1];
        let mut upper = vec![0.0; n - 1];
        for i in 0..n - 1 {
            let old_diff = old_values[i] - old_values[i + 1];
            let mut heat = links[i] * (old_diff + (change[i] - change[i + 1]));
            let mut left = links[i];
            let mut right = -links[i];
            let mut eval_scale =
                links[i] * (old_diff.abs() + change[i].abs() + change[i + 1].abs());
            if i < ng - 1 {
                let transfer = number * (x * coupled.light_faces[i] + one_minus_x * coupled.heavy_faces[i]);
                let h_adv = 2.5 * K_BOLTZMANN * transfer;
                let t_face = fuel_gas_face_temperature(values[i], values[i + 1])?;
                let advected = h_adv * t_face;
                let (d0, d1) = face_derivatives(values[i], values[i + 1]);
                heat += advected;
                eval_scale += advected.abs();
                left += h_adv * d0;
                right += h_adv * d1;
            }
            residual[i] += heat;
            residual[i + 1] -= heat;
            let ah = heat.abs();
            flux_scale[i] += ah;
            flux_scale[i + 1] += ah;
            roundoff_scale[i] += eval_scale;
            roundoff_scale[i + 1] += eval_scale;
            diagonal[i] += left;
            upper[i] += right;
            lower[i] -= left;
            diagonal[i + 1] -= right;
        }
        let cooling_energy_j = outer * ((old_values[n - 1] - boundary.coolant_k) + change[n - 1]);
        residual[n - 1] += cooling_energy_j;
        diagonal[n - 1] += outer;
        flux_scale[n - 1] += cooling_energy_j.abs();
        roundoff_scale[n - 1] +=
            outer * ((old_values[n - 1] - boundary.coolant_k).abs() + change[n - 1].abs());

        let mut scales = Vec::with_capacity(n);
        let mut tolerance = Vec::with_capacity(n);
        let mut merit = 0.0_f64;
        for i in 0..n {
            scales.push(base_scale[i] + energy[i].abs() + flux_scale[i]);
            let tol = 2e-12 * (energy_change[i].abs() + flux_scale[i])
                + 16.0 * f64::EPSILON * (roundoff_scale[i] + flux_scale[i]);
            tolerance.push(tol);
            let m = if residual[i] == 0.0 {
                0.0
            } else {
                residual[i].abs() / tol
            };
            if m > merit || m.is_nan() {
                merit = m;
            }
        }
        Ok(EvalState {
            coupled,
            energy,
            residual,
            diagonal,
            lower,
            upper,
            cooling_energy_j,
            scales,
            tolerance,
            merit,
        })
    };

    let mut change = vec![0.0; n];
    let mut accepted = evaluate(&change, bufs)?;
    let mut increment = vec![0.0; n];
    let mut neg_res = vec![0.0; n];
    let mut next_values = vec![0.0; n];

    for _iteration in 1..=160usize {
        if accepted
            .residual
            .iter()
            .zip(accepted.tolerance.iter())
            .all(|(&r, &tol)| r.abs() <= tol)
        {
            let liner = compute_liner_state(grid, &accepted.energy[ng..])?;
            let gas_energy_j = accepted.energy[..ng].to_vec();
            let residual_j = sum_slice(&accepted.residual);
            if residual_j.abs() > 2e-10 * sum_slice(&accepted.scales) {
                return Err(ERR_THERMAL);
            }
            let mean_gas_k = sum_slice(&gas_energy_j) / (1.5 * K_BOLTZMANN * number);
            return Ok(MixtureThermalResult {
                liner,
                gas_energy_j,
                mean_gas_k,
                cooling_energy_j: accepted.cooling_energy_j,
                coupled: accepted.coupled,
            });
        }
        for i in 0..n {
            neg_res[i] = -accepted.residual[i];
        }
        solve_tridiagonal(
            &accepted.diagonal,
            &accepted.lower,
            &accepted.upper,
            &neg_res,
            &mut increment,
        )?;
        let mut damping = 1.0_f64;
        for i in 0..n {
            if increment[i] < 0.0 {
                let floor = if i < ng { 0.0 } else { FUEL_LINER_MIN_K };
                damping = damping.min(0.9 * ((old_values[i] - floor) + change[i]) / -increment[i]);
            }
            if i >= ng && increment[i] > 0.0 {
                damping =
                    damping.min(0.9 * ((FUEL_LINER_MAX_K - old_values[i]) - change[i]) / increment[i]);
            }
        }
        if !damping.is_finite() || damping <= 0.0 {
            return Err(ERR_THERMAL);
        }
        let mut found: Option<EvalState> = None;
        for _search in 0..24 {
            for i in 0..n {
                next_values[i] = change[i] + damping * increment[i];
            }
            let cand = evaluate(&next_values, bufs)?;
            let cand_ok = cand.merit < accepted.merit
                || cand
                    .residual
                    .iter()
                    .zip(cand.tolerance.iter())
                    .all(|(&r, &tol)| r.abs() <= tol);
            if cand_ok {
                found = Some(cand);
                break;
            }
            damping *= 0.5;
        }
        match found {
            Some(next) => {
                change.copy_from_slice(&next_values);
                accepted = next;
            }
            None => return Err(ERR_THERMAL),
        }
    }
    Err(ERR_THERMAL)
}

// ---------------------------------------------------------------------------
// Full isothermal transport simulation (simulateFuelTransport)
// ---------------------------------------------------------------------------

struct TransportSimParams {
    cells: usize,
    steps: usize,
    duration_s: f64,
    radius_m: f64,
    gas_k: f64,
    light_fraction: f64,
    diffusivity_m2_s: f64,
    ml: f64,
    mh: f64,
    ii: f64,
    nn: f64,
    gamma: f64,
    drag: f64,
    torque: f64,
}

fn expected_transport_snapshots(steps: usize, duration_s: f64) -> usize {
    if duration_s == 0.0 {
        return 1;
    }
    let stride = 1usize.max(steps.div_ceil(100));
    1 + (steps / stride) + usize::from(!steps.is_multiple_of(stride))
}

fn simulate_transport_core(params: &TransportSimParams, out: &mut [f64]) -> Result<(), i32> {
    if !(2..=MAX_CELLS).contains(&params.cells)
        || !(1..=MAX_STEPS).contains(&params.steps)
        || !is_nonneg_finite(params.duration_s)
        || !is_pos_finite(params.radius_m)
        || !is_pos_finite(params.gas_k)
        || !params.light_fraction.is_finite()
        || params.light_fraction < 0.0
        || params.light_fraction > 1.0
        || !is_nonneg_finite(params.diffusivity_m2_s)
        || !is_pos_finite(params.ml)
        || !is_pos_finite(params.mh)
        || !is_pos_finite(params.ii)
        || !is_pos_finite(params.nn)
        || !is_nonneg_finite(params.gamma)
        || !is_nonneg_finite(params.drag)
        || !params.torque.is_finite()
    {
        return Err(ERR_INVALID_ARG);
    }
    let n = params.cells;
    let num_snaps = expected_transport_snapshots(params.steps, params.duration_s);
    let rec_len = 12 + 2 * n;
    let required = 3 + num_snaps * rec_len;
    if out.len() < required {
        return Err(ERR_INVALID_ARG);
    }

    let model = CoupledModel {
        radius_m: params.radius_m,
        light_fraction: params.light_fraction,
        diffusivity_m2_s: params.diffusivity_m2_s,
        ml: params.ml,
        mh: params.mh,
        ii: params.ii,
        nn: params.nn,
        gamma: params.gamma,
        drag: params.drag,
        torque: params.torque,
    };

    let mut light = vec![1.0 / (n as f64); n];
    let mut heavy = vec![1.0 / (n as f64); n];
    let mut li = 0.0;
    let mut ln = 0.0;
    let mut ledger = Ledger::default();
    let mut max_cell_exponent = 0.0_f64;
    let mut max_coupling_iterations = 0usize;
    let mut max_balance_error = 0.0_f64;
    let mut max_ang_err = 0.0_f64;
    let mut max_energy_err = 0.0_f64;

    let mut snap_idx = 0usize;
    let mut record_snapshot = |time_s: f64,
                               light: &[f64],
                               heavy: &[f64],
                               li: f64,
                               ln: f64,
                               ledger: &Ledger| {
        let base = 3 + snap_idx * rec_len;
        out[base] = time_s;
        out[base + 1] = li;
        out[base + 2] = ln;
        out[base + 3] = ledger.drive_impulse;
        out[base + 4] = ledger.drag_impulse;
        out[base + 5] = ledger.ion_phase;
        out[base + 6] = ledger.neutral_phase;
        out[base + 7] = ledger.drive_work_j;
        out[base + 8] = ledger.slip_dissipation_j;
        out[base + 9] = ledger.drag_dissipation_j;
        out[base + 10] = ledger.redistribution_work_j;
        out[base + 11] = ledger.numerical_dissipation_j;
        out[base + 12..base + 12 + n].copy_from_slice(light);
        out[base + 12 + n..base + 12 + 2 * n].copy_from_slice(heavy);
        snap_idx += 1;

        let bl = (sum_slice(light) - 1.0).abs();
        let bh = (sum_slice(heavy) - 1.0).abs();
        max_balance_error = max_balance_error.max(bl).max(bh);

        let in_kg_m2 = model.inertia(light, heavy);
        let ion_rad_s = li / model.ii;
        let neutral_rad_s = ln / in_kg_m2;
        let ang_res = li + ln - ledger.drive_impulse + ledger.drag_impulse;
        let ang_scale =
            li.abs() + ln.abs() + ledger.drive_impulse.abs() + ledger.drag_impulse.abs();
        max_ang_err = max_ang_err.max(relative_error(ang_res, ang_scale));

        let kinetic_j = 0.5 * (li * ion_rad_s + ln * neutral_rad_s);
        let e_res = kinetic_j - ledger.drive_work_j
            + ledger.slip_dissipation_j
            + ledger.drag_dissipation_j
            + ledger.redistribution_work_j
            + ledger.numerical_dissipation_j;
        let e_scale = kinetic_j
            + ledger.drive_work_j.abs()
            + ledger.slip_dissipation_j
            + ledger.drag_dissipation_j
            + ledger.redistribution_work_j.abs()
            + ledger.numerical_dissipation_j;
        max_energy_err = max_energy_err.max(relative_error(e_res, e_scale));
    };

    record_snapshot(0.0, &light, &heavy, li, ln, &ledger);

    let dt = params.duration_s / (params.steps as f64);
    let stride = 1usize.max(params.steps.div_ceil(100));
    let max_m = params.ml.max(params.mh);
    let mut bufs = CoupledEvalBuffers::new(n);

    if params.duration_s > 0.0 {
        for j in 0..params.steps {
            let next = advance_coupled_step_inplace(
                &model,
                &light,
                &heavy,
                li,
                ln,
                dt,
                GasTempMode::Isothermal(params.gas_k),
                &mut bufs,
            )?;
            light.copy_from_slice(&bufs.light);
            heavy.copy_from_slice(&bufs.heavy);
            li = next.li1;
            ln = next.ln1;
            if next.iterations > max_coupling_iterations {
                max_coupling_iterations = next.iterations;
            }
            ledger.drive_impulse += next.drive_impulse;
            ledger.drag_impulse += next.drag_impulse;
            ledger.ion_phase += dt * next.ion_rad_s;
            ledger.neutral_phase += dt * next.neutral_rad_s;
            ledger.drive_work_j += next.energy.drive_work_j;
            ledger.slip_dissipation_j += next.energy.slip_dissipation_j;
            ledger.drag_dissipation_j += next.energy.drag_dissipation_j;
            ledger.redistribution_work_j += next.energy.redistribution_work_j;
            ledger.numerical_dissipation_j += next.energy.numerical_dissipation_j;

            let v_wall = next.neutral_rad_s * params.radius_m;
            let cell_exp = max_m * (v_wall * v_wall) / (2.0 * K_BOLTZMANN * params.gas_k * (n as f64));
            if cell_exp > max_cell_exponent {
                max_cell_exponent = cell_exp;
            }
            if (j + 1) % stride == 0 || j == params.steps - 1 {
                record_snapshot(((j + 1) as f64) * dt, &light, &heavy, li, ln, &ledger);
            }
        }
    }

    if !max_balance_error.is_finite() || max_balance_error > 2e-8 {
        return Err(ERR_BUDGET);
    }
    if !max_ang_err.is_finite()
        || !max_energy_err.is_finite()
        || max_ang_err > 2e-8
        || max_energy_err > 2e-8
    {
        return Err(ERR_BUDGET);
    }

    out[0] = snap_idx as f64;
    out[1] = max_cell_exponent;
    out[2] = max_coupling_iterations as f64;
    Ok(())
}

// ---------------------------------------------------------------------------
// Full operation simulation (simulateFuelOperation) across all 4 modes
// ---------------------------------------------------------------------------

#[derive(Clone, Copy)]
struct OperationEvent {
    time_s: f64,
    current_a: f64,
}

#[derive(Clone)]
struct OperationParams {
    cells: usize,
    steps: usize,
    duration_s: f64,
    radius_m: f64,
    length_m: f64,
    magnetic_t: f64,
    drive_inner_fraction: f64,
    conductivity_sm: f64,
    initial_gas_k: f64,
    initial_wall_k: f64,
    pressure_pa: f64,
    light_fraction: f64,
    diffusivity_m2_s: f64,
    ml: f64,
    mh: f64,
    ii: f64,
    nn: f64,
    gamma: f64,
    drag: f64,
    initial_current_a: f64,
    /// 0 = isothermal, 1 = lumped gas + bulk liner, 2 = lumped gas + radial W liner, 3 = spatial gas + radial W liner
    thermal_mode: u32,
    wall_capacity_jk: f64,
    gas_wall_wk: f64,
    cooling_wk: f64,
    coolant_k: f64,
    liner_thickness_m: f64,
    liner_cells: usize,
    gas_conductivity_wmk: f64,
    accuracy_enabled: bool,
    rel_tol: f64,
    temp_tol_k: f64,
}

#[derive(Clone)]
struct OpState {
    light: Vec<f64>,
    heavy: Vec<f64>,
    li: f64,
    ln: f64,
    ledger: Ledger,
    gas_k: f64,
    wall_k: f64,
    ohmic_energy_j: f64,
    cooling_energy_j: f64,
    liner_energy: Vec<f64>,
    gas_energy: Vec<f64>,
    max_cell_exponent: f64,
    max_coupling_iterations: usize,
}

struct ObservedPoint {
    ion_rad_s: f64,
    neutral_rad_s: f64,
    neutral_inertia_kg_m2: f64,
    ion_phase: f64,
    neutral_phase: f64,
    light_cdf: Vec<f64>,
    heavy_cdf: Vec<f64>,
    gas_temp_k: Vec<f64>,
    liner_temp_k: Vec<f64>,
    ledger: Ledger,
    ohmic_energy_j: f64,
    cooling_energy_j: f64,
    max_balance_err: f64,
    ang_rel_err: f64,
    energy_rel_err: f64,
}

struct OperationOutput {
    records: Vec<f64>,
    checkpoint_count: usize,
    record_len: usize,
    max_cell_exponent: f64,
    max_coupling_iterations: usize,
    accepted_pairs: usize,
    rejected_steps: usize,
    max_error_ratio: f64,
}

fn fuel_temporal_error(
    coarse: &ObservedPoint,
    fine: &ObservedPoint,
    rtol: f64,
    atol: f64,
    initial_gas_k: f64,
    initial_wall_k: f64,
    initial_gas_energy_j: f64,
) -> Result<f64, i32> {
    let mut error = 0.0_f64;
    let update = |err: &mut f64, e: f64| {
        if e > *err || e.is_nan() {
            *err = e;
        }
    };
    let compare = |err: &mut f64, a: f64, b: f64, floor: f64| {
        let e = (a - b).abs() / (rtol * floor.max(a.abs()).max(b.abs()));
        update(err, e);
    };
    compare(&mut error, coarse.ion_rad_s, fine.ion_rad_s, 1.0);
    compare(&mut error, coarse.neutral_rad_s, fine.neutral_rad_s, 1.0);
    compare(&mut error, coarse.ion_phase, fine.ion_phase, 1.0);
    compare(&mut error, coarse.neutral_phase, fine.neutral_phase, 1.0);
    for i in 0..fine.light_cdf.len() {
        let a = coarse.light_cdf[i];
        let b = fine.light_cdf[i];
        update(&mut error, (a - b).abs() / (1e-7 + rtol * a.abs().max(b.abs())));
    }
    for i in 0..fine.heavy_cdf.len() {
        let a = coarse.heavy_cdf[i];
        let b = fine.heavy_cdf[i];
        update(&mut error, (a - b).abs() / (1e-7 + rtol * a.abs().max(b.abs())));
    }
    for i in 0..fine.gas_temp_k.len() {
        let a = coarse.gas_temp_k[i];
        let b = fine.gas_temp_k[i];
        let e = (a - b).abs()
            / (atol + rtol * 0.1_f64.max((a - initial_gas_k).abs()).max((b - initial_gas_k).abs()));
        update(&mut error, e);
    }
    for i in 0..fine.liner_temp_k.len() {
        let a = coarse.liner_temp_k[i];
        let b = fine.liner_temp_k[i];
        let e = (a - b).abs()
            / (atol
                + rtol
                    * 0.1_f64
                        .max((a - initial_wall_k).abs())
                        .max((b - initial_wall_k).abs()));
        update(&mut error, e);
    }
    compare(
        &mut error,
        coarse.ledger.drive_work_j,
        fine.ledger.drive_work_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.ledger.slip_dissipation_j,
        fine.ledger.slip_dissipation_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.ledger.drag_dissipation_j,
        fine.ledger.drag_dissipation_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.ledger.redistribution_work_j,
        fine.ledger.redistribution_work_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.ledger.numerical_dissipation_j,
        fine.ledger.numerical_dissipation_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.ohmic_energy_j,
        fine.ohmic_energy_j,
        initial_gas_energy_j,
    );
    compare(
        &mut error,
        coarse.cooling_energy_j,
        fine.cooling_energy_j,
        initial_gas_energy_j,
    );
    if !error.is_finite() {
        return Err(ERR_TIME_CONTROL);
    }
    Ok(error)
}

fn simulate_operation_core(
    p: &OperationParams,
    events: &[OperationEvent],
    start_time_s: f64,
    mut state: OpState,
) -> Result<OperationOutput, i32> {
    let n = p.cells;
    if !(2..=MAX_CELLS).contains(&n)
        || !(1..=MAX_STEPS).contains(&p.steps)
        || events.len() > MAX_EVENTS
        || !is_nonneg_finite(p.duration_s)
        || !is_nonneg_finite(start_time_s)
        || start_time_s > p.duration_s
        || !is_pos_finite(p.radius_m)
        || !is_pos_finite(p.length_m)
        || !is_nonneg_finite(p.magnetic_t)
        || !p.drive_inner_fraction.is_finite()
        || p.drive_inner_fraction <= 0.0
        || p.drive_inner_fraction >= 1.0
        || !is_pos_finite(p.conductivity_sm)
        || !is_pos_finite(p.initial_gas_k)
        || !is_pos_finite(p.pressure_pa)
        || !p.light_fraction.is_finite()
        || p.light_fraction < 0.0
        || p.light_fraction > 1.0
        || !is_nonneg_finite(p.diffusivity_m2_s)
        || !is_pos_finite(p.ml)
        || !is_pos_finite(p.mh)
        || !is_pos_finite(p.ii)
        || !is_pos_finite(p.nn)
        || !is_nonneg_finite(p.gamma)
        || !is_nonneg_finite(p.drag)
        || !is_nonneg_finite(p.initial_current_a)
        || p.thermal_mode > 3
    {
        return Err(ERR_INVALID_ARG);
    }
    let thermal_enabled = p.thermal_mode > 0;
    let has_liner = p.thermal_mode >= 2;
    let has_spatial_gas = p.thermal_mode == 3;
    if thermal_enabled {
        if !is_pos_finite(p.initial_wall_k)
            || !is_pos_finite(p.wall_capacity_jk)
            || !is_pos_finite(p.coolant_k)
            || !is_nonneg_finite(p.gas_wall_wk)
            || !is_nonneg_finite(p.cooling_wk)
        {
            return Err(ERR_INVALID_ARG);
        }
    }
    if p.accuracy_enabled {
        if !has_spatial_gas
            || !p.rel_tol.is_finite()
            || !(1e-7..=0.01).contains(&p.rel_tol)
            || !p.temp_tol_k.is_finite()
            || !(1e-7..=1.0).contains(&p.temp_tol_k)
        {
            return Err(ERR_INVALID_ARG);
        }
    }
    let mut prev_event_t = -1.0_f64;
    for ev in events {
        if !ev.time_s.is_finite()
            || ev.time_s < 0.0
            || ev.time_s > p.duration_s
            || ev.time_s <= prev_event_t
            || !ev.current_a.is_finite()
            || ev.current_a < 0.0
            || ev.current_a > 0.2
        {
            return Err(ERR_INVALID_ARG);
        }
        prev_event_t = ev.time_s;
    }

    let liner = if has_liner {
        Some(LinerGrid::create(
            p.radius_m,
            p.length_m,
            p.liner_thickness_m,
            p.liner_cells,
        )?)
    } else {
        None
    };
    let nw = liner.as_ref().map_or(0, |g| g.masses_kg.len());
    if has_liner && state.liner_energy.len() != nw {
        return Err(ERR_INVALID_ARG);
    }
    if has_spatial_gas && state.gas_energy.len() != n {
        return Err(ERR_INVALID_ARG);
    }

    let number =
        p.pressure_pa * std::f64::consts::PI * (p.radius_m * p.radius_m) * p.length_m
            / (K_BOLTZMANN * p.initial_gas_k);
    let capacity = 1.5 * number * K_BOLTZMANN;
    let initial_liner_energy = if let Some(ref g) = liner {
        sum_slice(&g.initial_energy(p.initial_wall_k)?)
    } else {
        p.wall_capacity_jk * p.initial_wall_k
    };
    let initial_energy = capacity * p.initial_gas_k + initial_liner_energy;

    let base_model = CoupledModel {
        radius_m: p.radius_m,
        light_fraction: p.light_fraction,
        diffusivity_m2_s: p.diffusivity_m2_s,
        ml: p.ml,
        mh: p.mh,
        ii: p.ii,
        nn: p.nn,
        gamma: p.gamma,
        drag: p.drag,
        torque: 0.0,
    };
    let boundary = LinerBoundary {
        gas_wall_wk: p.gas_wall_wk,
        cooling_wk: p.cooling_wk,
        coolant_k: p.coolant_k,
    };

    // Layout per checkpoint:
    // 20 scalar header values + light[n] + heavy[n] + (if has_liner: liner_energy[nw] + liner_temp[nw]) + (if has_spatial_gas: gas_energy[n])
    let record_len =
        20 + 2 * n + (if has_liner { 2 * nw } else { 0 }) + (if has_spatial_gas { n } else { 0 });
    struct CheckpointSink {
        records: Vec<f64>,
        checkpoint_count: usize,
        max_balance_error: f64,
        max_ang_err: f64,
        max_energy_err: f64,
        last_neutral_inertia: f64,
        has_liner: bool,
        has_spatial_gas: bool,
    }
    impl CheckpointSink {
        fn push(
            &mut self,
            time_s: f64,
            current_a: f64,
            save_snapshot: bool,
            s: &OpState,
            obs: &ObservedPoint,
        ) {
            self.records.push(time_s);
            self.records.push(if save_snapshot { 1.0 } else { 0.0 });
            self.records.push(current_a);
            self.records.push(s.max_cell_exponent);
            self.records.push(s.max_coupling_iterations as f64);
            self.records.push(s.li);
            self.records.push(s.ln);
            self.records.push(s.ledger.drive_impulse);
            self.records.push(s.ledger.drag_impulse);
            self.records.push(s.ledger.ion_phase);
            self.records.push(s.ledger.neutral_phase);
            self.records.push(s.ledger.drive_work_j);
            self.records.push(s.ledger.slip_dissipation_j);
            self.records.push(s.ledger.drag_dissipation_j);
            self.records.push(s.ledger.redistribution_work_j);
            self.records.push(s.ledger.numerical_dissipation_j);
            self.records.push(s.gas_k);
            self.records.push(s.wall_k);
            self.records.push(s.ohmic_energy_j);
            self.records.push(s.cooling_energy_j);
            self.records.extend_from_slice(&s.light);
            self.records.extend_from_slice(&s.heavy);
            if self.has_liner {
                self.records.extend_from_slice(&s.liner_energy);
                self.records.extend_from_slice(&obs.liner_temp_k);
            }
            if self.has_spatial_gas {
                self.records.extend_from_slice(&s.gas_energy);
            }
            self.checkpoint_count += 1;
            self.last_neutral_inertia = obs.neutral_inertia_kg_m2;
            self.max_balance_error = self.max_balance_error.max(obs.max_balance_err);
            self.max_ang_err = self.max_ang_err.max(obs.ang_rel_err);
            self.max_energy_err = self.max_energy_err.max(obs.energy_rel_err);
        }
    }
    let mut sink = CheckpointSink {
        records: Vec::with_capacity((p.steps + 64) * record_len),
        checkpoint_count: 0,
        max_balance_error: 0.0,
        max_ang_err: 0.0,
        max_energy_err: 0.0,
        last_neutral_inertia: base_model.inertia(&state.light, &state.heavy),
        has_liner,
        has_spatial_gas,
    };

    let mut current = p.initial_current_a;
    let mut event_index = 0usize;

    let observe = |s: &OpState| -> Result<ObservedPoint, i32> {
        let neutral_inertia_kg_m2 = base_model.inertia(&s.light, &s.heavy);
        let ion_rad_s = s.li / p.ii;
        let neutral_rad_s = s.ln / neutral_inertia_kg_m2;
        let bl = (sum_slice(&s.light) - 1.0).abs();
        let bh = (sum_slice(&s.heavy) - 1.0).abs();
        let max_balance_err = bl.max(bh);
        let ang_res = s.li + s.ln - s.ledger.drive_impulse + s.ledger.drag_impulse;
        let ang_scale = s.li.abs()
            + s.ln.abs()
            + s.ledger.drive_impulse.abs()
            + s.ledger.drag_impulse.abs();
        let ang_rel_err = relative_error(ang_res, ang_scale);
        let kinetic_j = 0.5 * (s.li * ion_rad_s + s.ln * neutral_rad_s);
        let e_res = kinetic_j - s.ledger.drive_work_j
            + s.ledger.slip_dissipation_j
            + s.ledger.drag_dissipation_j
            + s.ledger.redistribution_work_j
            + s.ledger.numerical_dissipation_j;
        let e_scale = kinetic_j
            + s.ledger.drive_work_j.abs()
            + s.ledger.slip_dissipation_j
            + s.ledger.drag_dissipation_j
            + s.ledger.redistribution_work_j.abs()
            + s.ledger.numerical_dissipation_j;
        let energy_rel_err = relative_error(e_res, e_scale);

        let mut liner_temp_k = Vec::new();
        let mut liner_energy_j = p.wall_capacity_jk * s.wall_k;
        if let Some(ref g) = liner {
            let ls = compute_liner_state(g, &s.liner_energy)?;
            liner_energy_j = ls.energy_j;
            liner_temp_k = ls.temperature_k;
        }

        let mut gas_temp_k = Vec::new();
        let mut gas_energy_j = capacity * s.gas_k;
        if has_spatial_gas {
            gas_temp_k = Vec::with_capacity(n);
            let mut sum_u = 0.0;
            for i in 0..n {
                let count =
                    number * (p.light_fraction * s.light[i] + (1.0 - p.light_fraction) * s.heavy[i]);
                let u = s.gas_energy[i];
                if !is_pos_finite(count) || !is_pos_finite(u) {
                    return Err(ERR_THERMAL);
                }
                let t = u / (1.5 * K_BOLTZMANN * count);
                if !is_pos_finite(t) {
                    return Err(ERR_THERMAL);
                }
                gas_temp_k.push(t);
                sum_u += u;
            }
            gas_energy_j = sum_u;
        }

        if thermal_enabled {
            let residual_j = kinetic_j + gas_energy_j + liner_energy_j
                - initial_energy
                - s.ledger.drive_work_j
                - s.ohmic_energy_j
                + s.cooling_energy_j
                + s.ledger.numerical_dissipation_j;
            let scale = initial_energy
                + s.ledger.drive_work_j.abs()
                + s.ohmic_energy_j
                + s.cooling_energy_j.abs()
                + kinetic_j;
            let rel = residual_j.abs() / scale;
            if !rel.is_finite() || rel > 2e-8 {
                return Err(ERR_BUDGET);
            }
        }

        let mut light_cdf = Vec::new();
        let mut heavy_cdf = Vec::new();
        if p.accuracy_enabled {
            light_cdf = Vec::with_capacity(n + 1);
            heavy_cdf = Vec::with_capacity(n + 1);
            light_cdf.push(0.0);
            heavy_cdf.push(0.0);
            for i in 0..n {
                light_cdf.push(light_cdf[i] + s.light[i]);
                heavy_cdf.push(heavy_cdf[i] + s.heavy[i]);
            }
        }

        Ok(ObservedPoint {
            ion_rad_s,
            neutral_rad_s,
            neutral_inertia_kg_m2,
            ion_phase: s.ledger.ion_phase,
            neutral_phase: s.ledger.neutral_phase,
            light_cdf,
            heavy_cdf,
            gas_temp_k,
            liner_temp_k,
            ledger: s.ledger,
            ohmic_energy_j: s.ohmic_energy_j,
            cooling_energy_j: s.cooling_energy_j,
            max_balance_err,
            ang_rel_err,
            energy_rel_err,
        })
    };

    let mut bufs = CoupledEvalBuffers::new(n);
    let max_m = p.ml.max(p.mh);

    let advance_one = |dt_s: f64, current_a: f64, s: &mut OpState, bufs: &mut CoupledEvalBuffers| -> Result<(), i32> {
        let torque = current_a * p.magnetic_t * (p.radius_m * p.radius_m)
            * (1.0 - p.drive_inner_fraction * p.drive_inner_fraction)
            / 2.0;
        let ohmic = dt_s * (current_a * current_a) * (1.0 / p.drive_inner_fraction).ln()
            / (2.0 * std::f64::consts::PI * p.length_m * p.conductivity_sm);
        let mut step_model = base_model;
        step_model.torque = torque;

        let next = if has_spatial_gas {
            let g = liner.as_ref().ok_or(ERR_INVALID_ARG)?;
            let res = advance_mixture_thermal(
                g,
                &s.liner_energy,
                &s.gas_energy,
                &s.light,
                &s.heavy,
                s.li,
                s.ln,
                number,
                &step_model,
                p.length_m,
                dt_s,
                boundary,
                p.gas_conductivity_wmk,
                ohmic,
                capacity,
                s.gas_k,
                bufs,
            )?;
            s.gas_energy = res.gas_energy_j;
            s.gas_k = res.mean_gas_k;
            s.wall_k = res.liner.mean_k;
            s.liner_energy = res.liner.cell_energy_j;
            s.cooling_energy_j += res.cooling_energy_j;
            s.ohmic_energy_j += ohmic;
            s.light = res.coupled.light_mass;
            s.heavy = res.coupled.heavy_mass;
            CoupledStepScalars {
                neutral_inertia_kg_m2: res.coupled.neutral_inertia_kg_m2,
                ion_rad_s: res.coupled.ion_rad_s,
                neutral_rad_s: res.coupled.neutral_rad_s,
                li1: res.coupled.li1,
                ln1: res.coupled.ln1,
                drive_impulse: res.coupled.drive_impulse,
                drag_impulse: res.coupled.drag_impulse,
                energy: res.coupled.energy,
                iterations: res.coupled.iterations,
            }
        } else if has_liner {
            let g = liner.as_ref().ok_or(ERR_INVALID_ARG)?;
            let old_light = &s.light;
            let old_heavy = &s.heavy;
            let li0 = s.li;
            let ln0 = s.ln;
            let res = advance_thermal(
                g,
                &s.liner_energy,
                s.gas_k,
                Some(capacity),
                dt_s,
                boundary,
                |temp_k| {
                    let step = advance_coupled_step_inplace(
                        &step_model,
                        old_light,
                        old_heavy,
                        li0,
                        ln0,
                        dt_s,
                        GasTempMode::Isothermal(temp_k),
                        bufs,
                    )?;
                    let e = step.energy;
                    Ok(ThermalSource {
                        gas_energy_j: e.slip_dissipation_j + e.redistribution_work_j + ohmic,
                        drag_energy_j: e.drag_dissipation_j,
                        payload: step,
                    })
                },
            )?;
            s.gas_k = res.gas_k;
            s.wall_k = res.liner.mean_k;
            s.liner_energy = res.liner.cell_energy_j;
            s.cooling_energy_j += res.cooling_energy_j;
            s.ohmic_energy_j += ohmic;
            s.light.copy_from_slice(&bufs.light);
            s.heavy.copy_from_slice(&bufs.heavy);
            res.payload
        } else if thermal_enabled {
            let cw = p.wall_capacity_jk;
            let g_wk = dt_s * p.gas_wall_wk;
            let h_wk = dt_s * p.cooling_wk;
            let denom = cw + g_wk + h_wk;
            let old_gas_k = s.gas_k;
            let old_wall_k = s.wall_k;
            let old_light = &s.light;
            let old_heavy = &s.heavy;
            let li0 = s.li;
            let ln0 = s.ln;

            let eval_lumped = |temp_k: f64, bufs: &mut CoupledEvalBuffers| -> Result<(f64, f64, CoupledStepScalars), i32> {
                let step = advance_coupled_step_inplace(
                    &step_model,
                    old_light,
                    old_heavy,
                    li0,
                    ln0,
                    dt_s,
                    GasTempMode::Isothermal(temp_k),
                    bufs,
                )?;
                let e = step.energy;
                let wall = (cw * old_wall_k + e.drag_dissipation_j + g_wk * temp_k + h_wk * p.coolant_k) / denom;
                let exchange = g_wk
                    * (cw * (temp_k - old_wall_k)
                        + h_wk * (temp_k - p.coolant_k)
                        - e.drag_dissipation_j)
                    / denom;
                let residual = capacity * (temp_k - old_gas_k) + exchange
                    - e.slip_dissipation_j
                    - e.redistribution_work_j
                    - ohmic;
                Ok((wall, residual, step))
            };

            let mut lo = 1e-6_f64;
            let mut hi = old_gas_k.max(old_wall_k).max(p.coolant_k).max(1.0);
            let (_, low_res, _) = eval_lumped(lo, bufs)?;
            let (mut high_wall, mut high_res, mut high_step) = eval_lumped(hi, bufs)?;
            let mut bracket_iters = 0usize;
            while high_res < 0.0 && bracket_iters < 60 {
                bracket_iters += 1;
                hi *= 2.0;
                let (w, r, st) = eval_lumped(hi, bufs)?;
                high_wall = w;
                high_res = r;
                high_step = st;
            }
            if low_res > 0.0 || high_res < 0.0 || !high_res.is_finite() {
                return Err(ERR_THERMAL);
            }
            let tol = (2e-12
                * (capacity * old_gas_k)
                    .max(high_step.energy.drive_work_j.abs())
                    .max(ohmic)
                    .max(1e-20))
            .max(
                32.0 * f64::EPSILON
                    * (capacity + g_wk * (cw + h_wk) / denom)
                    * old_gas_k.max(old_wall_k).max(p.coolant_k).max(hi),
            );
            let mut chosen_t = hi;
            let mut chosen_wall = high_wall;
            let mut chosen_res = high_res;
            let mut chosen_step = high_step;
            for _ in 0..80 {
                let t = (lo + hi) / 2.0;
                let (w, r, st) = eval_lumped(t, bufs)?;
                chosen_t = t;
                chosen_wall = w;
                chosen_res = r;
                chosen_step = st;
                if chosen_res.abs() <= tol {
                    break;
                }
                if chosen_res > 0.0 {
                    hi = t;
                } else {
                    lo = t;
                }
            }
            if !chosen_res.is_finite() || chosen_res.abs() > tol {
                return Err(ERR_THERMAL);
            }
            s.cooling_energy_j += h_wk
                * (cw * (old_wall_k - p.coolant_k)
                    + chosen_step.energy.drag_dissipation_j
                    + g_wk * (chosen_t - p.coolant_k))
                / denom;
            s.gas_k = chosen_t;
            s.wall_k = chosen_wall;
            s.ohmic_energy_j += ohmic;
            s.light.copy_from_slice(&bufs.light);
            s.heavy.copy_from_slice(&bufs.heavy);
            chosen_step
        } else {
            let step = advance_coupled_step_inplace(
                &step_model,
                &s.light,
                &s.heavy,
                s.li,
                s.ln,
                dt_s,
                GasTempMode::Isothermal(s.gas_k),
                bufs,
            )?;
            s.light.copy_from_slice(&bufs.light);
            s.heavy.copy_from_slice(&bufs.heavy);
            step
        };

        if (next.ion_rad_s * p.radius_m).abs() >= ION_SPEED_LIMIT_MS {
            return Err(ERR_RELATIVISTIC);
        }
        s.li = next.li1;
        s.ln = next.ln1;
        if next.iterations > s.max_coupling_iterations {
            s.max_coupling_iterations = next.iterations;
        }
        s.ledger.drive_impulse += next.drive_impulse;
        s.ledger.drag_impulse += next.drag_impulse;
        s.ledger.ion_phase += dt_s * next.ion_rad_s;
        s.ledger.neutral_phase += dt_s * next.neutral_rad_s;
        s.ledger.drive_work_j += next.energy.drive_work_j;
        s.ledger.slip_dissipation_j += next.energy.slip_dissipation_j;
        s.ledger.drag_dissipation_j += next.energy.drag_dissipation_j;
        s.ledger.redistribution_work_j += next.energy.redistribution_work_j;
        s.ledger.numerical_dissipation_j += next.energy.numerical_dissipation_j;

        let min_gas_k = if has_spatial_gas {
            let mut m_t = f64::INFINITY;
            for i in 0..n {
                let count =
                    number * (p.light_fraction * s.light[i] + (1.0 - p.light_fraction) * s.heavy[i]);
                let t = s.gas_energy[i] / (1.5 * K_BOLTZMANN * count);
                if t < m_t {
                    m_t = t;
                }
            }
            m_t
        } else {
            s.gas_k
        };
        let v_wall = next.neutral_rad_s * p.radius_m;
        let cell_exp = max_m * (v_wall * v_wall) / (2.0 * K_BOLTZMANN * min_gas_k * (n as f64));
        if cell_exp > s.max_cell_exponent {
            s.max_cell_exponent = cell_exp;
        }
        Ok(())
    };

    // Apply events at start time and capture initial point
    while event_index < events.len() && events[event_index].time_s <= start_time_s {
        current = events[event_index].current_a;
        event_index += 1;
    }
    let start_obs = observe(&state)?;
    sink.push(start_time_s, current, true, &state, &start_obs);

    let mut time = start_time_s;
    let mut transient_start = start_time_s;
    let mut relaxation_s =
        1.0 / (p.gamma / p.ii + p.gamma / sink.last_neutral_inertia + p.drag / p.nn);
    let mut proposal_s = f64::INFINITY;
    let mut attempts = 0usize;
    let mut accepted_pairs = 0usize;
    let mut rejected_steps = 0usize;
    let mut max_error_ratio = 0.0_f64;

    let dt = p.duration_s / (p.steps as f64);
    let stride = 1usize.max(p.steps.div_ceil(100));

    let mut advance_to = |target: f64,
                          time: &mut f64,
                          current: f64,
                          transient_start: f64,
                          relaxation_s: f64,
                          proposal_s: &mut f64,
                          attempts: &mut usize,
                          accepted_pairs: &mut usize,
                          rejected_steps: &mut usize,
                          max_error_ratio: &mut f64,
                          state: &mut OpState,
                          sink: &mut CheckpointSink|
     -> Result<(), i32> {
        while *time < target {
            let mut next = target.min(
                *time + (*time - transient_start + relaxation_s) * 8.0 / (p.steps as f64),
            );
            if p.accuracy_enabled {
                next = next.min(*time + *proposal_s);
            }
            if next <= *time {
                return Err(ERR_TIME_CONTROL);
            }
            if p.accuracy_enabled {
                *attempts += 1;
                if *attempts > 100000 {
                    return Err(ERR_TIME_CONTROL);
                }
                let before = state.clone();
                let h = next - *time;
                let midpoint = *time + h / 2.0;
                if midpoint <= *time || midpoint >= next {
                    return Err(ERR_TIME_CONTROL);
                }
                advance_one(h, current, state, &mut bufs)?;
                let coarse = observe(state)?;
                *state = before.clone();

                advance_one(midpoint - *time, current, state, &mut bufs)?;
                let half_state = state.clone();
                let half = observe(state)?;

                advance_one(next - midpoint, current, state, &mut bufs)?;
                let fine = observe(state)?;

                let err = fuel_temporal_error(
                    &coarse,
                    &fine,
                    p.rel_tol,
                    p.temp_tol_k,
                    p.initial_gas_k,
                    p.initial_wall_k,
                    capacity * p.initial_gas_k,
                )?;
                *proposal_s = h * (0.9 / err.max(1e-12).sqrt()).clamp(0.2, 2.0);
                if err > 1.0 {
                    *rejected_steps += 1;
                    *state = before;
                    continue;
                }
                *accepted_pairs += 1;
                if err > *max_error_ratio {
                    *max_error_ratio = err;
                }
                sink.push(midpoint, current, false, &half_state, &half);
                *time = next;
                if *time < target {
                    sink.push(*time, current, false, state, &fine);
                }
                continue;
            }
            advance_one(next - *time, current, state, &mut bufs)?;
            *time = next;
            if *time < target {
                let obs = observe(state)?;
                sink.push(*time, current, false, state, &obs);
            }
        }
        Ok(())
    };

    if p.duration_s > 0.0 {
        for j in 1..=p.steps {
            let target = if j == p.steps {
                p.duration_s
            } else if has_spatial_gas {
                let frac = (j as f64) / (p.steps as f64);
                p.duration_s * frac * frac
            } else {
                (j as f64) * dt
            };
            if target <= start_time_s {
                continue;
            }
            while event_index < events.len() && events[event_index].time_s <= target {
                let event_time = events[event_index].time_s;
                advance_to(
                    event_time,
                    &mut time,
                    current,
                    transient_start,
                    relaxation_s,
                    &mut proposal_s,
                    &mut attempts,
                    &mut accepted_pairs,
                    &mut rejected_steps,
                    &mut max_error_ratio,
                    &mut state,
                    &mut sink,
                )?;
                while event_index < events.len() && events[event_index].time_s <= time {
                    current = events[event_index].current_a;
                    event_index += 1;
                }
                let obs = observe(&state)?;
                sink.push(time, current, true, &state, &obs);
                transient_start = time;
                proposal_s = f64::INFINITY;
                relaxation_s =
                    1.0 / (p.gamma / p.ii + p.gamma / sink.last_neutral_inertia + p.drag / p.nn);
            }
            if target > time {
                advance_to(
                    target,
                    &mut time,
                    current,
                    transient_start,
                    relaxation_s,
                    &mut proposal_s,
                    &mut attempts,
                    &mut accepted_pairs,
                    &mut rejected_steps,
                    &mut max_error_ratio,
                    &mut state,
                    &mut sink,
                )?;
                let obs = observe(&state)?;
                sink.push(time, current, j % stride == 0 || j == p.steps, &state, &obs);
            }
        }
    }

    if !sink.max_balance_error.is_finite()
        || !sink.max_ang_err.is_finite()
        || !sink.max_energy_err.is_finite()
        || sink.max_balance_error > 2e-8
        || sink.max_ang_err > 2e-8
        || sink.max_energy_err > 2e-8
    {
        return Err(ERR_BUDGET);
    }

    Ok(OperationOutput {
        records: sink.records,
        checkpoint_count: sink.checkpoint_count,
        record_len,
        max_cell_exponent: state.max_cell_exponent,
        max_coupling_iterations: state.max_coupling_iterations,
        accepted_pairs,
        rejected_steps,
        max_error_ratio,
    })
}

// ---------------------------------------------------------------------------
// C-ABI WASM exports
// ---------------------------------------------------------------------------

#[inline]
fn valid_len(len: usize) -> bool {
    len <= (isize::MAX as usize) / std::mem::size_of::<f64>()
}

/// # Safety
/// `mass_ptr` and `out_ptr` must point to valid, non-overlapping `f64` buffers of length `n`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fuel_transport_advance_radial(
    mass_ptr: *const f64,
    n: usize,
    beta: f64,
    diffusion_rate_s: f64,
    dt_s: f64,
    out_ptr: *mut f64,
) -> i32 {
    if mass_ptr.is_null() || out_ptr.is_null() || !(2..=MAX_CELLS).contains(&n) {
        return ERR_INVALID_ARG;
    }
    let (mass, out) = unsafe {
        (
            std::slice::from_raw_parts(mass_ptr, n),
            std::slice::from_raw_parts_mut(out_ptr, n),
        )
    };
    let mut scratch = RadialScratch::new(n);
    match advance_radial_mass_with_scratch(mass, beta, diffusion_rate_s, dt_s, out, &mut scratch) {
        Ok(()) => 0,
        Err(code) => code,
    }
}

/// # Safety
/// Buffers must be valid, aligned, and non-overlapping:
/// - `params_ptr`: length 13 `[n, radiusM, gasK, lightFraction, diffusivityM2S, ml, mh, ii, nn, gamma, drag, torque, dtS]`
/// - `state_in_ptr`: length `2*n + 2` `[lightMass[0..n], heavyMass[0..n], li0, ln0]`
/// - `state_out_ptr`: length `2*n + 13` `[lightMass[0..n], heavyMass[0..n], neutralInertia, ionRadS, neutralRadS, li1, ln1, driveImpulse, dragImpulse, driveWork, slipDiss, dragDiss, redistWork, numDiss, iterations]`
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fuel_transport_advance_coupled(
    params_ptr: *const f64,
    params_len: usize,
    state_in_ptr: *const f64,
    state_in_len: usize,
    state_out_ptr: *mut f64,
    state_out_len: usize,
) -> i32 {
    if params_ptr.is_null()
        || state_in_ptr.is_null()
        || state_out_ptr.is_null()
        || params_len != 13
        || !valid_len(state_in_len)
        || !valid_len(state_out_len)
    {
        return ERR_INVALID_ARG;
    }
    let params = unsafe { std::slice::from_raw_parts(params_ptr, params_len) };
    let Some(n) = is_safe_int_in_range(params[0], 2, MAX_CELLS) else {
        return ERR_INVALID_ARG;
    };
    if state_in_len != 2 * n + 2 || state_out_len != 2 * n + 13 {
        return ERR_INVALID_ARG;
    }
    let state_in = unsafe { std::slice::from_raw_parts(state_in_ptr, state_in_len) };
    let state_out = unsafe { std::slice::from_raw_parts_mut(state_out_ptr, state_out_len) };
    let model = CoupledModel {
        radius_m: params[1],
        light_fraction: params[3],
        diffusivity_m2_s: params[4],
        ml: params[5],
        mh: params[6],
        ii: params[7],
        nn: params[8],
        gamma: params[9],
        drag: params[10],
        torque: params[11],
    };
    let mut bufs = CoupledEvalBuffers::new(n);
    match advance_coupled_step(
        &model,
        &state_in[..n],
        &state_in[n..2 * n],
        state_in[2 * n],
        state_in[2 * n + 1],
        params[12],
        GasTempMode::Isothermal(params[2]),
        &mut bufs,
    ) {
        Ok(res) => {
            state_out[..n].copy_from_slice(&res.light_mass);
            state_out[n..2 * n].copy_from_slice(&res.heavy_mass);
            let b = 2 * n;
            state_out[b] = res.neutral_inertia_kg_m2;
            state_out[b + 1] = res.ion_rad_s;
            state_out[b + 2] = res.neutral_rad_s;
            state_out[b + 3] = res.li1;
            state_out[b + 4] = res.ln1;
            state_out[b + 5] = res.drive_impulse;
            state_out[b + 6] = res.drag_impulse;
            state_out[b + 7] = res.energy.drive_work_j;
            state_out[b + 8] = res.energy.slip_dissipation_j;
            state_out[b + 9] = res.energy.drag_dissipation_j;
            state_out[b + 10] = res.energy.redistribution_work_j;
            state_out[b + 11] = res.energy.numerical_dissipation_j;
            state_out[b + 12] = res.iterations as f64;
            0
        }
        Err(code) => code,
    }
}

/// # Safety
/// Buffers must be valid, aligned, and non-overlapping:
/// - `grid_ptr`: length `3*n_cells + 2` `[lengthM, radiusEdgesM[0..=n_cells], radiusCentersM[0..n_cells], massesKg[0..n_cells]]`
/// - `old_energy_ptr`: length `n_cells`
/// - `out_ptr`: length `2*n_cells + 10` `[cellEnergyJ[0..n_cells], temperatureK[0..n_cells], meanK, innerK, outerK, energyJ, minK, maxK, gasExchangeJ, coolingEnergyJ, residualJ, iterations]`
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fuel_transport_advance_liner(
    grid_ptr: *const f64,
    grid_len: usize,
    old_energy_ptr: *const f64,
    n_cells: usize,
    gas_k: f64,
    drag_energy_j: f64,
    dt_s: f64,
    gas_wall_wk: f64,
    cooling_wk: f64,
    coolant_k: f64,
    out_ptr: *mut f64,
    out_len: usize,
) -> i32 {
    if grid_ptr.is_null()
        || old_energy_ptr.is_null()
        || out_ptr.is_null()
        || !(2..=MAX_LINER_CELLS).contains(&n_cells)
        || grid_len != 3 * n_cells + 2
        || out_len != 2 * n_cells + 10
    {
        return ERR_INVALID_ARG;
    }
    let grid_raw = unsafe { std::slice::from_raw_parts(grid_ptr, grid_len) };
    let old_energy = unsafe { std::slice::from_raw_parts(old_energy_ptr, n_cells) };
    let out = unsafe { std::slice::from_raw_parts_mut(out_ptr, out_len) };
    let length_m = grid_raw[0];
    let edges = &grid_raw[1..2 + n_cells];
    let centers = &grid_raw[2 + n_cells..2 + 2 * n_cells];
    let masses = &grid_raw[2 + 2 * n_cells..2 + 3 * n_cells];
    let Ok(grid) = LinerGrid::from_raw_parts(length_m, edges, centers, masses) else {
        return ERR_INVALID_ARG;
    };
    let boundary = LinerBoundary {
        gas_wall_wk,
        cooling_wk,
        coolant_k,
    };
    match advance_thermal(&grid, old_energy, gas_k, None, dt_s, boundary, |_| {
        Ok(ThermalSource {
            gas_energy_j: 0.0,
            drag_energy_j,
            payload: (),
        })
    }) {
        Ok(res) => {
            out[..n_cells].copy_from_slice(&res.liner.cell_energy_j);
            out[n_cells..2 * n_cells].copy_from_slice(&res.liner.temperature_k);
            let b = 2 * n_cells;
            out[b] = res.liner.mean_k;
            out[b + 1] = res.liner.inner_k;
            out[b + 2] = res.liner.outer_k;
            out[b + 3] = res.liner.energy_j;
            out[b + 4] = res.liner.min_k;
            out[b + 5] = res.liner.max_k;
            out[b + 6] = res.gas_exchange_j;
            out[b + 7] = res.cooling_energy_j;
            out[b + 8] = res.residual_j;
            out[b + 9] = res.iterations as f64;
            0
        }
        Err(code) => code,
    }
}

/// # Safety
/// Buffers must be valid, aligned, and non-overlapping:
/// - `params_ptr`: length 14 `[cells, steps, durationS, radiusM, gasK, lightFraction, diffusivityM2S, ml, mh, ii, nn, gamma, drag, torque]`
/// - `out_ptr`: length at least `3 + numSnapshots * (12 + 2 * cells)`
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fuel_transport_simulate(
    params_ptr: *const f64,
    params_len: usize,
    out_ptr: *mut f64,
    out_len: usize,
) -> i32 {
    if params_ptr.is_null() || out_ptr.is_null() || params_len != 14 || !valid_len(out_len) {
        return ERR_INVALID_ARG;
    }
    let p = unsafe { std::slice::from_raw_parts(params_ptr, params_len) };
    let out = unsafe { std::slice::from_raw_parts_mut(out_ptr, out_len) };
    let (Some(cells), Some(steps)) = (
        is_safe_int_in_range(p[0], 2, MAX_CELLS),
        is_safe_int_in_range(p[1], 1, MAX_STEPS),
    ) else {
        return ERR_INVALID_ARG;
    };
    let params = TransportSimParams {
        cells,
        steps,
        duration_s: p[2],
        radius_m: p[3],
        gas_k: p[4],
        light_fraction: p[5],
        diffusivity_m2_s: p[6],
        ml: p[7],
        mh: p[8],
        ii: p[9],
        nn: p[10],
        gamma: p[11],
        drag: p[12],
        torque: p[13],
    };
    match simulate_transport_core(&params, out) {
        Ok(()) => 0,
        Err(code) => code,
    }
}

/// # Safety
/// Buffers must be valid, aligned, and non-overlapping:
/// - `params_ptr`: length 31
/// - `events_ptr`: length `2 * num_events` (may be null when `events_len == 0`)
/// - `init_ptr`: starting state buffer `[startTimeS, maxCellExponent, maxCouplingIterations, li, ln, driveImpulse, dragImpulse, ionPhase, neutralPhase, driveWork, slipDiss, dragDiss, redistWork, numDiss, gasK, wallK, ohmicEnergyJ, coolingEnergyJ, light[0..n], heavy[0..n], linerEnergy[0..nw], gasEnergy[0..ng]]`
/// - `meta_out_ptr`: length 8 `[checkpointCount, recordLen, maxCellExponent, maxCouplingIterations, acceptedPairs, rejectedSteps, maxErrorRatio, 0]`
/// - `result_ptr_out` and `result_len_out`: valid writable pointers; on success with non-empty output,
///   caller owns the returned buffer and must release it with `mass_particles_free(*result_ptr_out, *result_len_out)`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fuel_transport_simulate_operation(
    params_ptr: *const f64,
    params_len: usize,
    events_ptr: *const f64,
    events_len: usize,
    init_ptr: *const f64,
    init_len: usize,
    meta_out_ptr: *mut f64,
    meta_out_len: usize,
    result_ptr_out: *mut *mut f64,
    result_len_out: *mut usize,
) -> i32 {
    if !result_ptr_out.is_null() {
        unsafe {
            *result_ptr_out = std::ptr::null_mut();
        }
    }
    if !result_len_out.is_null() {
        unsafe {
            *result_len_out = 0;
        }
    }
    if params_ptr.is_null()
        || init_ptr.is_null()
        || meta_out_ptr.is_null()
        || result_ptr_out.is_null()
        || result_len_out.is_null()
        || params_len != 31
        || meta_out_len != 8
        || (events_len > 0 && events_ptr.is_null())
        || !events_len.is_multiple_of(2)
        || !valid_len(events_len)
        || !valid_len(init_len)
    {
        return ERR_INVALID_ARG;
    }

    let p = unsafe { std::slice::from_raw_parts(params_ptr, params_len) };
    let meta = unsafe { std::slice::from_raw_parts_mut(meta_out_ptr, meta_out_len) };
    let (Some(cells), Some(steps), Some(thermal_mode)) = (
        is_safe_int_in_range(p[0], 2, MAX_CELLS),
        is_safe_int_in_range(p[1], 1, MAX_STEPS),
        is_safe_int_in_range(p[20], 0, 3),
    ) else {
        return ERR_INVALID_ARG;
    };
    let has_liner = thermal_mode >= 2;
    let has_spatial_gas = thermal_mode == 3;
    let liner_cells = if has_liner {
        match is_safe_int_in_range(p[26], 2, MAX_LINER_CELLS) {
            Some(v) => v,
            None => return ERR_INVALID_ARG,
        }
    } else {
        0
    };
    let expected_init_len =
        18 + 2 * cells + (if has_liner { liner_cells } else { 0 }) + (if has_spatial_gas { cells } else { 0 });
    if init_len != expected_init_len {
        return ERR_INVALID_ARG;
    }

    let mut events = Vec::with_capacity(events_len / 2);
    if events_len > 0 {
        let ev_raw = unsafe { std::slice::from_raw_parts(events_ptr, events_len) };
        for pair in ev_raw.chunks_exact(2) {
            events.push(OperationEvent {
                time_s: pair[0],
                current_a: pair[1],
            });
        }
    }

    let init = unsafe { std::slice::from_raw_parts(init_ptr, init_len) };
    if init.iter().any(|v| !v.is_finite()) {
        return ERR_INVALID_ARG;
    }
    let Some(init_max_iters) = is_safe_int_in_range(init[2], 0, 1_000_000) else {
        return ERR_INVALID_ARG;
    };
    let start_time_s = init[0];
    let mut off = 18;
    let light = init[off..off + cells].to_vec();
    off += cells;
    let heavy = init[off..off + cells].to_vec();
    off += cells;
    let liner_energy = if has_liner {
        let v = init[off..off + liner_cells].to_vec();
        off += liner_cells;
        v
    } else {
        Vec::new()
    };
    let gas_energy = if has_spatial_gas {
        init[off..off + cells].to_vec()
    } else {
        Vec::new()
    };

    let op_params = OperationParams {
        cells,
        steps,
        duration_s: p[2],
        radius_m: p[3],
        length_m: p[4],
        magnetic_t: p[5],
        drive_inner_fraction: p[6],
        conductivity_sm: p[7],
        initial_gas_k: p[8],
        initial_wall_k: p[9],
        pressure_pa: p[10],
        light_fraction: p[11],
        diffusivity_m2_s: p[12],
        ml: p[13],
        mh: p[14],
        ii: p[15],
        nn: p[16],
        gamma: p[17],
        drag: p[18],
        initial_current_a: p[19],
        thermal_mode: thermal_mode as u32,
        wall_capacity_jk: p[21],
        gas_wall_wk: p[22],
        cooling_wk: p[23],
        coolant_k: p[24],
        liner_thickness_m: p[25],
        liner_cells,
        gas_conductivity_wmk: p[27],
        accuracy_enabled: p[28] != 0.0,
        rel_tol: p[29],
        temp_tol_k: p[30],
    };

    let init_state = OpState {
        light,
        heavy,
        li: init[3],
        ln: init[4],
        ledger: Ledger {
            drive_impulse: init[5],
            drag_impulse: init[6],
            ion_phase: init[7],
            neutral_phase: init[8],
            drive_work_j: init[9],
            slip_dissipation_j: init[10],
            drag_dissipation_j: init[11],
            redistribution_work_j: init[12],
            numerical_dissipation_j: init[13],
        },
        gas_k: init[14],
        wall_k: init[15],
        ohmic_energy_j: init[16],
        cooling_energy_j: init[17],
        liner_energy,
        gas_energy,
        max_cell_exponent: init[1],
        max_coupling_iterations: init_max_iters,
    };

    match simulate_operation_core(&op_params, &events, start_time_s, init_state) {
        Ok(res) => {
            meta[0] = res.checkpoint_count as f64;
            meta[1] = res.record_len as f64;
            meta[2] = res.max_cell_exponent;
            meta[3] = res.max_coupling_iterations as f64;
            meta[4] = res.accepted_pairs as f64;
            meta[5] = res.rejected_steps as f64;
            meta[6] = res.max_error_ratio;
            meta[7] = 0.0;
            let boxed = res.records.into_boxed_slice();
            let len = boxed.len();
            if len > 0 {
                let ptr = Box::into_raw(boxed) as *mut f64;
                unsafe {
                    *result_ptr_out = ptr;
                    *result_len_out = len;
                }
            }
            0
        }
        Err(code) => code,
    }
}

// ---------------------------------------------------------------------------
// Standalone Rust unit tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    const U_KG: f64 = 1.66053906892e-27;

    #[test]
    fn mass_conservation_and_positivity() {
        let n = 64;
        let mut mass = vec![1.0 / (n as f64); n];
        let mut next = vec![0.0; n];
        let mut scratch = RadialScratch::new(n);
        for _ in 0..200 {
            advance_radial_mass_with_scratch(&mass, 3.5, 5.5, 0.01, &mut next, &mut scratch)
                .expect("radial step should succeed");
            assert!(next.iter().all(|&v| v.is_finite() && v >= 0.0));
            assert!((sum_slice(&next) - 1.0).abs() < 1e-13);
            std::mem::swap(&mut mass, &mut next);
        }
    }

    #[test]
    fn zero_diffusivity_and_zero_dt_invariance() {
        let mass = [0.1, 0.25, 0.15, 0.05, 0.3, 0.15];
        let mut out = [0.0; 6];
        let mut scratch = RadialScratch::new(6);
        advance_radial_mass_with_scratch(&mass, 4.0, 0.0, 0.1, &mut out, &mut scratch).unwrap();
        assert_eq!(out, mass);
        advance_radial_mass_with_scratch(&mass, 4.0, 10.0, 0.0, &mut out, &mut scratch).unwrap();
        assert_eq!(out, mass);
    }

    #[test]
    fn boltzmann_equilibrium_convergence() {
        let n = 64;
        let beta = 2.4;
        let mut mass = vec![1.0 / (n as f64); n];
        let mut next = vec![0.0; n];
        let mut scratch = RadialScratch::new(n);
        for _ in 0..2000 {
            advance_radial_mass_with_scratch(&mass, beta, 8.0, 0.02, &mut next, &mut scratch)
                .unwrap();
            std::mem::swap(&mut mass, &mut next);
        }
        // Discrete SG equilibrium satisfies p_{i+1} / p_i = exp(beta / n)
        let ratio_expected = (beta / (n as f64)).exp();
        for i in 0..n - 1 {
            let ratio = mass[i + 1] / mass[i];
            assert!(
                (ratio - ratio_expected).abs() < 1e-10 * ratio_expected,
                "cell {i}: {ratio} vs {ratio_expected}"
            );
        }
        assert!((sum_slice(&mass) - 1.0).abs() < 1e-13);
    }

    #[test]
    fn isothermal_transport_angular_momentum_and_energy_conservation() {
        let radius_m = 0.12_f64;
        let length_m = 0.8_f64;
        let gas_k = 500.0_f64;
        let pressure_pa = 10.0_f64;
        let ion_fraction = 0.01_f64;
        let x = 0.0759_f64;
        let ml = 6.0151228874 * U_KG;
        let mh = 7.0160034366 * U_KG;
        let mean_mass = x * ml + (1.0 - x) * mh;
        let volume = std::f64::consts::PI * radius_m * radius_m * length_m;
        let neutral_number = pressure_pa * volume / (K_BOLTZMANN * gas_k);
        let total_number = neutral_number / (1.0 - ion_fraction);
        let inertia = 0.5 * total_number * mean_mass * radius_m * radius_m;
        let ii = inertia * ion_fraction;
        let nn = inertia * (1.0 - ion_fraction);
        let gamma = ii * 1e4;
        let drag = nn * 2.0;
        let torque = 0.03 * 0.5 * radius_m * radius_m * (1.0 - 0.3 * 0.3) / 2.0;

        let params = TransportSimParams {
            cells: 48,
            steps: 256,
            duration_s: 1.0,
            radius_m,
            gas_k,
            light_fraction: x,
            diffusivity_m2_s: 0.02,
            ml,
            mh,
            ii,
            nn,
            gamma,
            drag,
            torque,
        };
        let n_snaps = expected_transport_snapshots(params.steps, params.duration_s);
        let mut out = vec![0.0; 3 + n_snaps * (12 + 2 * params.cells)];
        simulate_transport_core(&params, &mut out).expect("transport simulation should succeed");
        assert_eq!(out[0] as usize, n_snaps);
        assert!(out[1] > 0.0);
        assert!(out[2] >= 1.0);

        // Verify heavy species enriched near outer wall relative to light species
        let last = 3 + (n_snaps - 1) * (12 + 2 * params.cells);
        let light_outer = out[last + 12 + params.cells - 1];
        let heavy_outer = out[last + 12 + 2 * params.cells - 1];
        assert!(heavy_outer > light_outer);
    }

    #[test]
    fn tungsten_enthalpy_roundtrip_and_liner_energy_conservation() {
        for &t in &[300.0, 450.0, 900.0, 1450.0, 1900.0] {
            let h = tungsten_enthalpy(t);
            let recovered = invert_tungsten_enthalpy(h).unwrap();
            assert!((recovered - t).abs() < 1e-11 * t);
        }
        let grid = LinerGrid::create(0.12, 0.8, 0.005, 8).unwrap();
        let old_energy = grid.initial_energy(500.0).unwrap();
        let old_total = sum_slice(&old_energy);
        let boundary = LinerBoundary {
            gas_wall_wk: 2.0,
            cooling_wk: 1.5,
            coolant_k: 400.0,
        };
        let drag_j = 12.5;
        let res = advance_thermal(&grid, &old_energy, 1100.0, None, 0.05, boundary, |_| {
            Ok(ThermalSource {
                gas_energy_j: 0.0,
                drag_energy_j: drag_j,
                payload: (),
            })
        })
        .expect("liner step should converge");
        let energy_change = res.liner.energy_j - old_total;
        let net_in = res.gas_exchange_j + drag_j - res.cooling_energy_j;
        assert!(
            (energy_change - net_in).abs() < 1e-10 * res.liner.energy_j.abs().max(1.0),
            "energy_change={energy_change} vs net_in={net_in}"
        );
        assert!(res.liner.inner_k > res.liner.outer_k);
    }

    #[test]
    fn coupled_operation_thermal_energy_conservation_all_modes() {
        let radius_m = 0.12_f64;
        let length_m = 0.8_f64;
        let gas_k = 500.0_f64;
        let wall_k = 1000.0_f64;
        let pressure_pa = 10.0_f64;
        let ion_fraction = 0.01_f64;
        let x = 0.0759_f64;
        let ml = 6.0151228874 * U_KG;
        let mh = 7.0160034366 * U_KG;
        let mean_mass = x * ml + (1.0 - x) * mh;
        let volume = std::f64::consts::PI * radius_m * radius_m * length_m;
        let neutral_number = pressure_pa * volume / (K_BOLTZMANN * gas_k);
        let total_number = neutral_number / (1.0 - ion_fraction);
        let inertia = 0.5 * total_number * mean_mass * radius_m * radius_m;
        let ii = inertia * ion_fraction;
        let nn = inertia * (1.0 - ion_fraction);
        let gamma = ii * 1e4;
        let drag = nn * 2.0;
        let capacity = 1.5 * neutral_number * K_BOLTZMANN;

        for mode in 0u32..=3 {
            let cells = 16;
            let liner_cells = if mode >= 2 { 6 } else { 0 };
            let liner_energy = if mode >= 2 {
                LinerGrid::create(radius_m, length_m, 0.005, liner_cells)
                    .unwrap()
                    .initial_energy(wall_k)
                    .unwrap()
            } else {
                Vec::new()
            };
            let gas_energy = if mode == 3 {
                vec![capacity * gas_k / (cells as f64); cells]
            } else {
                Vec::new()
            };
            let p = OperationParams {
                cells,
                steps: 32,
                duration_s: 0.2,
                radius_m,
                length_m,
                magnetic_t: 0.5,
                drive_inner_fraction: 0.3,
                conductivity_sm: 1.0,
                initial_gas_k: gas_k,
                initial_wall_k: wall_k,
                pressure_pa,
                light_fraction: x,
                diffusivity_m2_s: 0.02,
                ml,
                mh,
                ii,
                nn,
                gamma,
                drag,
                initial_current_a: 0.03,
                thermal_mode: mode,
                wall_capacity_jk: 10.0,
                gas_wall_wk: 0.1,
                cooling_wk: 1.0,
                coolant_k: 500.0,
                liner_thickness_m: 0.005,
                liner_cells,
                gas_conductivity_wmk: 0.1,
                accuracy_enabled: false,
                rel_tol: 1e-4,
                temp_tol_k: 1e-4,
            };
            let init = OpState {
                light: vec![1.0 / (cells as f64); cells],
                heavy: vec![1.0 / (cells as f64); cells],
                li: 0.0,
                ln: 0.0,
                ledger: Ledger::default(),
                gas_k,
                wall_k,
                ohmic_energy_j: 0.0,
                cooling_energy_j: 0.0,
                liner_energy,
                gas_energy,
                max_cell_exponent: 0.0,
                max_coupling_iterations: 0,
            };
            let events = [OperationEvent {
                time_s: 0.1,
                current_a: 0.06,
            }];
            let res = simulate_operation_core(&p, &events, 0.0, init)
                .unwrap_or_else(|e| panic!("mode {mode} failed with error code {e}"));
            assert!(res.checkpoint_count > 32);
            assert!(res.max_cell_exponent > 0.0);
        }
    }

    #[test]
    fn invalid_c_abi_inputs_return_error_without_panicking() {
        unsafe {
            assert_ne!(
                fuel_transport_advance_radial(std::ptr::null(), 4, 1.0, 1.0, 0.1, std::ptr::null_mut()),
                0
            );
            assert_ne!(
                fuel_transport_simulate(std::ptr::null(), 0, std::ptr::null_mut(), 0),
                0
            );
            let mut ptr: *mut f64 = std::ptr::null_mut();
            let mut len: usize = 99;
            assert_ne!(
                fuel_transport_simulate_operation(
                    std::ptr::null(),
                    0,
                    std::ptr::null(),
                    0,
                    std::ptr::null(),
                    0,
                    std::ptr::null_mut(),
                    0,
                    &mut ptr,
                    &mut len
                ),
                0
            );
            assert!(ptr.is_null());
            assert_eq!(len, 0);
        }
    }
}
