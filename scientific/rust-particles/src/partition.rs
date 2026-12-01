//! Stable partitions use only buffers allocated before shared particle views.
use super::norm3;
fn area(x0: f64, x1: f64, y0: f64, y1: f64, a: f64) -> f64 {
    let primitive = |x: f64, y: f64| {
        if x == 0. || y == 0. {
            return 0.;
        }
        let sign = x.signum() * y.signum();
        let x = x.abs().min(a);
        let y = y.abs().min(a);
        if x * x + y * y <= a * a {
            return sign * x * y;
        }
        let cut = (a * a - y * y).max(0.).sqrt();
        let integral = |u: f64| (u * (a * a - u * u).max(0.).sqrt() + a * a * (u / a).asin()) / 2.;
        sign * (cut * y + integral(x) - integral(cut))
    };
    (primitive(x1, y1) - primitive(x0, y1) - primitive(x1, y0) + primitive(x0, y0)).max(0.)
}

fn visit(
    state: &[f64],
    group: &mut [f64],
    temp: &mut [f64],
    low: [f64; 3],
    high: [f64; 3],
    depth: usize,
    c: &[f64],
    out: &mut [f64],
    cells: &mut usize,
    cursor: &mut usize,
    n: usize,
) -> Result<(), ()> {
    if group.is_empty() {
        return Ok(());
    }
    if group.len() > c[5] as usize && depth < (c[6] as usize) {
        let mut axes = [0, 1, 2];
        axes.sort_by(|i, j| {
            (high[*j] - low[*j])
                .total_cmp(&(high[*i] - low[*i]))
                .then(i.cmp(j))
        });
        for axis in axes {
            let middle = (low[axis] + high[axis]) / 2.;
            let left = group
                .iter()
                .filter(|i| state[9 * (**i as usize) + 2 + axis] < middle)
                .count();
            let right = group.len() - left;
            if (left > 0 && (left as f64) < c[5] / 4.) || (right > 0 && (right as f64) < c[5] / 4.)
            {
                continue;
            }
            let mut li = 0;
            let mut ri = left;
            for index in group.iter() {
                if state[9 * (*index as usize) + 2 + axis] < middle {
                    temp[li] = *index;
                    li += 1;
                } else {
                    temp[ri] = *index;
                    ri += 1;
                }
            }
            group.copy_from_slice(temp);
            let (left_group, right_group) = group.split_at_mut(left);
            let (left_temp, right_temp) = temp.split_at_mut(left);
            let mut lh = high;
            lh[axis] = middle;
            let mut rl = low;
            rl[axis] = middle;
            visit(
                state,
                left_group,
                left_temp,
                low,
                lh,
                depth + 1,
                c,
                out,
                cells,
                cursor,
                n,
            )?;
            visit(
                state,
                right_group,
                right_temp,
                rl,
                high,
                depth + 1,
                c,
                out,
                cells,
                cursor,
                n,
            )?;
            return Ok(());
        }
    }
    let volume = area(low[0], high[0], low[1], high[1], c[0]) * (high[2] - low[2]);
    if !volume.is_finite() || volume <= 0. {
        return Err(());
    }
    out[1 + 4 * (*cells)..1 + 4 * (*cells) + 4].copy_from_slice(&[
        *cursor as f64,
        group.len() as f64,
        volume,
        depth as f64,
    ]);
    out[1 + 4 * n + *cursor..1 + 4 * n + *cursor + group.len()].copy_from_slice(group);
    *cursor += group.len();
    *cells += 1;
    Ok(())
}
fn partition(state: &[f64], c: &[f64], out: &mut [f64], scratch: &mut [f64]) -> Result<(), ()> {
    let n = state.len() / 9;
    if state.len() % 9 != 0
        || c.len() != 7
        || out.len() != 1 + 5 * n
        || scratch.len() != 5 * n + 4
        || !c.iter().all(|v| v.is_finite())
        || c[0] <= 0.
        || c[1] <= 0.
        || c[2] <= 0.
        || (c[3] != 0. && c[3] != 1.)
        || c[4].fract() != 0.
        || !(2. ..=12.).contains(&c[4])
        || c[5].fract() != 0.
        || !(16. ..=256.).contains(&c[5])
        || c[6].fract() != 0.
        || !(3. ..=24.).contains(&c[6])
    {
        return Err(());
    }
    let mut cells = 0;
    if c[3] == 1. {
        let mut active = 0;
        for (i, p) in state.chunks_exact(9).enumerate() {
            if p[8] == 0. {
                continue;
            }
            if !p[2..5].iter().all(|v| v.is_finite())
                || norm3(p[2], p[3], 0.) > c[0] * (1. + 64. * f64::EPSILON)
                || p[4] < 0.
                || p[4] > c[1]
            {
                return Err(());
            }
            scratch[active] = i as f64;
            active += 1;
        }
        let (group, temp) = scratch.split_at_mut(n);
        let mut cursor = 0;
        visit(
            state,
            &mut group[..active],
            &mut temp[..active],
            [-c[0], -c[0], 0.],
            [c[0], c[0], c[1]],
            0,
            c,
            out,
            &mut cells,
            &mut cursor,
            n,
        )?;
    } else {
        let width = 2. * c[0] / c[4];
        let nz = (c[1] / width).ceil().max(1.);
        let dz = c[1] / nz;
        let table = (n + 1).next_power_of_two();
        let (assignment, rest) = scratch.split_at_mut(n);
        let (keys, rest) = rest.split_at_mut(table);
        let slots = &mut rest[..table];
        slots.fill(0.);
        for (i, p) in state.chunks_exact(9).enumerate() {
            if p[8] == 0. {
                continue;
            }
            if !p[2..5].iter().all(|v| v.is_finite()) {
                return Err(());
            }
            let ix = ((p[2] + c[0]) / width).floor().max(0.).min(c[4] - 1.);
            let iy = ((p[3] + c[0]) / width).floor().max(0.).min(c[4] - 1.);
            let iz = (p[4] / dz).floor().max(0.).min(nz - 1.);
            let key = ix + c[4] * (iy + c[4] * iz);
            let mut hash = key.to_bits();
            hash = (hash ^ (hash >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
            hash = (hash ^ (hash >> 27)).wrapping_mul(0x94d049bb133111eb);
            hash ^= hash >> 31;
            let mut slot = hash as usize & (table - 1);
            while slots[slot] != 0. && keys[slot] != key {
                slot = (slot + 1) & (table - 1);
            }
            if slots[slot] == 0. {
                let volume = area(
                    -c[0] + ix * width,
                    -c[0] + (ix + 1.) * width,
                    -c[0] + iy * width,
                    -c[0] + (iy + 1.) * width,
                    c[0],
                ) * dz;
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
            out[1 + 4 * cell] = cursor;
            cursor += out[2 + 4 * cell];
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
    }
    out[0] = cells as f64;
    Ok(())
}
/// # Safety
/// Supply valid aligned non-overlapping buffers for all declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_resident_partition(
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
        partition(
            std::slice::from_raw_parts(state, len),
            std::slice::from_raw_parts(control, control_len),
            std::slice::from_raw_parts_mut(out, out_len),
            std::slice::from_raw_parts_mut(scratch, scratch_len),
        )
    };
    if result.is_ok() { 0 } else { 1 }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fixed_scan_retains_sparse_order_and_resets_scratch() {
        let mut state = [0.; 9 * 9];
        let mut output = [0.; 1 + 5 * 9];
        let mut scratch = [0.; 5 * 9 + 4];
        let control = [1., 1., 1., 0., 3., 32., 15.];
        for active in [&[][..], &[8], &[0, 3, 8], &[1, 7], &[]] {
            for (i, p) in state.chunks_exact_mut(9).enumerate() {
                p[2] = if active.contains(&i) { 0. } else { f64::NAN };
                p[4] = 0.5;
                p[8] = if active.contains(&i) { 1. } else { 0. };
            }
            partition(&state, &control, &mut output, &mut scratch).unwrap();
            assert_eq!(output[0], if active.is_empty() { 0. } else { 1. });
            if !active.is_empty() {
                assert_eq!(output[1], 0.);
                assert_eq!(output[2], active.len() as f64);
                assert!(output[3] > 0.);
                assert_eq!(output[4], 0.);
                let indices: Vec<_> = active.iter().map(|i| *i as f64).collect();
                assert_eq!(&output[1 + 4 * 9..][..active.len()], indices);
            }
        }
    }
    #[test]
    fn cut_area_and_invalid_geometry() {
        assert!((area(-1., 1., -1., 1., 1.) - std::f64::consts::PI).abs() < 1e-14);
        assert!(
            partition(
                &[],
                &[1., 0., 1., 0., 3., 32., 15.],
                &mut [0.],
                &mut [0.; 4]
            )
            .is_err()
        );
    }
}
