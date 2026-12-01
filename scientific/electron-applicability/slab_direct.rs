//! Direct formal solution for one prescribed source; no transport matrix.
#[path = "slab_escape.rs"]
mod slab;

pub fn field(
    depths: &[f64],
    source: &[f64],
    angles: usize,
    frequencies: usize,
) -> Result<(Vec<f64>, f64), String> {
    if depths.is_empty()
        || depths.len() != source.len()
        || depths.iter().any(|x| !x.is_finite() || *x <= 0.)
        || source.iter().any(|x| !x.is_finite() || *x < 0.)
    {
        return Err("Require positive cell depths and matching nonnegative sources".into());
    }
    let n = depths.len();
    let mut mean = vec![0.; n];
    let mut escaped = 0.;
    let angular_nodes = slab::legendre(angles, 0., 1.)?;
    let frequency_nodes = slab::legendre(frequencies, 0., 8.)?;
    for (s, ws) in angular_nodes {
        let mu = s * s;
        for &(x, wx) in &frequency_nodes {
            let profile = (-x * x).exp();
            let weight = wx / std::f64::consts::PI.sqrt() * 2. * s * ws;
            for reverse in [false, true] {
                let mut incoming = 0.;
                for k in 0..n {
                    let i = if reverse { n - 1 - k } else { k };
                    let d = depths[i] * profile / mu;
                    let removed = -(-d).exp_m1();
                    let local = if d < 1e-4 {
                        d * (0.5 - d / 6. + d * d / 24. - d * d * d / 120.)
                    } else {
                        1. - removed / d
                    };
                    mean[i] += weight * profile * ((1. - local) * incoming + local * source[i]);
                    incoming = incoming * (-d).exp() + removed * source[i];
                }
                escaped += weight * mu * incoming;
            }
        }
    }
    Ok((mean, escaped))
}

#[cfg(test)]
#[allow(dead_code)]
#[path = "two_level_transfer.rs"]
mod reference;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_matrix_for_thin_thick_and_nonuniform_sources() {
        for n in [8, 16, 32] {
            for scale in [1e-8, 1., 1e5] {
                let depths: Vec<_> = (0..n).map(|i| scale * (i + 1) as f64 / n as f64).collect();
                let source: Vec<_> = (0..n).map(|i| 0.001 + (i as f64).sin().powi(2)).collect();
                let (matrix, left, right) = reference::operator(&depths, 16, 64).unwrap();
                let (actual, flux) = field(&depths, &source, 16, 64).unwrap();
                for i in 0..n {
                    let expected: f64 = matrix[i].iter().zip(&source).map(|(a, b)| a * b).sum();
                    assert!((actual[i] - expected).abs() < 2e-13);
                }
                let expected: f64 = left
                    .iter()
                    .zip(&right)
                    .zip(&source)
                    .map(|((a, b), s)| (a + b) * s)
                    .sum();
                assert!((flux - expected).abs() < 2e-13);
            }
        }
    }

    #[test]
    fn rejects_invalid_physical_inputs() {
        for (d, s) in [
            (vec![], vec![]),
            (vec![0.], vec![1.]),
            (vec![1.], vec![-1.]),
            (vec![1.], vec![]),
            (vec![f64::NAN], vec![1.]),
        ] {
            assert!(field(&d, &s, 16, 64).is_err());
        }
    }
}
