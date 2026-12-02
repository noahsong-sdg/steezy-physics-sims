//! Batched Takizuka–Abe pair rotations. SI inputs, masses in atomic mass units.
mod axisymmetric_nanbu;
mod cell;
mod contact;
mod contact_poly;
mod coupled_target;
mod fuel_transport;
mod moments;
mod partition;
mod random;
mod regime;
mod resident;
const AMU: f64 = 1.66053906660e-27;
const CHARGE: f64 = 1.602176634e-19;
const EPSILON: f64 = 8.8541878128e-12;
const SOURCES: &str = concat!(
    include_str!("lib.rs"),
    include_str!("axisymmetric_nanbu.rs"),
    include_str!("coupled_target.rs"),
    include_str!("fuel_transport.rs"),
    include_str!("resident.rs"),
    include_str!("cell.rs"),
    include_str!("partition.rs"),
    include_str!("moments.rs"),
    include_str!("random.rs"),
    include_str!("regime.rs"),
    include_str!("contact.rs"),
    include_str!("contact_poly.rs"),
    include_str!("../Cargo.toml"),
    include_str!("../rust-toolchain.toml")
);

/// Scale before squaring to preserve finite large and subnormal vectors.
/// WebAssembly has hardware sqrt but no hardware fused multiply-add.
fn norm3(x: f64, y: f64, z: f64) -> f64 {
    let scale = x.abs().max(y.abs()).max(z.abs());
    if scale == 0. || !scale.is_finite() {
        return scale;
    }
    let (x, y, z) = (x / scale, y / scale, z / scale);
    scale * (x * x + y * y + z * z).sqrt()
}

fn pairs(input: &[f64], output: &mut [f64], phase: u32) -> Result<(), ()> {
    if input.len() < 3
        || (input.len() - 3) % 13 != 0
        || output.len() != 7 * ((input.len() - 3) / 13)
        || phase > 1
        || !input.iter().all(|v| v.is_finite())
        || input[0] < 0.
        || input[1] <= 0.
        || input[2] < 0.
    {
        return Err(());
    }
    for (x, y) in input[3..].chunks_exact(13).zip(output.chunks_exact_mut(7)) {
        pair(x, y, input, phase)?;
    }
    Ok(())
}
// Callers validate lengths, finite inputs, control values, and phase before each batch.
fn pair(x: &[f64], y: &mut [f64], control: &[f64], phase: u32) -> Result<(), ()> {
    if x[0] <= 0.
        || x[2] <= 0.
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
            factor.powi(2) * control[0] * control[1] * control[2]
                / (8. * std::f64::consts::PI * g.powi(3))
        };
        if !variance.is_finite() {
            return Err(());
        }
        y[0] = g;
        y[6] = variance;
        return Ok(());
    }
    // Phase one consumes the same pair state and phase-zero metadata.
    let g = y[0];
    let variance = y[6];
    if !variance.is_finite() || variance < 0. || (variance > 0. && (!g.is_finite() || g <= 0.)) {
        return Err(());
    }
    if variance == 0. {
        y[..6].copy_from_slice(&x[4..10]);
        return Ok(());
    }
    if x[10..].iter().any(|v| *v < 0. || *v >= 1.) {
        return Err(());
    }
    let d = gvec.map(|v| v / g);
    let least = if d[1].abs() < d[0].abs() { 1 } else { 0 };
    let axis = if d[2].abs() < d[least].abs() {
        2
    } else {
        least
    };
    let mut b = [0.; 3];
    b[axis] = 1.;
    let cross = |a: [f64; 3], b: [f64; 3]| {
        [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0],
        ]
    };
    let c = cross(d, b);
    let norm = norm3(c[0], c[1], c[2]);
    let e1 = c.map(|v| v / norm);
    let e2 = cross(d, e1);
    let delta = variance.sqrt()
        * (-2. * (-x[10]).ln_1p()).sqrt()
        * (2. * std::f64::consts::PI * x[11]).cos();
    let square = delta * delta;
    let cosine = if delta.abs() > 1. {
        (1. / square - 1.) / (1. / square + 1.)
    } else {
        (1. - square) / (1. + square)
    };
    let sine = if delta.abs() > 1. {
        2. / (delta + 1. / delta)
    } else {
        2. * delta / (1. + square)
    };
    let angle = 2. * std::f64::consts::PI * x[12];
    let fa = x[0] / (x[0] + x[2]);
    let fb = x[2] / (x[0] + x[2]);
    for j in 0..3 {
        let rotated = g * (d[j] * cosine + (e1[j] * angle.cos() + e2[j] * angle.sin()) * sine);
        let center = fa * x[4 + j] + fb * x[7 + j];
        y[j] = center + fb * rotated;
        y[j + 3] = center - fa * rotated;
    }
    if !y.iter().all(|v| v.is_finite()) {
        return Err(());
    }

    Ok(())
}

#[unsafe(no_mangle)]
pub extern "C" fn mass_particles_sources_ptr() -> *const u8 {
    SOURCES.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn mass_particles_sources_len() -> usize {
    SOURCES.len()
}
#[unsafe(no_mangle)]
pub extern "C" fn mass_particles_alloc(len: usize) -> *mut f64 {
    Box::into_raw(vec![0.; len].into_boxed_slice()) as *mut f64
}
/// # Safety
/// Supply the original pointer and length from one allocation. Free it once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_particles_free(pointer: *mut f64, len: usize) {
    unsafe {
        drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(
            pointer, len,
        )));
    }
}
/// # Safety
/// Supply valid, aligned, non-overlapping buffers. Discard output on error.
/// Call phase zero before phase one. Preserve pair inputs and output metadata between phases.
/// Only the three uniform draws per pair can change between phases.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_particles_pairs(
    input: *const f64,
    len: usize,
    output: *mut f64,
    out_len: usize,
    phase: u32,
) -> i32 {
    if input.is_null()
        || output.is_null()
        || len > isize::MAX as usize / 8
        || out_len > isize::MAX as usize / 8
    {
        return 1;
    }
    let (x, y) = unsafe {
        (
            std::slice::from_raw_parts(input, len),
            std::slice::from_raw_parts_mut(output, out_len),
        )
    };
    if pairs(x, y, phase).is_ok() { 0 } else { 1 }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn scaled_norm_extremes() {
        for (x, y, z) in [
            (0., 0., 0.),
            (3., -4., 12.),
            (1e300, -2e300, 3e300),
            (1e-300, 2e-300, -3e-300),
            (f64::from_bits(1), 0., 0.),
            (f64::MAX, 0., 0.),
        ] {
            let expected = x.hypot(y).hypot(z);
            let actual = norm3(x, y, z);
            assert!(actual.is_finite());
            assert!((actual - expected).abs() <= 4. * f64::EPSILON * expected);
        }
        assert_eq!(norm3(f64::MAX, f64::MAX, 0.), f64::INFINITY);
    }
    #[test]
    fn energy_and_momentum() {
        let x = [
            1e18, 10., 1e-7, 40., 1., 84., 2., 1000., -500., 700., -300., 900., 50., 0.2, 0.3, 0.4,
        ];
        let mut out = [0.; 7];
        pairs(&x, &mut out, 0).unwrap();
        pairs(&x, &mut out, 1).unwrap();
        for j in 0..3 {
            assert!(
                (40. * out[j] + 84. * out[j + 3] - 40. * x[j + 7] - 84. * x[j + 10]).abs() < 1e-9
            );
        }
        let before: f64 = (0..3)
            .map(|j| 40. * x[j + 7].powi(2) + 84. * x[j + 10].powi(2))
            .sum();
        let after: f64 = (0..3)
            .map(|j| 40. * out[j].powi(2) + 84. * out[j + 3].powi(2))
            .sum();
        assert!((after / before - 1.).abs() < 1e-14);
    }
    #[test]
    fn invalid_input() {
        assert!(pairs(&[], &mut [], 0).is_err());
    }
}
