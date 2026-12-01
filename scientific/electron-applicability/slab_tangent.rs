//! Formal-sweep sensitivities for two local parameters in each cell.
#[allow(dead_code)]
#[path = "slab_escape.rs"]
mod slab;

pub struct TangentField {
    pub mean: Vec<f64>,
    pub derivative: Vec<Vec<f64>>,
    pub escaped: f64,
    pub escaped_derivative: Vec<f64>,
}

pub fn field(
    depths: &[f64],
    source: &[f64],
    depth_derivative: &[[f64; 2]],
    source_derivative: &[[f64; 2]],
    angles: usize,
    frequencies: usize,
) -> Result<TangentField, String> {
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
    let mut result = TangentField {
        mean: vec![0.; n],
        derivative: vec![vec![0.; 2 * n]; n],
        escaped: 0.,
        escaped_derivative: vec![0.; 2 * n],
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
                let mut tangent = vec![0.; 2 * n];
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
                    for (j, value) in tangent.iter_mut().enumerate() {
                        result.derivative[i][j] += weight * profile * retained * (*value);
                        *value *= attenuation;
                    }
                    for j in 0..2 {
                        let dd = depth_derivative[i][j] * scale;
                        let ds = source_derivative[i][j];
                        result.derivative[i][2 * i + j] +=
                            weight * profile * (slope * (source[i] - incoming) * dd + local * ds);
                        tangent[2 * i + j] +=
                            attenuation * (source[i] - incoming) * dd + removed * ds;
                    }
                    incoming = incoming * attenuation + removed * source[i];
                }
                result.escaped += weight * mu * incoming;
                for (out, value) in result.escaped_derivative.iter_mut().zip(tangent) {
                    *out += weight * mu * value;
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
mod tests {
    use super::*;

    #[test]
    fn sensitivities_match_independent_central_perturbations() {
        let n = 8;
        for scale in [1e-8, 1., 1e5] {
            let d: Vec<_> = (0..n).map(|i| scale * (i + 1) as f64 / n as f64).collect();
            let s: Vec<_> = (0..n).map(|i| 0.2 + (i as f64).sin().powi(2)).collect();
            let dd: Vec<_> = d.iter().map(|x| [0.3 * x, -0.2 * x]).collect();
            let ds: Vec<_> = s.iter().map(|x| [-0.4 * x, 0.1 * x]).collect();
            let actual = field(&d, &s, &dd, &ds, 16, 64).unwrap();
            let nominal = direct::field(&d, &s, 16, 64).unwrap();
            for (a, b) in actual.mean.iter().zip(nominal.0) {
                assert!((a - b).abs() < 2e-14);
            }
            assert!((actual.escaped - nominal.1).abs() < 2e-14);
            let h = 1e-4;
            for i in 0..n {
                for j in 0..2 {
                    let mut dp = d.clone();
                    let mut dm = d.clone();
                    let mut sp = s.clone();
                    let mut sm = s.clone();
                    dp[i] += h * dd[i][j];
                    dm[i] -= h * dd[i][j];
                    sp[i] += h * ds[i][j];
                    sm[i] -= h * ds[i][j];
                    let plus = direct::field(&dp, &sp, 16, 64).unwrap();
                    let minus = direct::field(&dm, &sm, 16, 64).unwrap();
                    for cell in 0..n {
                        let expected = (plus.0[cell] - minus.0[cell]) / (2. * h);
                        assert!(
                            (actual.derivative[cell][2 * i + j] - expected).abs() < 2e-9,
                            "scale {scale} cell {cell} parameter {}",
                            2 * i + j
                        );
                    }
                    let expected = (plus.1 - minus.1) / (2. * h);
                    assert!((actual.escaped_derivative[2 * i + j] - expected).abs() < 2e-9);
                }
            }
        }
    }

    #[test]
    fn zero_local_derivatives_give_zero_field_derivatives() {
        let actual = field(
            &[0.01, 1., 1000.],
            &[0., 0.4, 1.],
            &[[0.; 2]; 3],
            &[[0.; 2]; 3],
            16,
            64,
        )
        .unwrap();
        assert!(actual.derivative.iter().flatten().all(|x| *x == 0.));
        assert!(actual.escaped_derivative.iter().all(|x| *x == 0.));
    }

    #[test]
    fn empty_mismatched_and_nonfinite_inputs_are_rejected() {
        assert!(field(&[], &[], &[], &[], 16, 64).is_err());
        assert!(field(&[1.], &[1.], &[], &[[0., 0.]], 16, 64).is_err());
        assert!(field(&[1.], &[1.], &[[f64::NAN, 0.]], &[[0., 0.]], 16, 64).is_err());
        assert!(field(&[0.], &[1.], &[[0., 0.]], &[[0., 0.]], 16, 64).is_err());
    }
}
