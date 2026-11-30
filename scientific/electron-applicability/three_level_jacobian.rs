//! Analytic population-balance derivatives for the declared three-level model.
use super::*;
#[path = "slab_tangent.rs"]
mod tangent;

fn population_derivatives(y: &[f64], p: &[[f64; 3]]) -> Vec<[[f64; 2]; 3]> {
    p.iter()
        .enumerate()
        .map(|(i, pop)| {
            let a = y[2 * i].exp();
            let b = y[2 * i + 1].exp();
            let v = [[0., -a, -a], [0., 0., -b]];
            let mut dp = [[0.; 2]; 3];
            for z in 0..2 {
                let average: f64 = (0..3).map(|k| pop[k] * v[z][k]).sum();
                for k in 0..3 {
                    dp[k][z] = pop[k] * (v[z][k] - average);
                }
            }
            dp
        })
        .collect()
}

impl Model {
    pub(super) fn analytic_jacobian(&self, y: &[f64]) -> Result<(Vec<f64>, Vec<Vec<f64>>), String> {
        let n = self.widths.len();
        if y.len() != 2 * n {
            return Err("Initial state does not match mesh".into());
        }
        let p = populations(y)?;
        let dp = population_derivatives(y, &p);
        let mut rates = vec![self.collision; n];
        let mut incoming_derivative = vec![vec![0.; 2 * n]; 2 * n];
        let mut outgoing_derivative = vec![vec![0.; 2 * n]; 2 * n];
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
                    let derivative = dp[i][l][z] - dp[i][u][z] / ratio;
                    dd[i][z] = scale * derivative;
                    ds[i][z] = (dp[i][u][z] * opacity - p[i][u] * derivative)
                        / (ratio * opacity * opacity);
                }
            }
            let field = tangent::field(&depths, &source, &dd, &ds, self.angles, self.frequencies)?;
            for i in 0..n {
                rates[i][l][u] += ratio * a * field.mean[i];
                rates[i][u][l] += a * (1. + field.mean[i]);
                for z in 0..2 * n {
                    let up = ratio * a * field.derivative[i][z];
                    let down = a * field.derivative[i][z];
                    if u > 0 {
                        incoming_derivative[2 * i + u - 1][z] += p[i][l] * up;
                        outgoing_derivative[2 * i + u - 1][z] += p[i][u] * down;
                    }
                    if l > 0 {
                        incoming_derivative[2 * i + l - 1][z] += p[i][u] * down;
                        outgoing_derivative[2 * i + l - 1][z] += p[i][l] * up;
                    }
                }
            }
        }
        let mut residual = Vec::with_capacity(2 * n);
        let mut jacobian = incoming_derivative;
        for i in 0..n {
            for level in 1..3 {
                let incoming: f64 = (0..3).map(|k| p[i][k] * rates[i][k][level]).sum();
                let outgoing = p[i][level] * rates[i][level].iter().sum::<f64>();
                let total = incoming + outgoing;
                residual.push((incoming - outgoing) / total);
                for z in 0..2 * n {
                    let row = 2 * i + level - 1;
                    let mut di = jacobian[row][z];
                    let mut do_ = outgoing_derivative[row][z];
                    if z / 2 == i {
                        di += (0..3)
                            .map(|k| dp[i][k][z % 2] * rates[i][k][level])
                            .sum::<f64>();
                        do_ += dp[i][level][z % 2] * rates[i][level].iter().sum::<f64>();
                    }
                    jacobian[2 * i + level - 1][z] =
                        2. * (outgoing * di - incoming * do_) / (total * total);
                }
            }
        }
        if residual
            .iter()
            .chain(jacobian.iter().flatten())
            .any(|x| !x.is_finite())
        {
            return Err("Nonfinite analytic population derivative".into());
        }
        Ok((residual, jacobian))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn full_jacobian_matches_extrapolated_residual_perturbations() {
        let mut maximum = 0_f64;
        let mut failures = Vec::new();
        let mut by_step = [0_f64; 4];
        let mut extrapolated_maximum = 0_f64;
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
                    let p = populations(&y).unwrap();
                    let dp = population_derivatives(&y, &p);
                    for cell in &dp {
                        for z in 0..2 {
                            assert!(cell.iter().map(|v| v[z]).sum::<f64>().abs() < 1e-14);
                        }
                    }
                    let (residual, jacobian) = model.analytic_jacobian(&y).unwrap();
                    let reference = model.evaluate(&y).unwrap().residual;
                    for (a, b) in residual.iter().zip(reference) {
                        assert!((a - b).abs() < 1e-13);
                    }
                    let mut estimates = vec![vec![vec![0.; 16]; 16]; 4];
                    for (index, h) in [1e-4, 5e-5, 2.5e-5, 1.25e-5].into_iter().enumerate() {
                        for z in 0..16 {
                            let mut plus = y.clone();
                            let mut minus = y.clone();
                            plus[z] += h;
                            minus[z] -= h;
                            let rp = model.evaluate(&plus).unwrap().residual;
                            let rm = model.evaluate(&minus).unwrap().residual;
                            let pp = populations(&plus).unwrap();
                            let pm = populations(&minus).unwrap();
                            for k in 0..3 {
                                assert!(
                                    (dp[z / 2][k][z % 2]
                                        - (pp[z / 2][k] - pm[z / 2][k]) / (2. * h))
                                        .abs()
                                        < 1e-7
                                );
                            }
                            for i in 0..16 {
                                estimates[index][i][z] = (rp[i] - rm[i]) / (2. * h);
                                let error = (jacobian[i][z] - estimates[index][i][z]).abs();
                                maximum = maximum.max(error);
                                by_step[index] = by_step[index].max(error);
                                if error > 1e-7 {
                                    failures.push(format!("tau={tau} theta={theta} q={q} h={h} row={i} col={z} error={error:.17e}"));
                                }
                            }
                        }
                    }
                    for index in 0..2 {
                        for i in 0..16 {
                            for z in 0..16 {
                                let reference =
                                    (4. * estimates[index + 1][i][z] - estimates[index][i][z]) / 3.;
                                let error = (jacobian[i][z] - reference).abs();
                                extrapolated_maximum = extrapolated_maximum.max(error);
                                assert!(error<=1e-9,"extrapolated tau={tau} theta={theta} q={q} pair={index} row={i} col={z} error={error}");
                            }
                        }
                    }
                }
            }
        }
        println!("maximum extrapolated difference: {extrapolated_maximum:.17e}");
        println!("maximum absolute Jacobian difference: {maximum:.17e}");
        println!("maximum differences by decreasing step: {by_step:?}");
        for failure in &failures {
            println!("{failure}");
        }
        println!(
            "{} original central comparisons exceed 1e-7",
            failures.len()
        );
    }
}
