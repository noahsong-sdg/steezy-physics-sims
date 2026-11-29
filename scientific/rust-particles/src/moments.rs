//! Snapshot moments in original particle order, with separate source species.
use super::{AMU, CHARGE, norm3};
fn canonical(p: &[f64], b: f64) -> f64 {
    p[0] * AMU * (p[2] * p[6] - p[3] * p[5]) + p[1] * CHARGE * b * (p[2] * p[2] + p[3] * p[3]) / 2.
}
fn moments(state: &[f64], c: &[f64], out: &mut [f64]) -> Result<(), ()> {
    if state.len() % 9 != 0
        || c.len() != 7
        || out.len() != 13
        || !state.iter().chain(c).all(|x| x.is_finite())
        || c[0] <= 0.
        || c[4].fract() != 0.
        || c[4] <= 0.
        || c[4] >= (state.len() / 9) as f64
    {
        return Err(());
    }
    out.fill(0.);
    for p in state.chunks_exact(9).filter(|p| p[8] == 1.) {
        let r2 = (p[2] * p[2] + p[3] * p[3]) / (c[0] * c[0]);
        out[0] += p[0] * AMU * (p[5] * p[5] + p[6] * p[6] + p[7] * p[7]) / 2.
            + p[1] * CHARGE * c[1] * (r2 * r2 - c[2] * r2);
        out[1] += canonical(p, c[3]);
    }
    let split = c[4] as usize * 9;
    for (group, y) in [&state[..split], &state[split..]]
        .into_iter()
        .zip(out[2..12].chunks_exact_mut(5))
    {
        let mut n = 0.;
        let mut sum_r2 = 0.;
        let mut angular = 0.;
        let mut axial = 0.;
        let mut radius = 0.;
        let mut momentum = 0.;
        for p in group.chunks_exact(9).filter(|p| p[8] == 1.) {
            n += 1.;
            sum_r2 += p[2] * p[2] + p[3] * p[3];
            angular += p[2] * p[6] - p[3] * p[5];
            axial += p[7];
            radius += norm3(p[2], p[3], 0.);
            momentum += canonical(p, c[3]);
        }
        if n == 0. {
            continue;
        }
        let omega = if sum_r2 == 0. { 0. } else { angular / sum_r2 };
        let vz = axial / n;
        let mut thermal = 0.;
        for p in group.chunks_exact(9).filter(|p| p[8] == 1.) {
            thermal = thermal
                + (p[5] + omega * p[3]).powi(2)
                + (p[6] - omega * p[2]).powi(2)
                + (p[7] - vz).powi(2);
        }
        y.copy_from_slice(&[
            n,
            radius / n,
            group[0] * AMU * thermal / (3. * n * CHARGE),
            omega,
            momentum / n,
        ]);
    }
    if !out.iter().all(|x| x.is_finite()) {
        return Err(());
    }
    Ok(())
}
/// # Safety
/// Supply valid aligned non-overlapping buffers for all declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_moments(
    state: *const f64,
    len: usize,
    control: *const f64,
    control_len: usize,
    out: *mut f64,
    out_len: usize,
) -> i32 {
    if state.is_null()
        || control.is_null()
        || out.is_null()
        || [len, control_len, out_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        moments(
            std::slice::from_raw_parts(state, len),
            std::slice::from_raw_parts(control, control_len),
            std::slice::from_raw_parts_mut(out, out_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
