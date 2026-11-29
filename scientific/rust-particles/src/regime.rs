//! Cell species counts, mean velocities, and unbiased residual temperatures.
use super::{AMU, CHARGE};
fn sample(state: &[f64], indices: &[f64], out: &mut [f64]) -> Result<(), ()> {
    if state.len() % 9 != 0 || out.len() != 17 {
        return Err(());
    }
    // Group order follows first appearance, as in the TypeScript Map.
    let mut groups = [[0.; 7]; 2];
    let mut used = 0;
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
            g[4 + k] += p[5 + k];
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
            let mut residual = 0.;
            for k in 0..3 {
                residual += (p[5 + k] - g[4 + k]).powi(2);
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
/// # Safety
/// Supply aligned, valid, non-overlapping buffers of the declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_regime_cell(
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
    unsafe {
        match sample(
            std::slice::from_raw_parts(state, len),
            std::slice::from_raw_parts(indices, count),
            std::slice::from_raw_parts_mut(out, out_len),
        ) {
            Ok(()) => 0,
            Err(()) => 1,
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sampling_boundary() {
        let mut out = [0.; 17];
        assert_eq!(sample(&[], &[], &mut out), Ok(()));
        assert_eq!(out[0], 0.);
        assert_eq!(sample(&[], &[0.], &mut out), Err(()));
        assert_eq!(sample(&[0.; 9], &[f64::NAN], &mut out), Err(()));
    }
}
