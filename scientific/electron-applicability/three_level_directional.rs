//! Matrix-free derivative of the complete normalized population balance.
use super::*;
#[cfg(block_preconditioner)]
#[path = "block_inverse.rs"]
mod block_inverse;
#[path = "slab_directional.rs"]
mod field;
#[cfg(any(test, newton_gmres))]
#[path = "gmres.rs"]
mod gmres;

impl Model {
    #[cfg(newton_gmres)]
    pub(super) fn iterative_step(&self, y: &[f64], residual: &[f64]) -> Result<Vec<f64>, String> {
        let rhs: Vec<_> = residual.iter().map(|v| -v).collect();
        #[cfg(block_preconditioner)]
        {
            let inverse = block_inverse::inverse(&self.local_jacobian_blocks(y)?.1)?;
            let result = gmres::solve(&rhs, 32, 256, 1e-10, |z| {
                Ok(self
                    .residual_direction(y, &block_inverse::apply(&inverse, z)?)?
                    .1)
            })?;
            block_inverse::apply(&inverse, &result.x)
        }
        #[cfg(not(block_preconditioner))]
        {
            Ok(gmres::solve(&rhs, 32, 256, 1e-10, |z| {
                Ok(self.residual_direction(y, z)?.1)
            })?
            .x)
        }
    }

    fn residual_direction(&self, y: &[f64], z: &[f64]) -> Result<(Vec<f64>, Vec<f64>), String> {
        let n = self.widths.len();
        if y.len() != 2 * n || z.len() != y.len() || z.iter().any(|v| !v.is_finite()) {
            return Err("Direction does not match finite population state".into());
        }
        let p = populations(y)?;
        let mut dp = vec![[0.; 3]; n];
        for i in 0..n {
            let a = y[2 * i].exp() * z[2 * i];
            let b = y[2 * i + 1].exp() * z[2 * i + 1];
            let v = [0., -a, -a - b];
            let mean: f64 = (0..3).map(|k| p[i][k] * v[k]).sum();
            for k in 0..3 {
                dp[i][k] = p[i][k] * (v[k] - mean);
            }
        }
        let mut rates = vec![self.collision; n];
        let mut dr = vec![[[0.; 3]; 3]; n];
        for (u, l, a, factor) in LINES {
            let ratio = G[u] / G[l];
            let mut depths = vec![0.; n];
            let mut source = vec![0.; n];
            let mut dd = vec![0.; n];
            let mut ds = vec![0.; n];
            for i in 0..n {
                let opacity = p[i][l] - p[i][u] / ratio;
                if !opacity.is_finite() || opacity <= 0. {
                    return Err("Nonpositive opacity".into());
                }
                let change = dp[i][l] - dp[i][u] / ratio;
                let scale = self.tau * factor * self.widths[i];
                depths[i] = scale * opacity;
                source[i] = p[i][u] / (ratio * opacity);
                dd[i] = scale * change;
                ds[i] = (dp[i][u] * opacity - p[i][u] * change) / (ratio * opacity * opacity);
            }
            let f = field::field(&depths, &source, &dd, &ds, self.angles, self.frequencies)?;
            for i in 0..n {
                rates[i][l][u] += ratio * a * f.mean[i];
                rates[i][u][l] += a * (1. + f.mean[i]);
                dr[i][l][u] += ratio * a * f.derivative[i];
                dr[i][u][l] += a * f.derivative[i];
            }
        }
        let mut residual = Vec::with_capacity(2 * n);
        let mut derivative = Vec::with_capacity(2 * n);
        for i in 0..n {
            for l in 1..3 {
                let incoming: f64 = (0..3).map(|k| p[i][k] * rates[i][k][l]).sum();
                let outgoing = p[i][l] * rates[i][l].iter().sum::<f64>();
                let di: f64 = (0..3)
                    .map(|k| dp[i][k] * rates[i][k][l] + p[i][k] * dr[i][k][l])
                    .sum();
                let do_ = dp[i][l] * rates[i][l].iter().sum::<f64>()
                    + p[i][l] * dr[i][l].iter().sum::<f64>();
                let total = incoming + outgoing;
                residual.push((incoming - outgoing) / total);
                derivative.push(2. * (outgoing * di - incoming * do_) / (total * total));
            }
        }
        if residual.iter().chain(&derivative).any(|v| !v.is_finite()) {
            return Err("Nonfinite directional residual".into());
        }
        Ok((residual, derivative))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(block_preconditioner)]
    #[test]
    fn preconditioned_steps_match_independent_matrix_residuals() {
        let mut maximum_residual = 0_f64;
        let mut maximum_step = 0_f64;
        let norm = |v: &[f64]| v.iter().fold(0_f64, |a, b| a.hypot(*b));
        for tau in [0.01, 1., 1000., 100000.] {
            for theta in [1., 5.] {
                for q in [0.001, 0.1] {
                    let model = Model {
                        tau,
                        widths: slab_mesh::logarithmic_fractions(tau, 8).unwrap(),
                        collision: collisions(theta, q),
                        angles: 16,
                        frequencies: 64,
                    };
                    let mut y = thin_initial(theta, q, 8).unwrap();
                    for (i, v) in y.iter_mut().enumerate() {
                        *v += 0.02 * (i as f64 + 1.).sin();
                    }
                    let (r, matrix) = model.analytic_jacobian(&y).unwrap();
                    let step = model.iterative_step(&y, &r).unwrap();
                    let remaining: Vec<_> = matrix
                        .iter()
                        .zip(&r)
                        .map(|(row, b)| row.iter().zip(&step).map(|(a, x)| a * x).sum::<f64>() + b)
                        .collect();
                    let relative = norm(&remaining) / norm(&r);
                    let dense = linear(matrix, r.iter().map(|v| -v).collect()).unwrap();
                    let difference: Vec<_> = dense.iter().zip(&step).map(|(a, b)| a - b).collect();
                    let error = norm(&difference) / norm(&dense);
                    assert!(
                        relative <= 1e-10,
                        "Independent preconditioned residual: {relative}"
                    );
                    assert!(error <= 1e-7, "Preconditioned step difference: {error}");
                    maximum_residual = maximum_residual.max(relative);
                    maximum_step = maximum_step.max(error);
                }
            }
        }
        println!("maximum preconditioned independent residual: {maximum_residual:.17e}");
        println!("maximum preconditioned step difference: {maximum_step:.17e}");
    }
    #[test]
    fn iterative_steps_match_dense_steps() {
        let mut largest_residual = 0_f64;
        let mut largest_step_error = 0_f64;
        let mut largest_iterations = 0;
        for tau in [0.01, 1., 1000., 100000.] {
            for theta in [1., 5.] {
                for q in [0.001, 0.1] {
                    let model = Model {
                        tau,
                        widths: slab_mesh::logarithmic_fractions(tau, 8).unwrap(),
                        collision: collisions(theta, q),
                        angles: 16,
                        frequencies: 64,
                    };
                    let mut y = thin_initial(theta, q, 8).unwrap();
                    for (i, v) in y.iter_mut().enumerate() {
                        *v += 0.02 * (i as f64 + 1.).sin();
                    }
                    let (residual, matrix) = model.analytic_jacobian(&y).unwrap();
                    let rhs: Vec<_> = residual.iter().map(|v| -v).collect();
                    let result = gmres::solve(&rhs, 16, 64, 1e-10, |z| {
                        Ok(model.residual_direction(&y, z)?.1)
                    })
                    .unwrap();
                    let norm = |v: &[f64]| v.iter().fold(0_f64, |a, b| a.hypot(*b));
                    let remaining: Vec<_> = matrix
                        .iter()
                        .zip(&rhs)
                        .map(|(row, b)| {
                            row.iter().zip(&result.x).map(|(a, x)| a * x).sum::<f64>() - b
                        })
                        .collect();
                    let relative = norm(&remaining) / norm(&rhs);
                    let dense = linear(matrix, rhs).unwrap();
                    let difference: Vec<_> =
                        dense.iter().zip(&result.x).map(|(a, b)| a - b).collect();
                    let step_error = norm(&difference) / norm(&dense);
                    largest_residual = largest_residual.max(relative);
                    largest_step_error = largest_step_error.max(step_error);
                    largest_iterations = largest_iterations.max(result.iterations);
                    println!("linear tau={tau} theta={theta} q={q} iterations={} residual={relative:.17e} step_error={step_error:.17e}",result.iterations);
                    assert!(relative <= 1e-10, "Independent residual failed: {relative}");
                    assert!(
                        step_error <= 1e-7,
                        "Dense step comparison failed: {step_error}"
                    );
                }
            }
        }
        println!("maximum independent linear residual: {largest_residual:.17e}");
        println!("maximum relative step error: {largest_step_error:.17e}");
        println!("maximum linear iterations: {largest_iterations}");
    }
    #[test]
    fn complete_direction_matches_matrix_and_independent_perturbation() {
        let mut matrix_error = 0_f64;
        let mut perturbation_error = 0_f64;
        for tau in [0.01, 1., 1000., 100000.] {
            for theta in [1., 5.] {
                for q in [0.001, 0.1] {
                    let model = Model {
                        tau,
                        widths: slab_mesh::logarithmic_fractions(tau, 8).unwrap(),
                        collision: collisions(theta, q),
                        angles: 16,
                        frequencies: 64,
                    };
                    let mut y = thin_initial(theta, q, 8).unwrap();
                    for (i, v) in y.iter_mut().enumerate() {
                        *v += 0.02 * (i as f64 + 1.).sin();
                    }
                    let z: Vec<_> = (0..16).map(|i| (0.7 * (i as f64 + 0.5)).sin()).collect();
                    let (r, d) = model.residual_direction(&y, &z).unwrap();
                    let reference = model.evaluate(&y).unwrap();
                    let (_, matrix) = model.analytic_jacobian(&y).unwrap();
                    for i in 0..16 {
                        assert!((r[i] - reference.residual[i]).abs() <= 1e-13);
                        let expected: f64 = matrix[i].iter().zip(&z).map(|(a, b)| a * b).sum();
                        matrix_error = matrix_error.max((expected - d[i]).abs());
                        assert!((expected - d[i]).abs() <= 2e-12);
                    }
                    let central = |h: f64| {
                        let plus: Vec<_> = y.iter().zip(&z).map(|(a, b)| a + h * b).collect();
                        let minus: Vec<_> = y.iter().zip(&z).map(|(a, b)| a - h * b).collect();
                        let rp = model.evaluate(&plus).unwrap().residual;
                        let rm = model.evaluate(&minus).unwrap().residual;
                        rp.iter()
                            .zip(rm)
                            .map(|(a, b)| (a - b) / (2. * h))
                            .collect::<Vec<_>>()
                    };
                    for h in [1e-4, 5e-5] {
                        let a = central(h);
                        let b = central(h / 2.);
                        for i in 0..16 {
                            let error = ((4. * b[i] - a[i]) / 3. - d[i]).abs();
                            perturbation_error = perturbation_error.max(error);
                            assert!(
                                error <= 1e-9,
                                "tau={tau} theta={theta} q={q} h={h} row={i} error={error}"
                            );
                        }
                    }
                    let (_, zero) = model.residual_direction(&y, &vec![0.; 16]).unwrap();
                    assert!(zero.iter().all(|v| *v == 0.));
                    assert!(model.residual_direction(&y, &z[..15]).is_err());
                    let mut invalid = z;
                    invalid[0] = f64::NAN;
                    assert!(model.residual_direction(&y, &invalid).is_err());
                }
            }
        }
        println!("maximum matrix product error: {matrix_error:.17e}");
        println!("maximum extrapolated perturbation error: {perturbation_error:.17e}");
    }
}
