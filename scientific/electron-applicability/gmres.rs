//! Restarted GMRES with explicit final residual checks.
pub struct Solution {
    pub x: Vec<f64>,
    pub iterations: usize,
    pub relative_residual: f64,
}
fn norm(v: &[f64]) -> f64 {
    v.iter().fold(0., |a, b| a.hypot(*b))
}
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

pub fn solve<F>(
    rhs: &[f64],
    restart: usize,
    maximum: usize,
    tolerance: f64,
    mut operator: F,
) -> Result<Solution, String>
where
    F: FnMut(&[f64]) -> Result<Vec<f64>, String>,
{
    let n = rhs.len();
    if n == 0
        || restart == 0
        || maximum == 0
        || !tolerance.is_finite()
        || tolerance <= 0.
        || tolerance >= 1.
        || rhs.iter().any(|v| !v.is_finite())
    {
        return Err("Invalid GMRES input".into());
    }
    let mut apply = |v: &[f64]| -> Result<Vec<f64>, String> {
        let result = operator(v)?;
        if result.len() != n || result.iter().any(|v| !v.is_finite()) {
            return Err("Invalid GMRES operator result".into());
        }
        Ok(result)
    };
    let scale = norm(rhs);
    if !scale.is_finite() {
        return Err("Nonfinite GMRES norm".into());
    }
    let mut x = vec![0.; n];
    if scale == 0. {
        return Ok(Solution {
            x,
            iterations: 0,
            relative_residual: 0.,
        });
    }
    let mut residual = rhs.to_vec();
    let mut iterations = 0;
    loop {
        let beta = norm(&residual);
        if beta / scale <= tolerance {
            return Ok(Solution {
                x,
                iterations,
                relative_residual: beta / scale,
            });
        }
        if iterations == maximum {
            return Err(format!(
                "GMRES iteration limit; relative residual {}",
                beta / scale
            ));
        }
        let count = restart.min(n).min(maximum - iterations);
        let mut basis = vec![residual.iter().map(|v| v / beta).collect::<Vec<_>>()];
        let mut h = vec![vec![0.; count]; count + 1];
        let mut rotations = vec![(0., 0.); count];
        let mut g = vec![0.; count + 1];
        g[0] = beta;
        let mut used = 0;
        let mut breakdown = false;
        for j in 0..count {
            let mut w = apply(&basis[j])?;
            let original = norm(&w);
            for _ in 0..2 {
                for i in 0..=j {
                    let projection = dot(&basis[i], &w);
                    h[i][j] += projection;
                    for k in 0..n {
                        w[k] -= projection * basis[i][k];
                    }
                }
            }
            let next = norm(&w);
            if !next.is_finite() || !original.is_finite() {
                return Err("Nonfinite Arnoldi norm".into());
            }
            h[j + 1][j] = next;
            breakdown = next <= 16. * f64::EPSILON * original;
            if !breakdown {
                basis.push(w.iter().map(|v| v / next).collect());
            }
            for i in 0..j {
                let (c, s) = rotations[i];
                let a = h[i][j];
                let b = h[i + 1][j];
                h[i][j] = c * a + s * b;
                h[i + 1][j] = -s * a + c * b;
            }
            let diagonal = h[j][j].hypot(h[j + 1][j]);
            if diagonal == 0. || !diagonal.is_finite() {
                return Err("Unresolved GMRES breakdown".into());
            }
            let c = h[j][j] / diagonal;
            let s = h[j + 1][j] / diagonal;
            rotations[j] = (c, s);
            h[j][j] = diagonal;
            h[j + 1][j] = 0.;
            g[j + 1] = -s * g[j];
            g[j] *= c;
            iterations += 1;
            used = j + 1;
            if g[j + 1].abs() / scale <= tolerance || breakdown {
                break;
            }
        }
        let mut coefficients = vec![0.; used];
        for i in (0..used).rev() {
            coefficients[i] = (g[i]
                - (i + 1..used)
                    .map(|j| h[i][j] * coefficients[j])
                    .sum::<f64>())
                / h[i][i];
        }
        for j in 0..used {
            for k in 0..n {
                x[k] += coefficients[j] * basis[j][k];
            }
        }
        if x.iter().any(|v| !v.is_finite()) {
            return Err("Nonfinite GMRES solution".into());
        }
        let actual = apply(&x)?;
        residual = rhs.iter().zip(actual).map(|(b, a)| b - a).collect();
        let relative = norm(&residual) / scale;
        if !relative.is_finite() {
            return Err("Nonfinite GMRES residual".into());
        }
        if breakdown && relative > tolerance {
            return Err(format!("GMRES breakdown; relative residual {relative}"));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn identity_and_zero() {
        let solution = solve(&[1., -2., 3.], 2, 20, 1e-12, |v| Ok(v.to_vec())).unwrap();
        assert!(solution.relative_residual < 1e-12 && solution.iterations == 1);
        assert!(solution
            .x
            .iter()
            .zip([1., -2., 3.])
            .all(|(a, b)| (a - b).abs() < 1e-12));
        let zero = solve(&[0.; 3], 2, 20, 1e-12, |_| {
            panic!("Zero RHS needs no products")
        })
        .unwrap();
        assert_eq!(zero.iterations, 0);
    }
    #[test]
    fn nonsymmetric_system_with_restart() {
        let operator = |v: &[f64]| {
            Ok(vec![
                4. * v[0] + v[1],
                3. * v[1] + 2. * v[2],
                v[0] + 2. * v[2],
            ])
        };
        let result = solve(&[2., 0., 7.], 2, 100, 1e-12, operator).unwrap();
        for (a, b) in result.x.iter().zip([1., -2., 3.]) {
            assert!((a - b).abs() < 1e-10);
        }
        assert!(result.iterations > 2 && result.relative_residual <= 1e-12);
    }
    #[test]
    fn failures_are_not_solutions() {
        assert!(solve(&[1., 1.], 2, 10, 1e-12, |v| Ok(vec![v[0], 0.])).is_err());
        assert!(solve(&[1., 1.], 1, 1, 1e-12, |v| Ok(vec![v[0], 2. * v[1]])).is_err());
        assert!(solve(&[1.], 1, 3, 1e-12, |_| Ok(vec![f64::NAN])).is_err());
        assert!(solve(&[1.], 1, 3, 1e-12, |_| Ok(vec![])).is_err());
        assert!(solve(&[1.], 1, 3, 1e-12, |_| Err("operator failure".into())).is_err());
        assert!(solve(&[1.], 0, 3, 1e-12, |v| Ok(v.to_vec())).is_err());
        assert!(solve(&[1.], 1, 3, f64::NAN, |v| Ok(v.to_vec())).is_err());
    }
}
