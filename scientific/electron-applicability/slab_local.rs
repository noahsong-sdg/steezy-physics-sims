//! Local diagonal sensitivities for the prescribed-source formal field.
#[allow(dead_code)]
#[path = "slab_escape.rs"]
mod slab;

pub struct LocalField {
    pub mean: Vec<f64>,
    pub derivative: Vec<[f64; 2]>,
}

pub fn field(
    depths: &[f64],
    source: &[f64],
    depth_derivative: &[[f64; 2]],
    source_derivative: &[[f64; 2]],
    angles: usize,
    frequencies: usize,
) -> Result<LocalField, String> {
    let n = depths.len();
    if n == 0
        || source.len() != n
        || depth_derivative.len() != n
        || source_derivative.len() != n
        || depths.iter().any(|x| !x.is_finite() || *x <= 0.)
        || source.iter().any(|x| !x.is_finite() || *x < 0.)
        || depth_derivative
            .iter()
            .chain(source_derivative)
            .flatten()
            .any(|x| !x.is_finite())
    {
        return Err("Invalid local sensitivity input".into());
    }
    let mut result = LocalField {
        mean: vec![0.; n],
        derivative: vec![[0.; 2]; n],
    };
    let angular = slab::legendre(angles, 0., 1.)?;
    let frequency = slab::legendre(frequencies, 0., 8.)?;
    for (s, ws) in angular {
        let mu = s * s;
        for &(x, wx) in &frequency {
            let profile = (-x * x).exp();
            let weight = wx / std::f64::consts::PI.sqrt() * 2. * s * ws;
            for reverse in [false, true] {
                let mut incoming = 0.;
                for k in 0..n {
                    let i = if reverse { n - 1 - k } else { k };
                    let scale = profile / mu;
                    let d = depths[i] * scale;
                    let attenuation = (-d).exp();
                    let removed = -(-d).exp_m1();
                    let (local, slope) = if d < 1e-4 {
                        (
                            d * (0.5 - d / 6. + d * d / 24. - d * d * d / 120.),
                            0.5 - d / 3. + d * d / 8. - d * d * d / 30.,
                        )
                    } else {
                        (1. - removed / d, (removed - d * attenuation) / (d * d))
                    };
                    let retained = 1. - local;
                    result.mean[i] += weight * profile * (retained * incoming + local * source[i]);
                    for j in 0..2 {
                        let dd = depth_derivative[i][j] * scale;
                        let ds = source_derivative[i][j];
                        result.derivative[i][j] +=
                            weight * profile * (slope * (source[i] - incoming) * dd + local * ds);
                    }
                    incoming = incoming * attenuation + removed * source[i];
                }
            }
        }
    }
    Ok(result)
}

#[cfg(test)]
#[allow(dead_code)]
#[path = "slab_direct.rs"]
mod direct;
#[cfg(test)]
#[allow(dead_code)]
#[path = "slab_tangent.rs"]
mod full;

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn diagonal_matches_full_matrix_and_local_perturbations() {
        let mut matrix_error = 0_f64;
        let mut perturbation_error = 0_f64;
        for n in [8, 32, 128] {
            for scale in [1e-8, 1., 1e5] {
                let d: Vec<_> = (0..n).map(|i| scale * (i + 1) as f64 / n as f64).collect();
                let s: Vec<_> = (0..n).map(|i| 0.2 + (i as f64).sin().powi(2)).collect();
                let dd: Vec<_> = d.iter().map(|v| [0.3 * v, -0.2 * v]).collect();
                let ds: Vec<_> = s.iter().map(|v| [-0.4 * v, 0.1 * v]).collect();
                let actual = field(&d, &s, &dd, &ds, 16, 64).unwrap();
                let expected = full::field(&d, &s, &dd, &ds, 16, 64).unwrap();
                for i in 0..n {
                    assert!((actual.mean[i] - expected.mean[i]).abs() <= 2e-14);
                    for j in 0..2 {
                        let error =
                            (actual.derivative[i][j] - expected.derivative[i][2 * i + j]).abs();
                        matrix_error = matrix_error.max(error);
                        assert!(error <= 2e-12);
                        if n == 8 {
                            let h = 1e-4;
                            let mut plus_d = d.clone();
                            let mut minus_d = d.clone();
                            let mut plus_s = s.clone();
                            let mut minus_s = s.clone();
                            plus_d[i] += h * dd[i][j];
                            minus_d[i] -= h * dd[i][j];
                            plus_s[i] += h * ds[i][j];
                            minus_s[i] -= h * ds[i][j];
                            let plus = direct::field(&plus_d, &plus_s, 16, 64).unwrap().0;
                            let minus = direct::field(&minus_d, &minus_s, 16, 64).unwrap().0;
                            let error =
                                (actual.derivative[i][j] - (plus[i] - minus[i]) / (2. * h)).abs();
                            perturbation_error = perturbation_error.max(error);
                            assert!(error < 2e-9);
                        }
                    }
                }
            }
        }
        println!("maximum local matrix difference: {matrix_error:.17e}");
        println!("maximum local perturbation difference: {perturbation_error:.17e}");
    }
    #[test]
    fn zero_and_invalid_inputs() {
        let f = field(
            &[0.01, 1., 1000.],
            &[0., 0.4, 1.],
            &[[0.; 2]; 3],
            &[[0.; 2]; 3],
            16,
            64,
        )
        .unwrap();
        assert!(f.derivative.iter().flatten().all(|v| *v == 0.));
        assert!(field(&[], &[], &[], &[], 16, 64).is_err());
        assert!(field(&[1.], &[1.], &[], &[[0.; 2]], 16, 64).is_err());
        assert!(field(&[0.], &[1.], &[[0.; 2]], &[[0.; 2]], 16, 64).is_err());
        assert!(field(&[1.], &[-1.], &[[0.; 2]], &[[0.; 2]], 16, 64).is_err());
        assert!(field(&[1.], &[1.], &[[f64::NAN, 0.]], &[[0.; 2]], 16, 64).is_err());
    }
}
