//! Persistent particle rows: mass, charge, x/y/z, vx/vy/vz, active flag.
use super::{AMU, CHARGE, norm3, pair};
fn valid(state: &[f64]) -> bool {
    state.len() % 9 == 0
        && state.iter().all(|v| v.is_finite())
        && state
            .chunks_exact(9)
            .all(|p| p[0] > 0. && p[1] >= 1. && p[1].fract() == 0. && (p[8] == 0. || p[8] == 1.))
}
// Only conservative travel bounds use this fast path. Contact checks retain norm3.
fn bound_norm(x: f64, y: f64, z: f64) -> f64 {
    let square = x * x + y * y + z * z;
    if square.is_normal() {
        square.sqrt()
    } else {
        norm3(x, y, z)
    }
}
fn advance(state: &mut [f64], c: &[f64], flags: &mut [f64]) -> Result<(), ()> {
    if !valid(state)
        || c.len() != 7
        || flags.len() != state.len() / 9 + 3
        || !c.iter().all(|v| v.is_finite())
        || c[0] <= 0.
        || c[1] <= 0.
        || c[2] <= 0.
        || c[4] < 0.
        || c[5] < 0.
        || (c[6] != 0. && c[6] != 1.)
    {
        return Err(());
    }
    let (dt, a, length, b, v, k) = (c[0], c[1], c[2], c[3], c[4], c[5]);
    // The first n values hold ordered boundary indices. The tail holds count and totals.
    let (candidates, statistics) = flags.split_at_mut(state.len() / 9);
    statistics[0] = 0.;
    for (index, p) in state.chunks_exact_mut(9).enumerate() {
        if p[8] == 0. {
            continue;
        }
        let qm = p[1] * CHARGE / (p[0] * AMU);
        let mid = [
            p[2] + p[5] * (dt / 2.),
            p[3] + p[6] * (dt / 2.),
            p[4] + p[7] * (dt / 2.),
        ];
        let slope = 2. * v / a.powi(2) * (k - 2. * (mid[0] * mid[0] + mid[1] * mid[1]) / a.powi(2));
        let impulse = [
            slope * mid[0] * (qm * dt / 2.),
            slope * mid[1] * (qm * dt / 2.),
        ];
        let minus = [p[5] + impulse[0], p[6] + impulse[1]];
        let t = b * (qm * dt / 2.);
        let s = t * (2. / (1. + t * t));
        let prime = [minus[0] + minus[1] * t, minus[1] - minus[0] * t];
        let velocity = [
            minus[0] + prime[1] * s + impulse[0],
            minus[1] - prime[0] * s + impulse[1],
            p[7],
        ];
        let mut end = [
            mid[0] + velocity[0] * (dt / 2.),
            mid[1] + velocity[1] * (dt / 2.),
            mid[2] + velocity[2] * (dt / 2.),
        ];
        let travel = dt * (bound_norm(p[5], p[6], p[7]) + qm * 2. * v * (k + 2.) / a * dt);
        let wall_excluded = a - bound_norm(p[2], p[3], 0.) > travel + 64. * f64::EPSILON * a;
        let axial_excluded = c[6] == 1.
            || (end[2] > 64. * f64::EPSILON * length
                && end[2] < length - 64. * f64::EPSILON * length
                && !(p[4] == 0. && p[7] < 0.)
                && !(p[4] == length && p[7] > 0.));
        if !wall_excluded || !axial_excluded {
            candidates[statistics[0] as usize] = index as f64;
            statistics[0] += 1.;
            statistics[2] += 1.;
            continue;
        }
        if !end.iter().chain(velocity.iter()).all(|v| v.is_finite()) {
            return Err(());
        }
        if c[6] == 1. {
            end[2] = ((end[2] % length) + length) % length;
        }
        statistics[1] += 1.;
        p[2..5].copy_from_slice(&end);
        p[5..8].copy_from_slice(&velocity);
    }
    Ok(())
}
pub(super) fn collide(
    state: &mut [f64],
    work: &[f64],
    output: &mut [f64],
    phase: u32,
) -> Result<(), ()> {
    if state.len() % 9 != 0
        || work.len() < 3
        || (work.len() - 3) % 5 != 0
        || output.len() != 7 * ((work.len() - 3) / 5)
        || !work.iter().all(|v| v.is_finite())
        || phase > 2
        || (phase < 2 && (work[0] < 0. || work[1] <= 0. || work[2] < 0.))
        || (phase == 2 && !output.iter().all(|v| v.is_finite()))
    {
        return Err(());
    }
    // Validate all indices before any commit. The caller supplies disjoint pairs.
    for w in work[3..].chunks_exact(5) {
        for index in &w[..2] {
            if *index < 0. || index.fract() != 0. || *index >= (state.len() / 9) as f64 {
                return Err(());
            }
        }
    }
    for (w, y) in work[3..].chunks_exact(5).zip(output.chunks_exact_mut(7)) {
        let (a, b) = (w[0] as usize * 9, w[1] as usize * 9);
        if phase == 2 {
            state[a + 5..a + 8].copy_from_slice(&y[..3]);
            state[b + 5..b + 8].copy_from_slice(&y[3..6]);
            continue;
        }
        let mut x = [0.; 13];
        x[..4].copy_from_slice(&[state[a], state[a + 1], state[b], state[b + 1]]);
        x[4..7].copy_from_slice(&state[a + 5..a + 8]);
        x[7..10].copy_from_slice(&state[b + 5..b + 8]);
        x[10..13].copy_from_slice(&w[2..5]);
        if !x[..10].iter().all(|v| v.is_finite()) {
            return Err(());
        }
        pair(&x, y, work, phase)?;
    }
    Ok(())
}
/// # Safety
/// All buffers must be valid, aligned and non-overlapping for the declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_advance(
    state: *mut f64,
    len: usize,
    control: *const f64,
    control_len: usize,
    flags: *mut f64,
    flags_len: usize,
) -> i32 {
    if state.is_null()
        || control.is_null()
        || flags.is_null()
        || [len, control_len, flags_len]
            .iter()
            .any(|n| *n > isize::MAX as usize / 8)
    {
        return 1;
    }
    let result = unsafe {
        advance(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts(control, control_len),
            std::slice::from_raw_parts_mut(flags, flags_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
/// # Safety
/// Buffers must be valid, aligned and non-overlapping. Pairs must be disjoint.
/// Call phases zero, one, two in order. Change only uniform draws between phases.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_collide(
    state: *mut f64,
    len: usize,
    work: *const f64,
    work_len: usize,
    output: *mut f64,
    output_len: usize,
    phase: u32,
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
        collide(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts(work, work_len),
            std::slice::from_raw_parts_mut(output, output_len),
            phase,
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bound_norm_retains_extreme_values_and_roundoff_margin() {
        for exponent in -320..=308 {
            let x = 10_f64.powf(exponent as f64);
            let expected = norm3(x, -x / 2., x / 3.);
            let actual = bound_norm(x, -x / 2., x / 3.);
            assert!(actual.is_finite());
            if expected > 0. {
                assert!((actual / expected - 1.).abs() <= 4. * f64::EPSILON);
            } else {
                assert_eq!(actual, expected);
            }
        }
        for x in [f64::from_bits(1), f64::MAX] {
            assert_eq!(bound_norm(x, 0., 0.), x);
        }
        assert_eq!(bound_norm(f64::MAX, f64::MAX, 0.), f64::INFINITY);
    }
    #[test]
    fn zero_field_drift_and_boundary_deferral() {
        let mut p = [40., 1., 0., 0., 0.5, 1., 2., 3., 1.];
        let mut flags = [0.; 4];
        advance(&mut p, &[0.01, 1., 1., 0., 0., 1., 0.], &mut flags).unwrap();
        assert_eq!(flags, [0., 0., 1., 0.]);
        assert!((p[2] - 0.01).abs() < 1e-15);
        assert_eq!(&p[5..8], &[1., 2., 3.]);
        let before = p;
        advance(&mut p, &[1., 1., 1., 0., 0., 1., 0.], &mut flags).unwrap();
        assert_eq!(flags, [0., 1., 1., 1.]);
        assert_eq!(p, before);
    }
    #[test]
    fn near_wall_steps_remain_deferred() {
        for distance in [0., f64::EPSILON, 32. * f64::EPSILON, 64. * f64::EPSILON] {
            let mut p = [40., 1., 1. - distance, 0., 0.5, 0., 0., 0., 1.];
            let before = p;
            let mut flags = [0.; 4];
            advance(&mut p, &[1e-7, 1., 1., 0., 0., 1., 0.], &mut flags).unwrap();
            assert_eq!(&flags[..2], &[0., 1.]);
            assert_eq!(p, before);
        }
    }
    #[test]
    fn invalid_step_preserves_state() {
        let mut p = [40., 1., 0., 0., 0.5, 1., 2., 3., 1.];
        let before = p;
        assert!(advance(&mut p, &[f64::NAN, 1., 1., 0., 0., 1., 0.], &mut [0.; 4]).is_err());
        assert_eq!(p, before);
    }
}
