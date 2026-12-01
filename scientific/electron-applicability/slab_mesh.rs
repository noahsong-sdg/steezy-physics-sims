//! Fixed logarithmic reference-depth grid for the bounded slab study.
pub(crate) fn logarithmic_fractions(tau: f64, n: usize) -> Result<Vec<f64>, String> {
    if !tau.is_finite() || tau <= 0. || tau > 1e5 || !(2..=2048).contains(&n) || n % 2 != 0 {
        return Err("Logarithmic slab mesh exceeds its declared domain.".into());
    }
    let half = n / 2;
    let scale = (tau / 2.).ln_1p();
    let mut widths: Vec<_> = (0..half)
        .map(|i| {
            let lower = (scale * i as f64 / half as f64).exp_m1() / tau;
            let upper = (scale * (i + 1) as f64 / half as f64).exp_m1() / tau;
            upper - lower
        })
        .collect();
    widths.extend(widths.clone().into_iter().rev());
    if widths.iter().any(|w| !w.is_finite() || *w <= 0.)
        || (widths.iter().sum::<f64>() - 1.).abs() > 1e-12
    {
        return Err("Invalid logarithmic slab widths.".into());
    }
    Ok(widths)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn positive_symmetric_unit_volume_across_study_domain() {
        for tau in [0.01, 1., 1e3, 1e5] {
            for n in [2, 8, 128, 512, 1024, 2048] {
                let widths = logarithmic_fractions(tau, n).unwrap();
                assert_eq!(widths.len(), n);
                assert!(widths.iter().all(|w| *w > 0.));
                assert!(widths.iter().eq(widths.iter().rev()));
                assert!((widths.iter().sum::<f64>() - 1.).abs() < 1e-12);
            }
        }
    }

    #[test]
    fn reference_depth_plus_one_has_constant_ratio() {
        let tau = 1e5;
        let n = 128;
        let widths = logarithmic_fractions(tau, n).unwrap();
        let ratio = (1. + tau / 2.).powf(2. / n as f64);
        let mut depth = 0.;
        for width in &widths[..n / 2] {
            let next = depth + tau * width;
            assert!(((1. + next) / (1. + depth) - ratio).abs() < 1e-12);
            depth = next;
        }
        assert!((depth / tau - 0.5).abs() < 1e-12);
    }

    #[test]
    fn rejects_invalid_domain() {
        for tau in [0., -1., f64::NAN, f64::INFINITY, 100001.] {
            assert!(logarithmic_fractions(tau, 8).is_err());
        }
        for n in [0, 1, 3, 2049, 2050] {
            assert!(logarithmic_fractions(1., n).is_err());
        }
    }
}
