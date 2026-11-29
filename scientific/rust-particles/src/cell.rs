//! Cartesian cell collision diagnostics and commit. Cell order remains unchanged.
use super::{AMU, CHARGE, norm3, resident::collide};
fn canonical(p: &[f64], magnetic: f64) -> f64 {
    p[0] * AMU * (p[2] * p[6] - p[3] * p[5])
        + p[1] * CHARGE * magnetic * (p[2] * p[2] + p[3] * p[3]) / 2.
}
fn prepare(
    state: &mut [f64],
    work: &mut [f64],
    output: &mut [f64],
    members: &mut [f64],
) -> Result<(), ()> {
    if members.len() % 3 != 0 {
        return Err(());
    }
    let n = members.len() / 3;
    if n < 2 || work.len() != 3 + 5 * (n / 2) {
        return Err(());
    }
    let (original, rest) = members.split_at_mut(n);
    let (order, uniforms) = rest.split_at_mut(n);
    if original
        .iter()
        .any(|i| !i.is_finite() || *i < 0. || i.fract() != 0. || *i >= (state.len() / 9) as f64)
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
    collide(state, work, output, 0)
}
/// # Safety
/// Supply valid aligned non-overlapping buffers. Members has three equal rows:
/// original distinct indices, shuffle scratch, and uniform draws in [0,1).
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_prepare(
    state: *mut f64,
    len: usize,
    work: *mut f64,
    work_len: usize,
    output: *mut f64,
    output_len: usize,
    members: *mut f64,
    members_len: usize,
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
        prepare(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts_mut(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            std::slice::from_raw_parts_mut(members, members_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
fn cell(
    state: &mut [f64],
    work: &[f64],
    output: &mut [f64],
    members: &[f64],
    magnetic: f64,
    stats: &mut [f64],
) -> Result<(), ()> {
    if state.len() % 9 != 0
        || stats.len() != 13
        || !magnetic.is_finite()
        || members
            .iter()
            .any(|i| !i.is_finite() || *i < 0. || i.fract() != 0. || *i >= (state.len() / 9) as f64)
        || work.len() != 3 + 5 * (members.len() / 2)
    {
        return Err(());
    }
    let before: f64 = members
        .iter()
        .map(|i| canonical(&state[*i as usize * 9..][..9], magnetic))
        .sum();
    collide(state, work, output, 1)?;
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
        if a[5..8] == b[5..8] {
            stats[5] += 1.;
        }
        let impulse = [(y[0] - a[5]) * a[0] * AMU, (y[1] - a[6]) * a[0] * AMU];
        let radial_gap = norm3(a[2], a[3], 0.) - norm3(b[2], b[3], 0.);
        let separation = norm3(a[2] - b[2], a[3] - b[3], a[4] - b[4]);
        let torque = (a[2] - b[2]) * impulse[1] - (a[3] - b[3]) * impulse[0];
        stats[7] += torque.abs();
        stats[8] += torque * torque;
        stats[9] += separation * separation;
        stats[10] = stats[10].max(separation);
        stats[11] += radial_gap * radial_gap;
        stats[12] = stats[12].max(radial_gap.abs());
    }
    if stats[0] > 0. {
        stats[2] /= stats[0];
    }
    collide(state, work, output, 2)?;
    let after: f64 = members
        .iter()
        .map(|i| canonical(&state[*i as usize * 9..][..9], magnetic))
        .sum();
    stats[6] = after - before;
    Ok(())
}
/// # Safety
/// Supply valid aligned non-overlapping buffers. Stats has exactly 13 elements.
/// Members must identify the original cell, with distinct indices. Pairs must
/// contain each shuffled member once at most. Phase-zero metadata must be ready.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_cell(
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
        cell(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            std::slice::from_raw_parts(members, members_len),
            magnetic,
            std::slice::from_raw_parts_mut(stats, 13),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_members_cannot_commit_velocities() {
        let mut state = [40., 1., 0., 0., 0., 1., 2., 3., 1.];
        let before = state;
        assert!(
            cell(
                &mut state,
                &[1., 10., 1e-7],
                &mut [],
                &[1.],
                0.,
                &mut [0.; 13]
            )
            .is_err()
        );
        assert_eq!(state, before);
    }
}
