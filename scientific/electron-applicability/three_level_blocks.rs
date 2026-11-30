//! Exact local blocks of the normalized population-balance Jacobian.
use super::*;
#[path = "slab_local.rs"]
mod field;

impl Model {
    pub(super) fn local_jacobian_blocks(
        &self,
        y: &[f64],
    ) -> Result<(Vec<f64>, Vec<[[f64; 2]; 2]>), String> {
        let n = self.widths.len();
        if y.len() != 2 * n {
            return Err("Population state does not match mesh".into());
        }
        let p = populations(y)?;
        let mut dp = vec![[[0.; 2]; 3]; n];
        for i in 0..n {
            let a = y[2 * i].exp();
            let b = y[2 * i + 1].exp();
            for (z, v) in [[0., -a, -a], [0., 0., -b]].iter().enumerate() {
                let mean: f64 = (0..3).map(|k| p[i][k] * v[k]).sum();
                for k in 0..3 {
                    dp[i][k][z] = p[i][k] * (v[k] - mean);
                }
            }
        }
        let mut rates = vec![self.collision; n];
        let mut dr = vec![[[[0.; 2]; 3]; 3]; n];
        for (u, l, a, factor) in LINES {
            let ratio = G[u] / G[l];
            let mut depths = vec![0.; n];
            let mut source = vec![0.; n];
            let mut dd = vec![[0.; 2]; n];
            let mut ds = vec![[0.; 2]; n];
            for i in 0..n {
                let opacity = p[i][l] - p[i][u] / ratio;
                if !opacity.is_finite() || opacity <= 0. {
                    return Err("Nonpositive opacity".into());
                }
                let scale = self.tau * factor * self.widths[i];
                depths[i] = scale * opacity;
                source[i] = p[i][u] / (ratio * opacity);
                for z in 0..2 {
                    let change = dp[i][l][z] - dp[i][u][z] / ratio;
                    dd[i][z] = scale * change;
                    ds[i][z] =
                        (dp[i][u][z] * opacity - p[i][u] * change) / (ratio * opacity * opacity);
                }
            }
            let f = field::field(&depths, &source, &dd, &ds, self.angles, self.frequencies)?;
            for i in 0..n {
                rates[i][l][u] += ratio * a * f.mean[i];
                rates[i][u][l] += a * (1. + f.mean[i]);
                for z in 0..2 {
                    dr[i][l][u][z] += ratio * a * f.derivative[i][z];
                    dr[i][u][l][z] += a * f.derivative[i][z];
                }
            }
        }
        let mut residual = Vec::with_capacity(2 * n);
        let mut blocks = vec![[[0.; 2]; 2]; n];
        for i in 0..n {
            for l in 1..3 {
                let incoming: f64 = (0..3).map(|k| p[i][k] * rates[i][k][l]).sum();
                let outgoing = p[i][l] * rates[i][l].iter().sum::<f64>();
                let total = incoming + outgoing;
                residual.push((incoming - outgoing) / total);
                for z in 0..2 {
                    let di: f64 = (0..3)
                        .map(|k| dp[i][k][z] * rates[i][k][l] + p[i][k] * dr[i][k][l][z])
                        .sum();
                    let do_ = dp[i][l][z] * rates[i][l].iter().sum::<f64>()
                        + p[i][l] * (0..3).map(|k| dr[i][l][k][z]).sum::<f64>();
                    blocks[i][l - 1][z] = 2. * (outgoing * di - incoming * do_) / (total * total);
                }
            }
        }
        if residual
            .iter()
            .chain(blocks.iter().flatten().flatten())
            .any(|v| !v.is_finite())
        {
            return Err("Nonfinite local Jacobian block".into());
        }
        Ok((residual, blocks))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn blocks_match_full_jacobian_and_local_perturbations() {
        let mut matrix_error = 0_f64;
        let mut perturbation_error = 0_f64;
        for n in [8, 32] {
            for tau in [0.01, 1., 1000., 100000.] {
                for theta in [1., 5.] {
                    for q in [0.001, 0.1] {
                        let model = Model {
                            tau,
                            widths: slab_mesh::logarithmic_fractions(tau, n).unwrap(),
                            collision: collisions(theta, q),
                            angles: 16,
                            frequencies: 64,
                        };
                        let mut y = thin_initial(theta, q, n).unwrap();
                        for (i, v) in y.iter_mut().enumerate() {
                            *v += 0.02 * (i as f64 + 1.).sin();
                        }
                        let (residual, blocks) = model.local_jacobian_blocks(&y).unwrap();
                        let (expected, matrix) = model.analytic_jacobian(&y).unwrap();
                        for (a, b) in residual.iter().zip(expected) {
                            assert!((a - b).abs() <= 1e-13);
                        }
                        for i in 0..n {
                            for row in 0..2 {
                                for z in 0..2 {
                                    let error =
                                        (blocks[i][row][z] - matrix[2 * i + row][2 * i + z]).abs();
                                    matrix_error = matrix_error.max(error);
                                    assert!(error <= 2e-12);
                                }
                            }
                        }
                        if n == 8 {
                            for i in 0..n {
                                for z in 0..2 {
                                    let central = |h: f64| {
                                        let mut plus = y.clone();
                                        let mut minus = y.clone();
                                        plus[2 * i + z] += h;
                                        minus[2 * i + z] -= h;
                                        let a = model.evaluate(&plus).unwrap().residual;
                                        let b = model.evaluate(&minus).unwrap().residual;
                                        [
                                            (a[2 * i] - b[2 * i]) / (2. * h),
                                            (a[2 * i + 1] - b[2 * i + 1]) / (2. * h),
                                        ]
                                    };
                                    for h in [1e-4, 5e-5] {
                                        let a = central(h);
                                        let b = central(h / 2.);
                                        for row in 0..2 {
                                            let error = (blocks[i][row][z]
                                                - (4. * b[row] - a[row]) / 3.)
                                                .abs();
                                            perturbation_error = perturbation_error.max(error);
                                            assert!(error <= 1e-9);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        println!("maximum local block matrix difference: {matrix_error:.17e}");
        println!("maximum local block perturbation difference: {perturbation_error:.17e}");
    }
    #[test]
    fn invalid_population_states_are_rejected() {
        let model = Model {
            tau: 1.,
            widths: slab_mesh::logarithmic_fractions(1., 8).unwrap(),
            collision: collisions(1., 0.001),
            angles: 16,
            frequencies: 64,
        };
        assert!(model.local_jacobian_blocks(&[0.; 15]).is_err());
        assert!(model.local_jacobian_blocks(&[f64::NAN; 16]).is_err());
        assert!(model.local_jacobian_blocks(&[6.; 16]).is_err());
    }
}
