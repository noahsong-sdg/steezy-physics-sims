//! Axisymmetric (r, z) collision cells, cylindrical-frame pair scattering,
//! cylindrical local-regime sampling, and Nanbu (1997) cumulative Coulomb
//! scattering.
//!
//! Zero-dependency, zero-allocation (in all per-step paths) deterministic Rust
//! 2024 f64 implementation matching `src/coulomb.ts` and
//! `src/axisymmetric-collisions.ts`.

const AMU: f64 = 1.66053906660e-27;
const CHARGE: f64 = 1.602176634e-19;
const EPSILON: f64 = 8.8541878128e-12;
const PI: f64 = std::f64::consts::PI;

#[allow(dead_code)]
pub(crate) const COLLISION_METHOD_FIXED: u32 = 0;
#[allow(dead_code)]
pub(crate) const COLLISION_METHOD_ADAPTIVE: u32 = 1;
pub(crate) const COLLISION_METHOD_AXISYMMETRIC: u32 = 2;

#[allow(dead_code)]
pub(crate) const SCATTERING_MODE_TAKIZUKA_ABE: u32 = 0;
pub(crate) const SCATTERING_MODE_NANBU: u32 = 1;

/// Scale before squaring to preserve finite large and subnormal vectors.
#[inline]
fn norm3(x: f64, y: f64, z: f64) -> f64 {
    let scale = x.abs().max(y.abs()).max(z.abs());
    if scale == 0. || !scale.is_finite() {
        return scale;
    }
    let (x, y, z) = (x / scale, y / scale, z / scale);
    scale * (x * x + y * y + z * z).sqrt()
}

#[inline]
fn canonical_momentum(p: &[f64], magnetic: f64) -> f64 {
    p[0] * AMU * (p[2] * p[6] - p[3] * p[5])
        + p[1] * CHARGE * magnetic * (p[2] * p[2] + p[3] * p[3]) / 2.
}

/// Orthonormal (r_hat, theta_hat) basis at transverse position `(x, y)`.
/// Matches `src/axisymmetric-collisions.ts::basis`.
#[inline]
pub(crate) fn cylindrical_basis(x: f64, y: f64) -> Result<(f64, f64), ()> {
    if !x.is_finite() || !y.is_finite() {
        return Err(());
    }
    let r = norm3(x, y, 0.);
    if !r.is_finite() {
        return Err(());
    }
    if r == 0. {
        Ok((1., 0.))
    } else {
        Ok((x / r, y / r))
    }
}

/// Transform Cartesian velocity `[vx, vy, vz]` into the particle's local
/// cylindrical frame `[vr, vtheta, vz]`.
#[inline]
pub(crate) fn cylindrical_velocity(pos: [f64; 3], vel: [f64; 3]) -> Result<[f64; 3], ()> {
    if !pos[2].is_finite() || !vel.iter().all(|v| v.is_finite()) {
        return Err(());
    }
    let (cos, sin) = cylindrical_basis(pos[0], pos[1])?;
    Ok([
        cos * vel[0] + sin * vel[1],
        -sin * vel[0] + cos * vel[1],
        vel[2],
    ])
}

/// Transform local cylindrical velocity `[vr, vtheta, vz]` back to Cartesian
/// `[vx, vy, vz]` at the particle's position.
#[inline]
pub(crate) fn cartesian_velocity(pos: [f64; 3], cyl: [f64; 3]) -> Result<[f64; 3], ()> {
    if !pos[2].is_finite() || !cyl.iter().all(|v| v.is_finite()) {
        return Err(());
    }
    let (cos, sin) = cylindrical_basis(pos[0], pos[1])?;
    Ok([
        cos * cyl[0] - sin * cyl[1],
        sin * cyl[0] + cos * cyl[1],
        cyl[2],
    ])
}

// ---------------------------------------------------------------------------
// Part 1: Nanbu (1997) cumulative Coulomb scattering
// ---------------------------------------------------------------------------

/// Solve the bracketed Langevin moment equation `coth(A) - 1/A = r` for
/// `r = exp(-s)` in the intermediate regime (`s > 0.05` and `r >= 1e-4`).
/// Matches `src/coulomb.ts::sampleNanbuComponents` exactly.
fn solve_langevin_newton(r: f64) -> Result<f64, ()> {
    let mut low = 0.;
    let mut high = 1. / (1. - r);
    let mut a = r * (3. - r * r) / (1. - r * r);
    for _ in 0..8 {
        let square = a * a;
        let e = (-2. * a).exp();
        let denominator = -(-2. * a).exp_m1();
        let mean = if a < 0.1 {
            a * (1. / 3.
                + square
                    * (-1. / 45.
                        + square * (2. / 945. + square * (-1. / 4725. + square * (2. / 93555.)))))
        } else {
            1. + 2. * e / denominator - 1. / a
        };
        let derivative = if a < 0.1 {
            1. / 3.
                + square
                    * (-1. / 15.
                        + square * (2. / 189. + square * (-7. / 4725. + square * (18. / 93555.))))
        } else {
            1. / square - 4. * e / (denominator * denominator)
        };
        let error = mean - r;
        if error.abs() <= 4e-15 {
            return Ok(a);
        }
        if error > 0. {
            high = a;
        } else {
            low = a;
        }
        let next = a - error / derivative;
        a = if next > low && next < high {
            next
        } else {
            (low + high) / 2.
        };
    }
    Err(())
}

/// Nanbu (1997) Langevin parameter `A(s)` satisfying `coth(A) - 1/A = exp(-s)`.
///
/// - Returns `Ok(f64::INFINITY)` for `s == 0.0`.
/// - Returns `Ok(0.0)` in the isotropic limit where `exp(-s) == 0.0`.
/// - Returns `Err(())` for `s < 0.0` or `s.is_nan()`.
pub(crate) fn nanbu_a_parameter(s: f64) -> Result<f64, ()> {
    if s.is_nan() || s < 0. {
        return Err(());
    }
    if s == 0. {
        return Ok(f64::INFINITY);
    }
    let r = (-s).exp();
    if r == 0. {
        return Ok(0.);
    }
    if s <= 0.05 {
        return Ok(1. / (-(-s).exp_m1()));
    }
    if r < 1e-4 {
        let square = r * r;
        let a = r
            * (3.
                + square * (9. / 5. + square * (297. / 175. + square * (1539. / 875.))));
        return Ok(a);
    }
    solve_langevin_newton(r)
}

/// Sample `(cos(chi), sin(chi))` from Nanbu's cumulative angular distribution
/// `p(mu) = A exp(A mu) / (2 sinh A)` for cumulative scattering length `s >= 0`
/// and uniform draw `u` in `[0, 1)`.
///
/// When `s == 0.0`, returns `(1.0, 0.0)` without reading `u`.
/// Matches `src/coulomb.ts::sampleNanbuComponents`.
pub(crate) fn nanbu_sample_components(s: f64, u: f64) -> Result<(f64, f64), ()> {
    if s.is_nan() || s < 0. {
        return Err(());
    }
    if s == 0. {
        return Ok((1., 0.));
    }
    if !u.is_finite() || !(0. ..1.).contains(&u) {
        return Err(());
    }
    let r = (-s).exp();
    if r == 0. {
        let q = 2. * u;
        return Ok((1. - 2. * u, (q * (2. - q)).sqrt()));
    }
    let inverse_a = if s <= 0.05 {
        // A >= 20.5: omitted coth(A) - 1 term is below 3e-18; keeping 1/A avoids
        // overflowing A for positive subnormal scattering lengths.
        -(-s).exp_m1()
    } else if r < 1e-4 {
        let square = r * r;
        let a = r
            * (3.
                + square * (9. / 5. + square * (297. / 175. + square * (1539. / 875.))));
        if r < 1e-6 {
            let q = 2. * u * (1. - a * (1. - u) - (2. / 3.) * a * a * (1. - u) * (2. * u - 1.));
            let cosine = 1. - 2. * u
                + 2. * a * u * (1. - u)
                + (4. / 3.) * a * a * u * (1. - u) * (2. * u - 1.);
            return Ok((cosine, (q * (2. - q)).sqrt()));
        }
        1. / a
    } else {
        1. / solve_langevin_newton(r)?
    };
    let log_probability = if u > 0.5 && inverse_a < 1. {
        ((1. - u) + u * (-2. / inverse_a).exp()).ln()
    } else {
        (u * (-2. / inverse_a).exp_m1()).ln_1p()
    };
    let q = -inverse_a * log_probability;
    let cosine = 1. + inverse_a * log_probability;
    let sine = (inverse_a * (2. - q)).sqrt() * (-log_probability).sqrt();
    Ok((cosine, sine))
}

#[inline]
fn cross3(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

/// Phase-0 / Phase-1 pair scattering supporting both Takizuka-Abe
/// (`scattering_mode == 0`, 3 uniform draws `x[10..13]`) and Nanbu
/// (`scattering_mode == 1`, 2 uniform draws `x[10..12]`).
///
/// Layout matches `lib.rs::pair`:
/// - `control = [density, coulomb_log, dt]`
/// - `x = [ma, za, mb, zb, vax, vay, vaz, vbx, vby, vbz, u0, u1, u2]`
/// - `y = [vax', vay', vaz', vbx', vby', vbz', variance]` (phase 0 writes `y[0]=g`, `y[6]=variance`)
pub(crate) fn scatter_pair_phase(
    x: &[f64],
    y: &mut [f64],
    control: &[f64],
    phase: u32,
    scattering_mode: u32,
) -> Result<(), ()> {
    if x.len() != 13 || y.len() != 7 || control.len() < 3 || phase > 1 || scattering_mode > 1 {
        return Err(());
    }
    if x[0] <= 0.
        || x[2] <= 0.
        || !x[..10].iter().all(|v| v.is_finite())
        || [x[1], x[3]]
            .iter()
            .any(|v| *v < 1. || v.fract() != 0. || *v > 9007199254740991.)
    {
        return Err(());
    }
    let gvec = [x[4] - x[7], x[5] - x[8], x[6] - x[9]];
    if phase == 0 {
        let g = norm3(gvec[0], gvec[1], gvec[2]);
        let mu = AMU * x[0] * x[2] / (x[0] + x[2]);
        let factor = x[1] * x[3] * CHARGE.powi(2) / EPSILON / mu;
        let variance = if g == 0. || control[0] == 0. || control[2] == 0. {
            0.
        } else {
            factor.powi(2) * control[0] * control[1] * control[2] / (8. * PI * g.powi(3))
        };
        if !variance.is_finite() {
            return Err(());
        }
        y[0] = g;
        y[6] = variance;
        return Ok(());
    }
    let g = y[0];
    let variance = y[6];
    if !variance.is_finite() || variance < 0. || (variance > 0. && (!g.is_finite() || g <= 0.)) {
        return Err(());
    }
    if variance == 0. {
        y[..6].copy_from_slice(&x[4..10]);
        return Ok(());
    }
    let d = gvec.map(|v| v / g);
    let least = if d[1].abs() < d[0].abs() { 1 } else { 0 };
    let axis = if d[2].abs() < d[least].abs() { 2 } else { least };
    let mut b = [0.; 3];
    b[axis] = 1.;
    let c = cross3(d, b);
    let norm = norm3(c[0], c[1], c[2]);
    let e1 = c.map(|v| v / norm);
    let e2 = cross3(d, e1);

    let (cosine, sine, angle) = if scattering_mode == SCATTERING_MODE_NANBU {
        if !x[10].is_finite()
            || !x[11].is_finite()
            || !(0. ..1.).contains(&x[10])
            || !(0. ..1.).contains(&x[11])
        {
            return Err(());
        }
        let (cos_chi, sin_chi) = nanbu_sample_components(2. * variance, x[10])?;
        (cos_chi, sin_chi, 2. * PI * x[11])
    } else {
        if x[10..13]
            .iter()
            .any(|v| !v.is_finite() || *v < 0. || *v >= 1.)
        {
            return Err(());
        }
        let delta = variance.sqrt() * (-2. * (-x[10]).ln_1p()).sqrt() * (2. * PI * x[11]).cos();
        let square = delta * delta;
        let cos_chi = if delta.abs() > 1. {
            (1. / square - 1.) / (1. / square + 1.)
        } else {
            (1. - square) / (1. + square)
        };
        let sin_chi = if delta.abs() > 1. {
            2. / (delta + 1. / delta)
        } else {
            2. * delta / (1. + square)
        };
        (cos_chi, sin_chi, 2. * PI * x[12])
    };

    let cos_angle = angle.cos();
    let sin_angle = angle.sin();
    let fa = x[0] / (x[0] + x[2]);
    let fb = x[2] / (x[0] + x[2]);
    for j in 0..3 {
        let rotated = g * (d[j] * cosine + (e1[j] * cos_angle + e2[j] * sin_angle) * sine);
        let center = fa * x[4 + j] + fb * x[7 + j];
        y[j] = center + fb * rotated;
        y[j + 3] = center - fa * rotated;
    }
    if !y.iter().all(|v| v.is_finite()) {
        return Err(());
    }
    Ok(())
}

/// Direct single-pair Nanbu scattering helper matching `scatterCoulombPair(..., 'nanbu')`.
/// Consumes two uniform draws `(u_cos, u_phi)` when `variance > 0`.
#[allow(dead_code)]
pub(crate) fn nanbu_scatter_pair(
    ma: f64,
    za: f64,
    va: [f64; 3],
    mb: f64,
    zb: f64,
    vb: [f64; 3],
    density: f64,
    coulomb_log: f64,
    dt: f64,
    u_cos: f64,
    u_phi: f64,
) -> Result<([f64; 3], [f64; 3], f64), ()> {
    if ![density, coulomb_log, dt].iter().all(|v| v.is_finite())
        || density < 0.
        || coulomb_log <= 0.
        || dt < 0.
    {
        return Err(());
    }
    let control = [density, coulomb_log, dt];
    let x = [
        ma, za, mb, zb, va[0], va[1], va[2], vb[0], vb[1], vb[2], u_cos, u_phi, 0.,
    ];
    let mut y = [0.; 7];
    scatter_pair_phase(&x, &mut y, &control, 0, SCATTERING_MODE_NANBU)?;
    scatter_pair_phase(&x, &mut y, &control, 1, SCATTERING_MODE_NANBU)?;
    Ok(([y[0], y[1], y[2]], [y[3], y[4], y[5]], y[6]))
}

fn pairs_with_mode(
    input: &[f64],
    output: &mut [f64],
    phase: u32,
    scattering_mode: u32,
) -> Result<(), ()> {
    if input.len() < 3
        || (input.len() - 3) % 13 != 0
        || output.len() != 7 * ((input.len() - 3) / 13)
        || phase > 1
        || scattering_mode > 1
        || !input[..3].iter().all(|v| v.is_finite())
        || input[0] < 0.
        || input[1] <= 0.
        || input[2] < 0.
    {
        return Err(());
    }
    for (x, y) in input[3..].chunks_exact(13).zip(output.chunks_exact_mut(7)) {
        scatter_pair_phase(x, y, input, phase, scattering_mode)?;
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Part 2: Axisymmetric (r, z) cell grid, partitioning & volume weighting
// ---------------------------------------------------------------------------

/// Allocation-free representation of an axisymmetric radial or axial edge grid
/// matching `src/axisymmetric-collisions.ts::edges` and `bin` bit-for-bit.
#[derive(Clone, Copy, Debug)]
pub(crate) struct AxisymmetricAxis {
    count: usize,
    extent: f64,
    len: usize,
    snap_index: usize,
    snap_value: f64,
    has_snap: bool,
    insert_index: usize,
    insert_value: f64,
    has_insert: bool,
}

impl AxisymmetricAxis {
    pub(crate) fn new(count: usize, extent: f64, break_point: Option<f64>) -> Result<Self, ()> {
        if count == 0 || !extent.is_finite() || extent <= 0. {
            return Err(());
        }
        let mut axis = Self {
            count,
            extent,
            len: count + 1,
            snap_index: 0,
            snap_value: 0.,
            has_snap: false,
            insert_index: 0,
            insert_value: 0.,
            has_insert: false,
        };
        if let Some(point) = break_point {
            if !point.is_finite() || point < 0. || point > extent {
                return Err(());
            }
            let nearest = (point / extent * count as f64).round() as usize;
            let nearest_val = axis.base_edge(nearest);
            if point == 0.
                || point == extent
                || (nearest > 0
                    && nearest < count
                    && (nearest_val - point).abs() <= 32. * f64::EPSILON * extent)
            {
                axis.has_snap = true;
                axis.snap_index = nearest;
                axis.snap_value = point;
            } else {
                // Find the unique insertion position keeping edges sorted ascending.
                let mut lo = 0usize;
                let mut hi = count;
                while lo < hi {
                    let mid = (lo + hi) >> 1;
                    if axis.base_edge(mid) < point {
                        lo = mid + 1;
                    } else {
                        hi = mid;
                    }
                }
                axis.has_insert = true;
                axis.insert_index = lo;
                axis.insert_value = point;
                axis.len = count + 2;
            }
        }
        Ok(axis)
    }

    #[inline]
    fn base_edge(&self, i: usize) -> f64 {
        if i == self.count {
            self.extent
        } else {
            (i as f64) * self.extent / (self.count as f64)
        }
    }

    #[inline]
    pub(crate) fn edge(&self, i: usize) -> f64 {
        if self.has_insert {
            if i < self.insert_index {
                self.base_edge(i)
            } else if i == self.insert_index {
                self.insert_value
            } else {
                self.base_edge(i - 1)
            }
        } else if self.has_snap && i == self.snap_index {
            self.snap_value
        } else {
            self.base_edge(i)
        }
    }

    #[inline]
    pub(crate) fn cells(&self) -> usize {
        self.len - 1
    }

    #[inline]
    pub(crate) fn bin(&self, value: f64) -> usize {
        let mut low = 0usize;
        let mut high = self.len - 1;
        while high - low > 1 {
            let mid = (low + high) >> 1;
            if self.edge(mid) <= value {
                low = mid;
            } else {
                high = mid;
            }
        }
        low.min(self.len - 2)
    }
}

/// Partition resident particle rows into fixed annular `(r, z)` cells matching
/// `src/axisymmetric-collisions.ts::axisymmetricCollisionCells` in cell order,
/// particle order, and exact annular volume `pi * (r_hi^2 - r_lo^2) * dz`.
///
/// Zero heap allocation: uses only caller-provided `out` (`1 + 5*n`) and
/// `scratch` (`5*n + 4`), matching `partition.rs` buffer sizes and output format.
///
/// Control layout (9 elements):
/// `[radius, length, weight, radial_cells, axial_cells, has_radial_break, radial_break_m, has_axial_break, axial_break_m]`
pub(crate) fn axisymmetric_partition(
    state: &[f64],
    c: &[f64],
    out: &mut [f64],
    scratch: &mut [f64],
) -> Result<(), ()> {
    let n = state.len() / 9;
    if state.len() % 9 != 0
        || c.len() != 9
        || out.len() != 1 + 5 * n
        || scratch.len() != 5 * n + 4
        || !c[..5].iter().all(|v| v.is_finite())
        || c[0] <= 0.
        || c[1] <= 0.
        || c[2] <= 0.
        || c[3].fract() != 0.
        || c[3] < 1.
        || c[3] > 9007199254740991.
        || c[4].fract() != 0.
        || c[4] < 1.
        || c[4] > 9007199254740991.
        || (c[5] != 0. && c[5] != 1.)
        || (c[7] != 0. && c[7] != 1.)
    {
        return Err(());
    }
    let radius = c[0];
    let length = c[1];
    let weight = c[2];
    let radial_break = if c[5] == 1. { Some(c[6]) } else { None };
    let axial_break = if c[7] == 1. { Some(c[8]) } else { None };
    let radial_axis = AxisymmetricAxis::new(c[3] as usize, radius, radial_break)?;
    let axial_axis = AxisymmetricAxis::new(c[4] as usize, length, axial_break)?;
    let nr = radial_axis.cells();
    let max_radius = radius * (1. + 64. * f64::EPSILON);

    let table = (n + 1).next_power_of_two();
    let (assignment, rest) = scratch.split_at_mut(n);
    let (keys, rest) = rest.split_at_mut(table);
    let slots = &mut rest[..table];
    slots.fill(0.);

    let mut cells = 0usize;
    for (i, p) in state.chunks_exact(9).enumerate() {
        if p[8] == 0. {
            continue;
        }
        if !p[2..5].iter().all(|v| v.is_finite()) {
            return Err(());
        }
        let r = norm3(p[2], p[3], 0.);
        let z = p[4];
        if !r.is_finite() || r > max_radius || z < 0. || z > length {
            return Err(());
        }
        let ir = radial_axis.bin(r);
        let iz = axial_axis.bin(z);
        let key = (ir as f64) + (nr as f64) * (iz as f64);
        let mut hash = key.to_bits();
        hash = (hash ^ (hash >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        hash = (hash ^ (hash >> 27)).wrapping_mul(0x94d049bb133111eb);
        hash ^= hash >> 31;
        let mut slot = hash as usize & (table - 1);
        while slots[slot] != 0. && keys[slot] != key {
            slot = (slot + 1) & (table - 1);
        }
        if slots[slot] == 0. {
            let r_lo = radial_axis.edge(ir);
            let r_hi = radial_axis.edge(ir + 1);
            let z_lo = axial_axis.edge(iz);
            let z_hi = axial_axis.edge(iz + 1);
            let volume = PI * (r_hi * r_hi - r_lo * r_lo) * (z_hi - z_lo);
            if !volume.is_finite() || volume <= 0. {
                return Err(());
            }
            keys[slot] = key;
            slots[slot] = (cells + 1) as f64;
            out[1 + 4 * cells..1 + 4 * cells + 4].copy_from_slice(&[0., 0., volume, 0.]);
            cells += 1;
        }
        let cell = slots[slot] as usize - 1;
        assignment[i] = cell as f64;
        out[2 + 4 * cell] += 1.;
    }

    let mut cursor = 0.;
    for cell in 0..cells {
        let count = out[2 + 4 * cell];
        let volume = out[3 + 4 * cell];
        if !(count * weight / volume).is_finite() {
            return Err(());
        }
        out[1 + 4 * cell] = cursor;
        cursor += count;
    }
    for (i, p) in state.chunks_exact(9).enumerate() {
        if p[8] == 0. {
            continue;
        }
        let cell = assignment[i] as usize;
        let index = (out[1 + 4 * cell] + out[4 + 4 * cell]) as usize;
        out[1 + 4 * n + index] = i as f64;
        out[4 + 4 * cell] += 1.;
    }
    for cell in 0..cells {
        out[4 + 4 * cell] = 0.;
    }
    out[0] = cells as f64;
    Ok(())
}

// ---------------------------------------------------------------------------
// Part 3: Unified Resident Collide / Prepare / Cell / Regime (Cartesian & Axisymmetric, TA & Nanbu)
// ---------------------------------------------------------------------------

/// Resident 3-phase collision kernel supporting:
/// - `collision_method`: `0` = fixed Cartesian, `1` = adaptive Cartesian, `2` = axisymmetric cylindrical
/// - `scattering_mode`: `0` = Takizuka-Abe (3 uniforms/pair), `1` = Nanbu (2 uniforms/pair)
///
/// For `collision_method == 2`, phase 0 computes relative speed & variance in
/// each ion's local cylindrical frame `(vr, vtheta, vz)`, phase 1 scatters and
/// stores new cylindrical velocities in `output`, and phase 2 transforms back
/// to Cartesian velocities and commits to `state`.
pub(crate) fn collide_with_mode(
    state: &mut [f64],
    work: &[f64],
    output: &mut [f64],
    phase: u32,
    collision_method: u32,
    scattering_mode: u32,
) -> Result<(), ()> {
    if state.len() % 9 != 0
        || work.len() < 3
        || (work.len() - 3) % 5 != 0
        || output.len() != 7 * ((work.len() - 3) / 5)
        || phase > 2
        || collision_method > COLLISION_METHOD_AXISYMMETRIC
        || scattering_mode > SCATTERING_MODE_NANBU
        || !work[..3].iter().all(|v| v.is_finite())
        || (phase < 2 && (work[0] < 0. || work[1] <= 0. || work[2] < 0.))
        || (phase == 2 && !output.iter().all(|v| v.is_finite()))
    {
        return Err(());
    }
    let n = (state.len() / 9) as f64;
    // Validate all pair indices (and positions in axisymmetric mode) before any commit.
    let axisymmetric = collision_method == COLLISION_METHOD_AXISYMMETRIC;
    for w in work[3..].chunks_exact(5) {
        for index in &w[..2] {
            if !index.is_finite() || *index < 0. || index.fract() != 0. || *index >= n {
                return Err(());
            }
            if axisymmetric {
                let base = *index as usize * 9;
                cylindrical_basis(state[base + 2], state[base + 3])?;
                if !state[base + 4].is_finite() {
                    return Err(());
                }
            }
        }
    }
    for (w, y) in work[3..].chunks_exact(5).zip(output.chunks_exact_mut(7)) {
        let (a, b) = (w[0] as usize * 9, w[1] as usize * 9);
        if phase == 2 {
            if axisymmetric {
                let va = cartesian_velocity(
                    [state[a + 2], state[a + 3], state[a + 4]],
                    [y[0], y[1], y[2]],
                )?;
                let vb = cartesian_velocity(
                    [state[b + 2], state[b + 3], state[b + 4]],
                    [y[3], y[4], y[5]],
                )?;
                if !va.iter().chain(vb.iter()).all(|v| v.is_finite()) {
                    return Err(());
                }
                state[a + 5..a + 8].copy_from_slice(&va);
                state[b + 5..b + 8].copy_from_slice(&vb);
            } else {
                state[a + 5..a + 8].copy_from_slice(&y[..3]);
                state[b + 5..b + 8].copy_from_slice(&y[3..6]);
            }
            continue;
        }
        let (va, vb) = if axisymmetric {
            (
                cylindrical_velocity(
                    [state[a + 2], state[a + 3], state[a + 4]],
                    [state[a + 5], state[a + 6], state[a + 7]],
                )?,
                cylindrical_velocity(
                    [state[b + 2], state[b + 3], state[b + 4]],
                    [state[b + 5], state[b + 6], state[b + 7]],
                )?,
            )
        } else {
            (
                [state[a + 5], state[a + 6], state[a + 7]],
                [state[b + 5], state[b + 6], state[b + 7]],
            )
        };
        let mut x = [0.; 13];
        x[..4].copy_from_slice(&[state[a], state[a + 1], state[b], state[b + 1]]);
        x[4..7].copy_from_slice(&va);
        x[7..10].copy_from_slice(&vb);
        x[10..13].copy_from_slice(&w[2..5]);
        scatter_pair_phase(&x, y, work, phase, scattering_mode)?;
    }
    Ok(())
}

/// Shuffle cell members using `members` scratch `[original(n), order(n), uniforms(n)]`
/// and run phase-0 variance preparation for any `(collision_method, scattering_mode)`.
pub(crate) fn prepare_with_mode(
    state: &mut [f64],
    work: &mut [f64],
    output: &mut [f64],
    members: &mut [f64],
    collision_method: u32,
    scattering_mode: u32,
) -> Result<(), ()> {
    if members.len() % 3 != 0
        || state.len() % 9 != 0
        || collision_method > COLLISION_METHOD_AXISYMMETRIC
        || scattering_mode > SCATTERING_MODE_NANBU
    {
        return Err(());
    }
    let n = members.len() / 3;
    if n < 2 || work.len() != 3 + 5 * (n / 2) {
        return Err(());
    }
    let max_index = (state.len() / 9) as f64;
    let (original, rest) = members.split_at_mut(n);
    let (order, uniforms) = rest.split_at_mut(n);
    if original
        .iter()
        .any(|i| !i.is_finite() || *i < 0. || i.fract() != 0. || *i >= max_index)
        || uniforms[..n - 1]
            .iter()
            .any(|u| !u.is_finite() || *u < 0. || *u >= 1.)
    {
        return Err(());
    }
    order.copy_from_slice(original);
    for i in (1..n).rev() {
        let j = (uniforms[i - 1] * (i + 1) as f64).floor() as usize;
        order.swap(i, j);
    }
    for (pair, w) in order.chunks_exact(2).zip(work[3..].chunks_exact_mut(5)) {
        w[..2].copy_from_slice(pair);
        w[2..].fill(0.);
    }
    collide_with_mode(state, work, output, 0, collision_method, scattering_mode)
}

/// Execute phase-1 scattering, compute all 13 cell diagnostics (using meridional
/// separation and `(r_a - r_b) * dp_theta` torque for `collision_method == 2`),
/// and commit phase-2 velocities to `state`.
pub(crate) fn cell_with_mode(
    state: &mut [f64],
    work: &[f64],
    output: &mut [f64],
    members: &[f64],
    magnetic: f64,
    stats: &mut [f64],
    collision_method: u32,
    scattering_mode: u32,
) -> Result<(), ()> {
    if state.len() % 9 != 0
        || stats.len() != 13
        || !magnetic.is_finite()
        || collision_method > COLLISION_METHOD_AXISYMMETRIC
        || scattering_mode > SCATTERING_MODE_NANBU
        || members.iter().any(|i| {
            !i.is_finite() || *i < 0. || i.fract() != 0. || *i >= (state.len() / 9) as f64
        })
        || work.len() != 3 + 5 * (members.len() / 2)
    {
        return Err(());
    }
    let axisymmetric = collision_method == COLLISION_METHOD_AXISYMMETRIC;
    if axisymmetric {
        for &i in members {
            let p = &state[i as usize * 9..][..9];
            cylindrical_velocity([p[2], p[3], p[4]], [p[5], p[6], p[7]])?;
        }
    }
    let before: f64 = members
        .iter()
        .map(|i| canonical_momentum(&state[*i as usize * 9..][..9], magnetic))
        .sum();
    collide_with_mode(state, work, output, 1, collision_method, scattering_mode)?;
    stats.fill(0.);
    stats[4] = (members.len() % 2) as f64;
    for (w, y) in work[3..].chunks_exact(5).zip(output.chunks_exact(7)) {
        let a = &state[w[0] as usize * 9..][..9];
        let b = &state[w[1] as usize * 9..][..9];
        stats[0] += 1.;
        stats[1] = stats[1].max(y[6]);
        stats[2] += y[6];
        if y[6] > 0.1 {
            stats[3] += 1.;
        }
        let ra = norm3(a[2], a[3], 0.);
        let rb = norm3(b[2], b[3], 0.);
        let radial_gap = ra - rb;
        if axisymmetric {
            let va_cyl = cylindrical_velocity([a[2], a[3], a[4]], [a[5], a[6], a[7]])?;
            let vb_cyl = cylindrical_velocity([b[2], b[3], b[4]], [b[5], b[6], b[7]])?;
            if va_cyl == vb_cyl {
                stats[5] += 1.;
            }
            let impulse_theta = (y[1] - va_cyl[1]) * a[0] * AMU;
            let separation = norm3(radial_gap, a[4] - b[4], 0.);
            let torque = radial_gap * impulse_theta;
            stats[7] += torque.abs();
            stats[8] += torque * torque;
            stats[9] += separation * separation;
            stats[10] = stats[10].max(separation);
            stats[11] += radial_gap * radial_gap;
            stats[12] = stats[12].max(radial_gap.abs());
        } else {
            if a[5..8] == b[5..8] {
                stats[5] += 1.;
            }
            let impulse = [(y[0] - a[5]) * a[0] * AMU, (y[1] - a[6]) * a[0] * AMU];
            let separation = norm3(a[2] - b[2], a[3] - b[3], a[4] - b[4]);
            let torque = (a[2] - b[2]) * impulse[1] - (a[3] - b[3]) * impulse[0];
            stats[7] += torque.abs();
            stats[8] += torque * torque;
            stats[9] += separation * separation;
            stats[10] = stats[10].max(separation);
            stats[11] += radial_gap * radial_gap;
            stats[12] = stats[12].max(radial_gap.abs());
        }
    }
    if stats[0] > 0. {
        stats[2] /= stats[0];
    }
    collide_with_mode(state, work, output, 2, collision_method, scattering_mode)?;
    let after: f64 = members
        .iter()
        .map(|i| canonical_momentum(&state[*i as usize * 9..][..9], magnetic))
        .sum();
    stats[6] = after - before;
    Ok(())
}

/// Cell species counts, mean cylindrical velocities, and unbiased residual
/// temperatures for axisymmetric ring cells, matching `doublewell-dynamics.ts`
/// `regimeCells` + `regime.rs::sample` output layout (17 f64 values).
pub(crate) fn axisymmetric_regime_cell(
    state: &[f64],
    indices: &[f64],
    out: &mut [f64],
) -> Result<(), ()> {
    if state.len() % 9 != 0 || out.len() != 17 {
        return Err(());
    }
    let mut groups = [[0.; 7]; 2];
    let mut used = 0usize;
    let mut charge_sum = 0.;
    for &index in indices {
        if !index.is_finite()
            || index < 0.
            || index.fract() != 0.
            || index >= (state.len() / 9) as f64
        {
            return Err(());
        }
        let p = &state[9 * index as usize..][..9];
        if !p.iter().all(|v| v.is_finite())
            || p[0] <= 0.
            || p[1] < 1.
            || p[1].fract() != 0.
            || p[8] != 1.
        {
            return Err(());
        }
        let v_cyl = cylindrical_velocity([p[2], p[3], p[4]], [p[5], p[6], p[7]])?;
        let slot = match (0..used).find(|&i| groups[i][0] == p[0] && groups[i][1] == p[1]) {
            Some(i) => i,
            None => {
                if used == 2 {
                    return Err(());
                }
                groups[used][0] = p[0];
                groups[used][1] = p[1];
                used += 1;
                used - 1
            }
        };
        let g = &mut groups[slot];
        g[2] += 1.;
        charge_sum += p[1];
        for k in 0..3 {
            g[4 + k] += v_cyl[k];
        }
    }
    out.fill(0.);
    out[0] = indices.len() as f64;
    out[1] = charge_sum;
    if groups[..used].iter().any(|g| g[2] < 4.) {
        return Ok(());
    }
    out[2] = used as f64;
    for g in &mut groups[..used] {
        for k in 0..3 {
            g[4 + k] /= g[2];
        }
        let mut variance = 0.;
        for &index in indices {
            let p = &state[9 * index as usize..][..9];
            if p[0] != g[0] || p[1] != g[1] {
                continue;
            }
            let v_cyl = cylindrical_velocity([p[2], p[3], p[4]], [p[5], p[6], p[7]])?;
            let mut residual = 0.;
            for k in 0..3 {
                residual += (v_cyl[k] - g[4 + k]).powi(2);
            }
            variance += residual;
        }
        g[3] = g[0] * AMU * variance / (3. * (g[2] - 1.) * CHARGE);
    }
    for (row, g) in out[3..].chunks_exact_mut(7).zip(groups) {
        row.copy_from_slice(&g);
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// C-ABI Exports
// ---------------------------------------------------------------------------

#[unsafe(no_mangle)]
pub extern "C" fn mass_axisym_alloc(len: usize) -> *mut f64 {
    Box::into_raw(vec![0.; len].into_boxed_slice()) as *mut f64
}

/// # Safety
/// Supply the original pointer and length returned by `mass_axisym_alloc`. Free once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_axisym_free(pointer: *mut f64, len: usize) {
    if !pointer.is_null() {
        unsafe {
            drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(
                pointer, len,
            )));
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn mass_nanbu_a_parameter(s: f64) -> f64 {
    nanbu_a_parameter(s).unwrap_or(f64::NAN)
}

#[unsafe(no_mangle)]
pub extern "C" fn mass_nanbu_sample_cosine(s: f64, u: f64) -> f64 {
    nanbu_sample_components(s, u)
        .map(|(cos, _)| cos)
        .unwrap_or(f64::NAN)
}

/// # Safety
/// Supply valid, aligned, non-overlapping buffers.
/// `scattering_mode`: `0` = Takizuka-Abe (3 uniforms/pair), `1` = Nanbu (2 uniforms/pair).
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_nanbu_pairs(
    input: *const f64,
    len: usize,
    output: *mut f64,
    out_len: usize,
    phase: u32,
    scattering_mode: u32,
) -> i32 {
    if input.is_null()
        || output.is_null()
        || len > isize::MAX as usize / 8
        || out_len > isize::MAX as usize / 8
    {
        return 1;
    }
    let result = unsafe {
        pairs_with_mode(
            std::slice::from_raw_parts(input, len),
            std::slice::from_raw_parts_mut(output, out_len),
            phase,
            scattering_mode,
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

/// # Safety
/// Supply valid, aligned, non-overlapping buffers for all declared lengths.
/// `control` has 9 f64 elements:
/// `[radius, length, weight, radial_cells, axial_cells, has_radial_break, radial_break_m, has_axial_break, axial_break_m]`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_axisymmetric_partition(
    state: *const f64,
    len: usize,
    control: *const f64,
    control_len: usize,
    out: *mut f64,
    out_len: usize,
    scratch: *mut f64,
    scratch_len: usize,
) -> i32 {
    if state.is_null()
        || control.is_null()
        || out.is_null()
        || scratch.is_null()
        || [len, control_len, out_len, scratch_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        axisymmetric_partition(
            std::slice::from_raw_parts(state, len),
            std::slice::from_raw_parts(control, control_len),
            std::slice::from_raw_parts_mut(out, out_len),
            std::slice::from_raw_parts_mut(scratch, scratch_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

/// # Safety
/// Buffers must be valid, aligned, and non-overlapping. Pairs must be disjoint.
/// `collision_method`: `0` = fixed Cartesian, `1` = adaptive Cartesian, `2` = axisymmetric.
/// `scattering_mode`: `0` = Takizuka-Abe, `1` = Nanbu.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_collide_mode(
    state: *mut f64,
    len: usize,
    work: *const f64,
    work_len: usize,
    output: *mut f64,
    output_len: usize,
    phase: u32,
    collision_method: u32,
    scattering_mode: u32,
) -> i32 {
    if state.is_null()
        || work.is_null()
        || output.is_null()
        || [len, work_len, output_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        collide_with_mode(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            phase,
            collision_method,
            scattering_mode,
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

/// # Safety
/// Supply valid, aligned, non-overlapping buffers.
/// `members` holds three equal rows: original distinct indices, shuffle scratch, and uniforms in `[0, 1)`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_prepare_mode(
    state: *mut f64,
    len: usize,
    work: *mut f64,
    work_len: usize,
    output: *mut f64,
    output_len: usize,
    members: *mut f64,
    members_len: usize,
    collision_method: u32,
    scattering_mode: u32,
) -> i32 {
    if state.is_null()
        || work.is_null()
        || output.is_null()
        || members.is_null()
        || [len, work_len, output_len, members_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        prepare_with_mode(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts_mut(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            std::slice::from_raw_parts_mut(members, members_len),
            collision_method,
            scattering_mode,
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

/// # Safety
/// Supply valid, aligned, non-overlapping buffers. `stats` has exactly 13 elements.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_cell_mode(
    state: *mut f64,
    len: usize,
    work: *const f64,
    work_len: usize,
    output: *mut f64,
    output_len: usize,
    members: *const f64,
    members_len: usize,
    magnetic: f64,
    stats: *mut f64,
    collision_method: u32,
    scattering_mode: u32,
) -> i32 {
    if state.is_null()
        || work.is_null()
        || output.is_null()
        || members.is_null()
        || stats.is_null()
        || [len, work_len, output_len, members_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        cell_with_mode(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            std::slice::from_raw_parts(members, members_len),
            magnetic,
            std::slice::from_raw_parts_mut(stats, 13),
            collision_method,
            scattering_mode,
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

/// # Safety
/// Supply aligned, valid, non-overlapping buffers of the declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_axisymmetric_regime_cell(
    state: *const f64,
    len: usize,
    indices: *const f64,
    count: usize,
    out: *mut f64,
    out_len: usize,
) -> i32 {
    if state.is_null()
        || indices.is_null()
        || out.is_null()
        || [len, count, out_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        axisymmetric_regime_cell(
            std::slice::from_raw_parts(state, len),
            std::slice::from_raw_parts(indices, count),
            std::slice::from_raw_parts_mut(out, out_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}

// ---------------------------------------------------------------------------
// Unit tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64, tol: f64) {
        assert!(
            (a - b).abs() <= tol,
            "expected {a} to be within {tol} of {b} (diff = {})",
            (a - b).abs()
        );
    }

    #[test]
    fn nanbu_a_parameter_all_regimes() {
        // Invalid inputs
        assert!(nanbu_a_parameter(-1.0).is_err());
        assert!(nanbu_a_parameter(f64::NAN).is_err());
        assert!(nanbu_a_parameter(f64::NEG_INFINITY).is_err());

        // Zero and isotropic limits
        assert_eq!(nanbu_a_parameter(0.0).unwrap(), f64::INFINITY);
        assert_eq!(nanbu_a_parameter(1000.0).unwrap(), 0.0);
        assert_eq!(nanbu_a_parameter(f64::INFINITY).unwrap(), 0.0);

        // Small s regime: coth(A) - 1/A = exp(-s) => A ≈ 1 / (1 - exp(-s))
        for s in [1e-12, 1e-6, 1e-3, 0.01, 0.049999, 0.05] {
            let a = nanbu_a_parameter(s).unwrap();
            assert!(a.is_finite() && a > 20.0);
            let expected_r = (-s).exp();
            // For A >= 20, coth(A) - 1 < 8.5e-18, so 1 - 1/A == exp(-s) to machine precision.
            let langevin = 1.0 / a.tanh() - 1.0 / a;
            close(langevin, expected_r, 1e-14);
        }

        // Intermediate regime (Newton solver)
        for s in [0.050001, 0.062, 0.0635, 0.1, 0.5, 1.0, 2.0, 3.0, 6.0, 9.0] {
            let a = nanbu_a_parameter(s).unwrap();
            assert!(a.is_finite() && a > 0.0);
            // Avoid catastrophic cancellation in `1/tanh(a) - 1/a` for small `a`.
            let langevin = if a < 0.1 {
                let sq = a * a;
                a * (1.0 / 3.0
                    + sq * (-1.0 / 45.0
                        + sq * (2.0 / 945.0 + sq * (-1.0 / 4725.0 + sq * (2.0 / 93555.0)))))
            } else {
                1.0 / a.tanh() - 1.0 / a
            };
            close(langevin, (-s).exp(), 5e-15);
        }

        // Large s asymptotic series regime (r < 1e-4, r > 0)
        for s in [9.3, 10.0, 14.0, 20.0, 50.0, 100.0, 700.0] {
            let a = nanbu_a_parameter(s).unwrap();
            let r = (-s).exp();
            assert!(a.is_finite() && a > 0.0);
            // Leading order A ≈ 3*exp(-s)
            close(a / (3.0 * r), 1.0, 1e-6);
        }

        // Continuity across regime boundaries (s = 0.05 and r = 1e-4)
        for boundary in [0.05_f64, (1e4_f64).ln()] {
            let left = nanbu_a_parameter(boundary * (1.0 - 1e-9)).unwrap();
            let right = nanbu_a_parameter(boundary * (1.0 + 1e-9)).unwrap();
            close(left / right, 1.0, 2e-8);
        }
    }

    #[test]
    fn nanbu_first_moment_and_backward_tail() {
        // First Legendre moment E[cos(chi)] == exp(-s) across all regimes
        for s in [
            1e-9, 1e-4, 0.01, 0.049999, 0.05, 0.050001, 0.1, 0.5, 1.0, 3.0, 6.0, 9.21034, 13.8155,
            20.0, 100.0, 744.0,
        ] {
            let n = 16384usize;
            let mut mean = 0.0;
            for i in 0..n {
                let u = (i as f64 + 0.5) / (n as f64);
                let (c, sn) = nanbu_sample_components(s, u).unwrap();
                assert!(c.is_finite() && (-1.0..=1.0).contains(&c));
                assert!(sn.is_finite() && (0.0..=1.0).contains(&sn));
                close(c * c + sn * sn, 1.0, 1e-13);
                mean += c / (n as f64);
            }
            close(mean, (-s).exp(), 1.2e-5);
        }

        // Precision in the rare backward tail (docs/COLLISION-ANGLE-V30.md)
        let tail = 1.0 - f64::EPSILON;
        for s in [0.062_f64, 0.0635_f64] {
            let a = nanbu_a_parameter(s).unwrap();
            let reference = 1.0 + ((1.0 - tail) + tail * (-2.0 * a).exp()).ln() / a;
            let (cos_chi, _) = nanbu_sample_components(s, tail).unwrap();
            close(cos_chi, reference, 2e-13);
        }
        assert!(
            nanbu_sample_components(0.0635, tail).unwrap().0
                <= nanbu_sample_components(0.062, tail).unwrap().0
        );

        // Endpoints and subnormals
        for s in [
            f64::from_bits(1),
            1e-300,
            1e-16,
            0.05,
            (1e4_f64).ln(),
            (1e6_f64).ln(),
            710.0,
            745.0,
            1e308,
            f64::INFINITY,
        ] {
            assert_eq!(nanbu_sample_components(s, 0.0).unwrap().0, 1.0);
            for u in [f64::from_bits(1), 1e-12, 0.25, 0.5, 0.9, 1.0 - f64::EPSILON / 2.0] {
                let (c, sn) = nanbu_sample_components(s, u).unwrap();
                assert!(c.is_finite() && (-1.0..=1.0).contains(&c));
                assert!(sn.is_finite() && (0.0..=1.0).contains(&sn));
            }
        }
    }

    #[test]
    fn nanbu_pair_conserves_momentum_energy_and_relative_speed() {
        let va = [1200.0, -3400.0, 4500.0];
        let vb = [-1100.0, 2200.0, -1500.0];
        let g0 = norm3(va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]);
        for mb in [1.0, 40.0, 84.0, 1e6] {
            for dt in [1e-14, 1e-9, 1e-7, 1e-4, 1e2] {
                let (na, nb, variance) =
                    nanbu_scatter_pair(40.0, 1.0, va, mb, 2.0, vb, 1e18, 10.0, dt, 0.37, 0.61)
                        .unwrap();
                assert!(variance >= 0.0 && variance.is_finite());

                let e_before = 40.0 * (va[0] * va[0] + va[1] * va[1] + va[2] * va[2])
                    + mb * (vb[0] * vb[0] + vb[1] * vb[1] + vb[2] * vb[2]);
                let e_after = 40.0 * (na[0] * na[0] + na[1] * na[1] + na[2] * na[2])
                    + mb * (nb[0] * nb[0] + nb[1] * nb[1] + nb[2] * nb[2]);
                close(e_after / e_before, 1.0, 3e-15);

                let scale = mb.max(40.0) * 1e4;
                for j in 0..3 {
                    let p_before = 40.0 * va[j] + mb * vb[j];
                    let p_after = 40.0 * na[j] + mb * nb[j];
                    close(p_after / scale, p_before / scale, 3e-15);
                }

                let g1 = norm3(na[0] - nb[0], na[1] - nb[1], na[2] - nb[2]);
                close(g1 / g0, 1.0, 3e-15);
            }
        }
    }

    #[test]
    fn axisymmetric_volume_conservation_uniform_and_source_aligned() {
        let radius = 0.2;
        let length = 0.6;
        let total_volume = PI * radius * radius * length;

        // Uniform 4x5 annular grid
        let nr = 4usize;
        let nz = 5usize;
        let n = nr * nz;
        let mut state = vec![0.0; 9 * n];
        for iz in 0..nz {
            for ir in 0..nr {
                let idx = iz * nr + ir;
                let r = (ir as f64 + 0.5) * radius / (nr as f64);
                let phi = idx as f64 * 0.73;
                let z = (iz as f64 + 0.5) * length / (nz as f64);
                let p = &mut state[9 * idx..9 * idx + 9];
                p.copy_from_slice(&[40.0, 1.0, r * phi.cos(), r * phi.sin(), z, 1.0, 2.0, 3.0, 1.0]);
            }
        }
        let control = [radius, length, 7.0, nr as f64, nz as f64, 0.0, 0.0, 0.0, 0.0];
        let mut out = vec![0.0; 1 + 5 * n];
        let mut scratch = vec![0.0; 5 * n + 4];
        axisymmetric_partition(&state, &control, &mut out, &mut scratch).unwrap();
        assert_eq!(out[0] as usize, n);
        let sum_vol: f64 = (0..n).map(|c| out[3 + 4 * c]).sum();
        close(sum_vol, total_volume, 1e-14 * total_volume);

        // Source-aligned grid with declared radial & axial breaks (radius=0.2, source=0.08, slug=0.15)
        let r_axis = AxisymmetricAxis::new(3, radius, Some(0.08)).unwrap();
        let z_axis = AxisymmetricAxis::new(5, length, Some(0.15)).unwrap();
        assert_eq!(r_axis.cells(), 4);
        assert_eq!(z_axis.cells(), 6);
        let n_sa = r_axis.cells() * z_axis.cells();
        let mut state_sa = vec![0.0; 9 * n_sa];
        let mut idx = 0usize;
        for iz in 0..z_axis.cells() {
            for ir in 0..r_axis.cells() {
                let r = 0.5 * (r_axis.edge(ir) + r_axis.edge(ir + 1));
                let z = 0.5 * (z_axis.edge(iz) + z_axis.edge(iz + 1));
                let p = &mut state_sa[9 * idx..9 * idx + 9];
                p.copy_from_slice(&[40.0, 1.0, r, 0.0, z, 0.0, 0.0, 0.0, 1.0]);
                idx += 1;
            }
        }
        let control_sa = [radius, length, 1.0, 3.0, 5.0, 1.0, 0.08, 1.0, 0.15];
        let mut out_sa = vec![0.0; 1 + 5 * n_sa];
        let mut scratch_sa = vec![0.0; 5 * n_sa + 4];
        axisymmetric_partition(&state_sa, &control_sa, &mut out_sa, &mut scratch_sa).unwrap();
        assert_eq!(out_sa[0] as usize, n_sa);
        let sum_vol_sa: f64 = (0..n_sa).map(|c| out_sa[3 + 4 * c]).sum();
        close(sum_vol_sa, total_volume, 1e-14 * total_volume);

        // Inside-source sub-volume must equal pi * 0.08^2 * 0.15 exactly
        let mut inside_vol = 0.0;
        for c in 0..n_sa {
            let offset = out_sa[1 + 4 * c] as usize;
            let p_idx = out_sa[1 + 4 * n_sa + offset] as usize;
            let r = state_sa[9 * p_idx + 2];
            let z = state_sa[9 * p_idx + 4];
            if r < 0.08 && z < 0.15 {
                inside_vol += out_sa[3 + 4 * c];
            }
        }
        close(inside_vol, PI * 0.08 * 0.08 * 0.15, 1e-15);
    }

    #[test]
    fn axisymmetric_cell_conserves_energy_pz_and_matches_measured_torque() {
        let make = |r: f64, phi: f64, cyl: [f64; 3], mass: f64| -> [f64; 9] {
            [
                mass,
                1.0,
                r * phi.cos(),
                r * phi.sin(),
                0.15,
                phi.cos() * cyl[0] - phi.sin() * cyl[1],
                phi.sin() * cyl[0] + phi.cos() * cyl[1],
                cyl[2],
                1.0,
            ]
        };
        for scattering_mode in [SCATTERING_MODE_TAKIZUKA_ABE, SCATTERING_MODE_NANBU] {
            let mut state = [0.0; 18];
            state[..9].copy_from_slice(&make(0.04, 0.7, [3000.0, 6000.0, 1000.0], 40.0));
            state[9..].copy_from_slice(&make(0.08, -1.2, [-1000.0, 2000.0, 5000.0], 84.0));
            let ke_before = 0.5
                * AMU
                * (40.0 * (state[5].powi(2) + state[6].powi(2) + state[7].powi(2))
                    + 84.0 * (state[14].powi(2) + state[15].powi(2) + state[16].powi(2)));
            let pz_before = AMU * (40.0 * state[7] + 84.0 * state[16]);
            let lz_before = canonical_momentum(&state[..9], 0.06)
                + canonical_momentum(&state[9..], 0.06);

            let mut work = [1e18 * 0.5, 10.0, 1e-7, 0.0, 0.0, 0.0, 0.0, 0.0];
            let mut output = [0.0; 7];
            let mut members = [0.0, 1.0, 0.0, 0.0, 0.23, 0.0];
            prepare_with_mode(
                &mut state,
                &mut work,
                &mut output,
                &mut members,
                COLLISION_METHOD_AXISYMMETRIC,
                scattering_mode,
            )
            .unwrap();
            assert!(output[6] > 0.0);
            work[5] = 0.71;
            work[6] = 0.41;
            work[7] = 0.61;
            let mut stats = [0.0; 13];
            cell_with_mode(
                &mut state,
                &work,
                &mut output,
                &members[..2],
                0.06,
                &mut stats,
                COLLISION_METHOD_AXISYMMETRIC,
                scattering_mode,
            )
            .unwrap();

            let ke_after = 0.5
                * AMU
                * (40.0 * (state[5].powi(2) + state[6].powi(2) + state[7].powi(2))
                    + 84.0 * (state[14].powi(2) + state[15].powi(2) + state[16].powi(2)));
            let pz_after = AMU * (40.0 * state[7] + 84.0 * state[16]);
            let lz_after = canonical_momentum(&state[..9], 0.06)
                + canonical_momentum(&state[9..], 0.06);

            assert_eq!(stats[0], 1.0);
            close(ke_after / ke_before, 1.0, 1e-13);
            close(pz_after / pz_before, 1.0, 1e-13);
            // Cell net torque stats[6] equals exact change in canonical momentum
            // AND for a single pair equals |pair_torque| with sign.
            let scale = lz_before.abs().max(stats[6].abs());
            close(lz_after - lz_before, stats[6], 1e-12 * scale);
            close(stats[6].abs(), stats[7], 1e-12 * scale);
            assert!(stats[7] > 0.0, "finite radial gap must produce nonzero torque");
            // Meridional separation for z_a == z_b equals |r_a - r_b| = 0.04
            close(stats[10], 0.04, 1e-14);
            close(stats[12], 0.04, 1e-14);
        }
    }

    #[test]
    fn axisymmetric_zero_relative_cylindrical_flow_has_no_exchange() {
        let mut state = [
            40.0, 1.0, 0.1, 0.0, 0.15, 1200.0, 4000.0, 2100.0, 1.0,
            84.0, 1.0, -0.1, 0.0, 0.15, -1200.0, -4000.0, 2100.0, 1.0,
        ];
        let before = state;
        let work = [1e18 * 0.5, 10.0, 1e-8, 0.0, 1.0, 0.0, 0.0, 0.0];
        let mut output = [0.0; 7];
        let mut stats = [0.0; 13];
        collide_with_mode(
            &mut state,
            &work,
            &mut output,
            0,
            COLLISION_METHOD_AXISYMMETRIC,
            SCATTERING_MODE_NANBU,
        )
        .unwrap();
        assert_eq!(output[6], 0.0);
        cell_with_mode(
            &mut state,
            &work,
            &mut output,
            &[0.0, 1.0],
            0.06,
            &mut stats,
            COLLISION_METHOD_AXISYMMETRIC,
            SCATTERING_MODE_NANBU,
        )
        .unwrap();
        assert_eq!(stats[1], 0.0);
        assert_eq!(stats[5], 1.0);
        for i in 0..18 {
            close(state[i], before[i], 1e-11);
        }
    }

    #[test]
    fn axisymmetric_edges_coincident_and_boundary_breaks() {
        // Coincident break at 0.08 on 5 uniform cells of radius 0.2 must not add a sliver cell.
        let axis = AxisymmetricAxis::new(5, 0.2, Some(0.08)).unwrap();
        assert_eq!(axis.cells(), 5);
        assert_eq!(axis.edge(2), 0.08);
        assert!(axis.edge(3) - axis.edge(2) > 0.03);

        // Near-endpoint breaks must preserve 0 and extent endpoints cleanly.
        for &(brk, probe, expect_lo, expect_hi) in &[
            (1e-16, 5e-17, 0.0, 1e-16),
            (0.2 - 1e-16, 0.2, 0.2 - 1e-16, 0.2),
        ] {
            let ax = AxisymmetricAxis::new(4, 0.2, Some(brk)).unwrap();
            let idx = ax.bin(probe);
            assert_eq!(ax.edge(idx), expect_lo);
            assert_eq!(ax.edge(idx + 1), expect_hi);
        }
    }

    #[test]
    fn axisymmetric_regime_uses_cylindrical_frame() {
        // Rigidly rotating ring at constant radius r = 0.05 with zero thermal spread
        // in cylindrical frame must report zero temperature (not huge Cartesian rotational spread).
        let r = 0.05;
        let omega = 2e6;
        let n = 8usize;
        let mut state = vec![0.0; 9 * n];
        let mut indices = vec![0.0; n];
        for i in 0..n {
            let phi = 2.0 * PI * (i as f64) / (n as f64);
            let x = r * phi.cos();
            let y = r * phi.sin();
            let vx = -omega * y;
            let vy = omega * x;
            let p = &mut state[9 * i..9 * i + 9];
            p.copy_from_slice(&[40.0, 1.0, x, y, 0.1, vx, vy, 500.0, 1.0]);
            indices[i] = i as f64;
        }
        let mut out = [0.0; 17];
        axisymmetric_regime_cell(&state, &indices, &mut out).unwrap();
        assert_eq!(out[0], n as f64);
        assert_eq!(out[1], n as f64);
        assert_eq!(out[2], 1.0);
        // Mean cylindrical velocity: [0, omega * r, 500]
        close(out[7], 0.0, 1e-9);
        close(out[8], omega * r, 1e-9);
        close(out[9], 500.0, 1e-9);
        // Residual temperature in cylindrical frame is ~0 eV
        close(out[6], 0.0, 1e-20);
    }
}
