//! Ordinary hydrogen Born–Oppenheimer potentials, bohr and hartree, zero at H+H.
//!
//! Source: Cline et al., arXiv:1311.6468, section 3, equation (1) and the
//! following paragraphs; Pachucki (2010), Table IV (82 total-energy points).
//! Both local source PDF pages were visually checked against the transcription.
//! Cline does not specify its interpolation algorithm. We explicitly choose
//! monotone cubic Hermite interpolation (PCHIP); `singlet_linear` permits an
//! interpolation sensitivity check. Only 0.3..12 is used by Cline's construction.
//! The CSV retains all source points up to 20 for provenance and comparison.
//! Rounded published extrapolations have small finite jumps at their joins;
//! we preserve them rather than silently manufacture an undocumented splice.
use std::sync::OnceLock;

fn radius(r: f64) {
    assert!(
        r.is_finite() && r > 0.0,
        "radius must be finite and positive (bohr)"
    );
}

fn table() -> &'static [(f64, f64)] {
    static DATA: OnceLock<Vec<(f64, f64)>> = OnceLock::new();
    DATA.get_or_init(|| {
        include_str!("../data/singlet-potential.csv")
            .lines()
            .filter(|s| !s.starts_with('#') && !s.starts_with("r_") && !s.is_empty())
            .map(|s| {
                let (r, e) = s.split_once(',').unwrap();
                (r.parse().unwrap(), e.parse::<f64>().unwrap() + 1.0)
            })
            .collect()
    })
}

/// Cline triplet fit including its published short-range extrapolation.
pub fn triplet(r: f64) -> f64 {
    radius(r);
    if r <= 1.176 {
        return -0.3652 + 0.7653 / r;
    }
    let damping = if r < 10.04 {
        (-(10.04 / r - 1.0).powi(2)).exp()
    } else {
        1.0
    };
    (0.09678 - 1.10173 * r - 0.03945 * r * r).exp()
        - damping * (6.5 / r.powi(6) + 124.0 / r.powi(8) + 3285.0 / r.powi(10))
}

fn extrapolate(r: f64) -> Option<f64> {
    if r <= 0.3 {
        Some(-1.5379 + 0.94714 / r)
    } else if r > 12.0 {
        Some(triplet(r) - (2.3048 - 1.6238 * r).exp())
    } else {
        None
    }
}

fn interval(r: f64) -> usize {
    table().partition_point(|&(x, _)| x < r).saturating_sub(1)
}

fn slope(i: usize) -> f64 {
    let t = table();
    // Evaluation uses interior knots only (0.3 through 12).
    let h0 = t[i].0 - t[i - 1].0;
    let h1 = t[i + 1].0 - t[i].0;
    let d0 = (t[i].1 - t[i - 1].1) / h0;
    let d1 = (t[i + 1].1 - t[i].1) / h1;
    if d0 * d1 <= 0.0 {
        0.0
    } else {
        let w0 = 2.0 * h1 + h0;
        let w1 = h1 + 2.0 * h0;
        (w0 + w1) / (w0 / d0 + w1 / d1)
    }
}

/// Published singlet construction with explicitly chosen shape-preserving interpolation.
pub fn singlet(r: f64) -> f64 {
    radius(r);
    if let Some(v) = extrapolate(r) {
        return v;
    }
    let i = interval(r);
    let t = table();
    let h = t[i + 1].0 - t[i].0;
    let u = (r - t[i].0) / h;
    (2.0 * u.powi(3) - 3.0 * u * u + 1.0) * t[i].1
        + (u.powi(3) - 2.0 * u * u + u) * h * slope(i)
        + (-2.0 * u.powi(3) + 3.0 * u * u) * t[i + 1].1
        + (u.powi(3) - u * u) * h * slope(i + 1)
}

/// Same published extrapolations, linear interpolation for sensitivity studies.
pub fn singlet_linear(r: f64) -> f64 {
    radius(r);
    if let Some(v) = extrapolate(r) {
        return v;
    }
    let i = interval(r);
    let t = table();
    t[i].1 + (t[i + 1].1 - t[i].1) * (r - t[i].0) / (t[i + 1].0 - t[i].0)
}

// Natural spline of the smooth electronic part, with the known nuclear 1/r
// term removed (Pachucki 2010 Eq. 2). Kept separate from the default PCHIP:
// neither Cline nor Pachucki specifies the scattering interpolation algorithm.
fn spline_curvatures(t: &[(f64, f64)]) -> Vec<f64> {
    let n = t.len();
    let mut second = vec![0.0; n];
    let mut rhs = vec![0.0; n];
    for i in 1..n-1 {
        let left = t[i].0-t[i-1].0;
        let right = t[i+1].0-t[i].0;
        let fraction = left/(left+right);
        let denominator = fraction*second[i-1]+2.0;
        second[i] = (fraction-1.0)/denominator;
        let difference = (t[i+1].1-t[i].1)/right-(t[i].1-t[i-1].1)/left;
        rhs[i] = (6.0*difference/(left+right)-fraction*rhs[i-1])/denominator;
    }
    for i in (0..n-1).rev() { second[i] = second[i]*second[i+1]+rhs[i]; }
    second
}

fn spline_value(t: &[(f64,f64)], second: &[f64], r: f64) -> f64 {
    let i = t.partition_point(|&(x,_)| x<r).saturating_sub(1).min(t.len()-2);
    let h = t[i+1].0-t[i].0;
    let a = (t[i+1].0-r)/h;
    let b = (r-t[i].0)/h;
    a*t[i].1+b*t[i+1].1+((a*a*a-a)*second[i]+(b*b*b-b)*second[i+1])*h*h/6.0
}

/// Explicit interpolation sensitivity candidate, preserving published extrapolations.
/// Splines E_BO + 1 - 1/r, then restores nuclear repulsion exactly.
pub fn singlet_spline(r: f64) -> f64 {
    radius(r);
    if let Some(v) = extrapolate(r) { return v; }
    static DATA: OnceLock<(Vec<(f64,f64)>,Vec<f64>)> = OnceLock::new();
    let (t, second) = DATA.get_or_init(|| {
        let t: Vec<_> = table().iter().map(|&(r,v)| (r,v-1.0/r)).collect();
        let second = spline_curvatures(&t);
        (t,second)
    });
    spline_value(t,second,r)+1.0/r
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn spline_matches_independent_piecewise_cubic() {
        // Independent three-knot natural-spline solution: second derivatives
        // [0,-3,0] for ordinates [0,1,0].
        let t = [(0.0,0.0),(1.0,1.0),(2.0,0.0)];
        let second = spline_curvatures(&t);
        assert_eq!(second,vec![0.0,-3.0,0.0]);
        for x in [0.1,0.5,0.9] {
            let exact = 1.5*x-0.5*x*x*x;
            assert!((spline_value(&t,&second,x)-exact).abs()<1e-14);
            assert!((spline_value(&t,&second,2.0-x)-exact).abs()<1e-14);
        }
        for &(r,v) in table().iter().filter(|&&(r,_)| r>0.3 && r<=12.0) {
            assert!((singlet_spline(r)-v).abs()<1e-15);
        }
        assert_eq!(singlet_spline(0.2),singlet(0.2));
        assert_eq!(singlet_spline(13.0),singlet(13.0));
    }
    #[test]
    fn spline_predicts_withheld_source_knots() {
        let mut errors = [0.0_f64;2];
        let mut count = 0;
        for (removed, &(r, expected)) in table().iter().enumerate() {
            if !(0.4..=11.0).contains(&r) { continue; }
            let t: Vec<_> = table().iter().enumerate().filter(|(i,_)| *i!=removed)
                .map(|(_, &(x,v))| (x,v-1.0/x)).collect();
            let predicted = spline_value(&t,&spline_curvatures(&t),r)+1.0/r;
            let (left,right) = (table()[removed-1],table()[removed+1]);
            let linear = left.1+(right.1-left.1)*(r-left.0)/(right.0-left.0);
            errors[0] += (predicted-expected).powi(2);
            errors[1] += (linear-expected).powi(2);
            count += 1;
        }
        let rms = errors.map(|e| (e/count as f64).sqrt());
        eprintln!("withheld source knots: n={count}, spline RMS={} hartree, linear RMS={} hartree",rms[0],rms[1]);
        // This only tests prediction of BO table points, not scattering accuracy.
        assert!(rms[0]<rms[1]/10.0);
    }
    #[test]
    fn source_anchors() {
        assert_eq!(table().len(), 82);
        assert!((singlet(1.4) + 0.1744757142204434).abs() < 2e-16);
        assert!((singlet(12.0) + 0.0000025459695285).abs() < 2e-16);
        assert!((triplet(1.0) - 0.4001).abs() < 1e-14);
    }
    #[test]
    fn interpolation_preserves_each_interval_bounds() {
        for pair in table()
            .windows(2)
            .filter(|p| p[0].0 >= 0.3 && p[1].0 <= 12.0)
        {
            for j in 1..100 {
                let v = singlet(pair[0].0 + (pair[1].0 - pair[0].0) * j as f64 / 100.0);
                assert!(
                    v >= pair[0].1.min(pair[1].1) - 1e-15 && v <= pair[0].1.max(pair[1].1) + 1e-15
                );
            }
        }
    }
    #[test]
    fn published_join_residuals_are_bounded() {
        for (f, r, tol) in [
            (singlet as fn(f64) -> f64, 0.3, 2e-5),
            (singlet, 12.0, 2e-9),
            (triplet, 1.176, 2e-4),
            (triplet, 10.04, 1e-12),
        ] {
            let jump = (f(r - 1e-9) - f(r + 1e-9)).abs();
            assert!(jump < tol, "r={r}: {jump}");
        }
    }
    #[test]
    fn asymptotic_dispersion() {
        for f in [singlet as fn(f64) -> f64, triplet] {
            assert!((f(1000.0) * 1000.0_f64.powi(6) + 6.5).abs() < 0.00013);
        }
    }
    #[test]
    #[should_panic(expected = "radius must be finite and positive")]
    fn rejects_zero() {
        singlet(0.0);
    }
}
