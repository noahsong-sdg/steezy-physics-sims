//! One directional derivative of the prescribed-source formal field.
#[allow(dead_code)]
#[path = "slab_escape.rs"]
mod slab;

pub struct DirectionalField {
    pub mean: Vec<f64>,
    pub derivative: Vec<f64>,
    pub escaped: f64,
    pub escaped_derivative: f64,
}

pub fn field(
    depths: &[f64],
    source: &[f64],
    dd: &[f64],
    ds: &[f64],
    angles: usize,
    frequencies: usize,
) -> Result<DirectionalField, String> {
    let n = depths.len();
    if n == 0
        || source.len() != n
        || dd.len() != n
        || ds.len() != n
        || depths.iter().any(|x| !x.is_finite() || *x <= 0.)
        || source.iter().any(|x| !x.is_finite() || *x < 0.)
        || dd.iter().chain(ds).any(|x| !x.is_finite())
    {
        return Err("Invalid directional field input".into());
    }
    let mut result = DirectionalField {
        mean: vec![0.; n],
        derivative: vec![0.; n],
        escaped: 0.,
        escaped_derivative: 0.,
    };
    let angular = slab::legendre(angles, 0., 1.)?;
    let frequency = slab::legendre(frequencies, 0., 8.)?;
    for (s, ws) in angular {
        let mu = s * s;
        for &(x, wx) in &frequency {
            let profile = (-x * x).exp();
            let weight = wx / std::f64::consts::PI.sqrt() * 2. * s * ws;
            for reverse in [false, true] {
                let (mut incoming, mut tangent) = (0., 0.);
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
                    let depth_change = dd[i] * scale;
                    result.mean[i] +=
                        weight * profile * ((1. - local) * incoming + local * source[i]);
                    result.derivative[i] += weight
                        * profile
                        * ((1. - local) * tangent
                            + slope * (source[i] - incoming) * depth_change
                            + local * ds[i]);
                    tangent = attenuation * tangent
                        + attenuation * (source[i] - incoming) * depth_change
                        + removed * ds[i];
                    incoming = attenuation * incoming + removed * source[i];
                }
                result.escaped += weight * mu * incoming;
                result.escaped_derivative += weight * mu * tangent;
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
    fn agrees_with_full_matrix_direction_and_independent_perturbation() {
        for n in [8, 32] {
            for scale in [1e-8, 1., 1e5] {
                let d: Vec<_> = (0..n).map(|i| scale * (i + 1) as f64 / n as f64).collect();
                let s: Vec<_> = (0..n).map(|i| 0.2 + (i as f64).sin().powi(2)).collect();
                let dd: Vec<_> = d.iter().map(|x| [0.3 * x, -0.2 * x]).collect();
                let ds: Vec<_> = s.iter().map(|x| [-0.4 * x, 0.1 * x]).collect();
                let direction: Vec<_> =
                    (0..2 * n).map(|i| (0.7 * (i as f64 + 0.5)).sin()).collect();
                let project = |v: &Vec<[f64; 2]>| {
                    (0..n)
                        .map(|i| v[i][0] * direction[2 * i] + v[i][1] * direction[2 * i + 1])
                        .collect::<Vec<_>>()
                };
                let depth_change = project(&dd);
                let source_change = project(&ds);
                let actual = field(&d, &s, &depth_change, &source_change, 16, 64).unwrap();
                let expected = full::field(&d, &s, &dd, &ds, 16, 64).unwrap();
                let h = 2.5e-5;
                let perturb = |values: &Vec<f64>, changes: &Vec<f64>, sign: f64| {
                    values
                        .iter()
                        .zip(changes)
                        .map(|(v, c)| v + sign * h * c)
                        .collect::<Vec<_>>()
                };
                let plus = direct::field(
                    &perturb(&d, &depth_change, 1.),
                    &perturb(&s, &source_change, 1.),
                    16,
                    64,
                )
                .unwrap();
                let minus = direct::field(
                    &perturb(&d, &depth_change, -1.),
                    &perturb(&s, &source_change, -1.),
                    16,
                    64,
                )
                .unwrap();
                for i in 0..n {
                    let derivative: f64 = expected.derivative[i]
                        .iter()
                        .zip(&direction)
                        .map(|(a, b)| a * b)
                        .sum();
                    assert!((actual.mean[i] - expected.mean[i]).abs() <= 2e-14);
                    assert!((actual.derivative[i] - derivative).abs() <= 2e-12);
                    assert!(
                        (actual.derivative[i] - (plus.0[i] - minus.0[i]) / (2. * h)).abs() <= 2e-9
                    );
                }
                let derivative: f64 = expected
                    .escaped_derivative
                    .iter()
                    .zip(&direction)
                    .map(|(a, b)| a * b)
                    .sum();
                assert!((actual.escaped - expected.escaped).abs() <= 2e-14);
                assert!((actual.escaped_derivative - derivative).abs() <= 2e-12);
                assert!((actual.escaped_derivative - (plus.1 - minus.1) / (2. * h)).abs() <= 2e-9);
            }
        }
    }
    #[test]
    fn zero_and_invalid_directions() {
        let f = field(&[0.1, 10.], &[0., 1.], &[0.; 2], &[0.; 2], 16, 64).unwrap();
        assert_eq!(f.derivative, vec![0., 0.]);
        assert_eq!(f.escaped_derivative, 0.);
        for (d, s, dd, ds) in [
            (vec![], vec![], vec![], vec![]),
            (vec![0.], vec![1.], vec![0.], vec![0.]),
            (vec![1.], vec![-1.], vec![0.], vec![0.]),
            (vec![1.], vec![1.], vec![], vec![0.]),
            (vec![1.], vec![1.], vec![f64::NAN], vec![0.]),
        ] {
            assert!(field(&d, &s, &dd, &ds, 16, 64).is_err());
        }
    }
}
