//! Conservative finite-volume assembly and backward-Euler vector operations.
use std::f64::consts::PI;

fn size(value: f64) -> Result<usize, ()> {
    if value.is_finite() && value >= 1. && value <= i32::MAX as f64 && value.fract() == 0. {
        Ok(value as usize)
    } else {
        Err(())
    }
}

fn matrix(input: &[f64], output: &mut [f64]) -> Result<(), ()> {
    if input.len() < 8 || !input.iter().all(|x| x.is_finite()) {
        return Err(());
    }
    let (nr, nz, nc, nf) = (
        size(input[0])?,
        size(input[1])?,
        size(input[2])?,
        size(input[3])?,
    );
    let n = nr
        .checked_mul(nz)
        .and_then(|x| x.checked_add(nc))
        .ok_or(())?;
    let links = nr
        .checked_mul(nz - 1)
        .and_then(|x| (nr - 1).checked_mul(nz).and_then(|y| x.checked_add(y)))
        .and_then(|x| nr.checked_mul(nc).and_then(|y| x.checked_add(y)))
        .ok_or(())?;
    let nnz = links
        .checked_mul(2)
        .and_then(|x| x.checked_add(n))
        .and_then(|x| x.checked_add(nc - 1))
        .ok_or(())?;
    let expected = nr
        .checked_add(nz.checked_mul(3).ok_or(())?)
        .and_then(|x| x.checked_add(10))
        .ok_or(())?;
    if nr > 256
        || nc > 128
        || nf >= nz
        || n > i32::MAX as usize
        || input.len() != expected
        || output.len() != n.checked_add(nnz.checked_mul(3).ok_or(())?).ok_or(())?
        || input[4..7].iter().any(|x| *x < 0.)
        || input[7] <= 0.
    {
        return Err(());
    }
    let (r, rest) = input[8..].split_at(nr + 1);
    let (z, rest) = rest.split_at(nz + 1);
    let (k, cv) = rest.split_at(nz);
    if r[0] != 0.
        || r.windows(2).any(|p| p[1] <= p[0])
        || z.windows(2).any(|p| p[1] <= p[0])
        || k.iter().chain(cv.iter()).any(|x| *x <= 0.)
    {
        return Err(());
    }
    let (capacity, triplets) = output.split_at_mut(n);
    let (rows, rest) = triplets.split_at_mut(nnz);
    let (cols, values) = rest.split_at_mut(nnz);
    values.fill(0.);
    for i in 0..n {
        rows[i] = i as f64;
        cols[i] = i as f64;
    }
    let mut cursor = n;
    let mut link = |i: usize, j: usize, g: f64| {
        values[i] += g;
        values[j] += g;
        rows[cursor] = i as f64;
        cols[cursor] = j as f64;
        values[cursor] = -g;
        cursor += 1;
        rows[cursor] = j as f64;
        cols[cursor] = i as f64;
        values[cursor] = -g;
        cursor += 1;
    };
    let dz: Vec<f64> = z.windows(2).map(|p| p[1] - p[0]).collect();
    for a in 0..nr {
        let area = PI * (r[a + 1] * r[a + 1] - r[a] * r[a]);
        for b in 0..nz {
            capacity[a * nz + b] = area * dz[b] * cv[b];
        }
        for b in 0..nz - 1 {
            let resistance = dz[b] / (2. * k[b])
                + dz[b + 1] / (2. * k[b + 1])
                + if b == nf - 1 { input[4] } else { 0. };
            link(a * nz + b, a * nz + b + 1, area / resistance);
        }
        let wall = if input[5] == 0. {
            0.
        } else {
            area / (nc as f64) / (dz[nz - 1] / (2. * k[nz - 1]) + 1. / input[5])
        };
        for j in 0..nc {
            link(a * nz + nz - 1, nr * nz + j, wall);
        }
    }
    for a in 0..nr - 1 {
        for b in 0..nz {
            let distance = (r[a + 2] + r[a + 1]) / 2. - (r[a + 1] + r[a]) / 2.;
            link(
                a * nz + b,
                (a + 1) * nz + b,
                2. * PI * r[a + 1] * dz[b] * k[b] / distance,
            );
        }
    }
    for j in 0..nc {
        let i = nr * nz + j;
        capacity[i] = input[7];
        values[i] += input[6];
        if j > 0 {
            rows[cursor] = i as f64;
            cols[cursor] = (i - 1) as f64;
            values[cursor] = -input[6];
            cursor += 1;
        }
    }
    if cursor != nnz
        || !output.iter().all(|x| x.is_finite())
        || output[..n].iter().any(|x| *x <= 0.)
    {
        return Err(());
    }
    Ok(())
}

fn vector(input: &[f64], output: &mut [f64]) -> Result<(), ()> {
    // Header: operation, nr, nz, nc, dt, inlet, limit, advection, pump power.
    if input.len() < 9 || !input.iter().all(|x| x.is_finite()) {
        return Err(());
    }
    let (nr, nz, nc) = (size(input[1])?, size(input[2])?, size(input[3])?);
    let ns = nr.checked_mul(nz).ok_or(())?;
    let n = ns.checked_add(nc).ok_or(())?;
    let expected = n
        .checked_mul(3)
        .and_then(|x| x.checked_add(nr))
        .and_then(|x| x.checked_add(nz))
        .and_then(|x| x.checked_add(9))
        .ok_or(())?;
    if input.len() != expected
        || nr > 256
        || nc > 128
        || input[4] <= 0.
        || input[5] <= 0.
        || input[6] <= input[5]
        || input[7] < 0.
        || input[8] < 0.
    {
        return Err(());
    }
    let (capacity, rest) = input[9..].split_at(n);
    let (theta, rest) = rest.split_at(n);
    let (initial, rest) = rest.split_at(n);
    let (weights, power) = rest.split_at(nr);
    if capacity.iter().any(|x| *x <= 0.) || weights.iter().chain(power.iter()).any(|x| *x < 0.) {
        return Err(());
    }
    match input[0] {
        0. if output.len() == n => {
            for i in 0..n {
                output[i] = capacity[i] / input[4] * theta[i]
                    + if i < ns {
                        weights[i / nz] * power[i % nz]
                    } else {
                        0.
                    };
            }
        }
        1. if output.len() == 5 => {
            if theta.iter().any(|x| x + input[5] <= 0.) {
                return Err(());
            }
            output[0] = input[4] * weights.iter().sum::<f64>() * power.iter().sum::<f64>();
            output[1] = input[4] * input[7] * theta[n - 1];
            output[2] = input[4] * input[8];
            output[3] = capacity
                .iter()
                .zip(theta.iter().zip(initial))
                .map(|(c, (t, t0))| c * (t - t0))
                .sum();
            output[4] = if theta[ns..].iter().any(|t| t + input[5] >= input[6]) {
                1.
            } else {
                0.
            };
        }
        _ => return Err(()),
    }
    if !output.iter().all(|x| x.is_finite()) {
        return Err(());
    }
    Ok(())
}

/// Construct thermal conductance triplets and cell capacities.
///
/// # Safety
/// Supply valid, aligned, non-overlapping buffers with the declared lengths.
/// Discard output when the return value is nonzero.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_thermal_matrix(
    input: *const f64,
    input_len: usize,
    output: *mut f64,
    output_len: usize,
) -> i32 {
    unsafe { dispatch(input, input_len, output, output_len, matrix) }
}

/// Form the time-step right-hand side or audit a solved state.
///
/// # Safety
/// Supply valid, aligned, non-overlapping buffers with the declared lengths.
/// Discard output when the return value is nonzero.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_thermal_vector(
    input: *const f64,
    input_len: usize,
    output: *mut f64,
    output_len: usize,
) -> i32 {
    unsafe { dispatch(input, input_len, output, output_len, vector) }
}

unsafe fn dispatch(
    input: *const f64,
    input_len: usize,
    output: *mut f64,
    output_len: usize,
    operation: fn(&[f64], &mut [f64]) -> Result<(), ()>,
) -> i32 {
    if input.is_null()
        || output.is_null()
        || input_len > isize::MAX as usize / 8
        || output_len > isize::MAX as usize / 8
    {
        return 1;
    }
    let (source, destination) = unsafe {
        (
            std::slice::from_raw_parts(input, input_len),
            std::slice::from_raw_parts_mut(output, output_len),
        )
    };
    if operation(source, destination).is_ok() {
        0
    } else {
        1
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn insulated_matrix_conserves_energy() {
        let input = [
            2., 2., 1., 1., 0., 0., 0., 1., 0., 1., 2., 0., 1., 3., 2., 4., 5., 7.,
        ];
        let mut output = vec![0.; 5 + 3 * 17];
        matrix(&input, &mut output).unwrap();
        let mut sums = [0.; 5];
        for j in 0..17 {
            sums[output[5 + j] as usize] += output[5 + 34 + j];
        }
        assert!(sums.iter().all(|v| v.abs() < 1e-12));
        assert!((output[0] - 5. * PI).abs() < 1e-12);
    }
    #[test]
    fn backward_euler_and_energy_terms() {
        let mut input = vec![0., 1., 2., 1., 2., 300., 301., 5., 7.];
        input.extend([2., 3., 4., 1., 2., 3., 0., 0., 0., 0.5, 10., 20.]);
        let mut rhs = [0.; 3];
        vector(&input, &mut rhs).unwrap();
        assert_eq!(rhs, [6., 13., 6.]);
        input[0] = 1.;
        let mut audit = [0.; 5];
        vector(&input, &mut audit).unwrap();
        assert_eq!(audit, [30., 30., 14., 20., 1.]);
        input[9] = -1.;
        assert!(vector(&input, &mut audit).is_err());
    }
    #[test]
    fn rejects_invalid_input() {
        assert!(matrix(&[], &mut []).is_err());
        assert!(vector(&[], &mut []).is_err());
        assert!(size(1.5).is_err());
        assert!(size(f64::NAN).is_err());
    }
}
