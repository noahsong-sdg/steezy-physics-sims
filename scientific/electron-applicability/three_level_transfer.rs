//! Synthetic three-level populations coupled to nonoverlapping slab lines.
#[cfg(any(directional_jacobian, newton_gmres))]
#[path = "three_level_directional.rs"]
mod directional;
#[cfg(analytic_jacobian)]
#[path = "three_level_jacobian.rs"]
mod jacobian;
#[cfg(any(local_blocks, block_preconditioner))]
#[path = "three_level_blocks.rs"]
mod local_blocks;
#[allow(dead_code)]
mod slab_direct;
mod slab_mesh;
#[allow(dead_code)]
#[path = "two_level_transfer.rs"]
mod transfer;
use std::io::{self, Read};
const G: [f64; 3] = [1., 3., 5.];
const E: [f64; 3] = [0., 1., 3.];
const LINES: [(usize, usize, f64, f64); 3] =
    [(1, 0, 1., 1.), (2, 0, 0.2, 1. / 81.), (2, 1, 0.8, 1. / 18.)];

fn linear(mut matrix: Vec<Vec<f64>>, mut rhs: Vec<f64>) -> Result<Vec<f64>, String> {
    let n = rhs.len();
    for k in 0..n {
        let pivot = (k..n)
            .max_by(|&i, &j| matrix[i][k].abs().total_cmp(&matrix[j][k].abs()))
            .unwrap();
        if matrix[pivot][k] == 0. || !matrix[pivot][k].is_finite() {
            return Err("Singular Newton system".into());
        }
        matrix.swap(k, pivot);
        rhs.swap(k, pivot);
        for i in k + 1..n {
            let factor = matrix[i][k] / matrix[k][k];
            for j in k..n {
                matrix[i][j] -= factor * matrix[k][j];
            }
            rhs[i] -= factor * rhs[k];
        }
    }
    let mut result = vec![0.; n];
    for i in (0..n).rev() {
        result[i] =
            (rhs[i] - (i + 1..n).map(|j| matrix[i][j] * result[j]).sum::<f64>()) / matrix[i][i];
    }
    if result.iter().any(|x| !x.is_finite()) {
        return Err("Nonfinite Newton step".into());
    }
    Ok(result)
}

fn collisions(theta: f64, q: f64) -> [[f64; 3]; 3] {
    let mut rates = [[0.; 3]; 3];
    for (u, l, _, _) in LINES {
        rates[u][l] = q;
        rates[l][u] = q * G[u] / G[l] * (-theta * (E[u] - E[l])).exp();
    }
    rates
}

fn thin_initial(theta: f64, q: f64, cells: usize) -> Result<Vec<f64>, String> {
    let mut rates = collisions(theta, q);
    for (u, l, a, _) in LINES {
        rates[u][l] += a;
    }
    // Three directed spanning trees per root; all terms are positive.
    let weights: Vec<_> = (0..3)
        .map(|i| {
            let j = (i + 1) % 3;
            let k = (i + 2) % 3;
            rates[j][i] * rates[k][i] + rates[j][i] * rates[k][j] + rates[j][k] * rates[k][i]
        })
        .collect();
    let total = weights.iter().sum::<f64>();
    let p: Vec<_> = weights.iter().map(|w| w / total).collect();
    let gaps = [
        ((p[0] / G[0]) / (p[1] / G[1])).ln(),
        ((p[1] / G[1]) / (p[2] / G[2])).ln(),
    ];
    if p.iter().any(|x| *x <= 0.) || gaps.iter().any(|x| !x.is_finite() || *x <= 0.) {
        return Err("Thin equilibrium outside noninverted domain".into());
    }
    Ok((0..cells).flat_map(|_| gaps.map(f64::ln)).collect())
}

fn populations(y: &[f64]) -> Result<Vec<[f64; 3]>, String> {
    if ![16, 32, 64, 128, 256, 512, 1024, 2048, 4096].contains(&y.len())
        || y.iter().any(|x| !x.is_finite() || *x < -10. || *x > 5.)
    {
        return Err("Log gaps outside declared domain".into());
    }
    y.chunks_exact(2)
        .map(|v| {
            let a = v[0].exp();
            let b = v[1].exp();
            let weights = [1., G[1] * (-a).exp(), G[2] * (-a - b).exp()];
            let total = weights.iter().sum::<f64>();
            let p = weights.map(|x| x / total);
            if p.iter().any(|x| !x.is_finite() || *x <= 0.) {
                Err("Invalid population".into())
            } else {
                Ok(p)
            }
        })
        .collect()
}

struct State {
    p: Vec<[f64; 3]>,
    residual: Vec<f64>,
    collision: f64,
    radiation: f64,
    escaped: f64,
}
struct Model {
    tau: f64,
    widths: Vec<f64>,
    collision: [[f64; 3]; 3],
    angles: usize,
    frequencies: usize,
}
impl Model {
    fn evaluate(&self, y: &[f64]) -> Result<State, String> {
        let n = self.widths.len();
        if y.len() != 2 * n {
            return Err("Initial state does not match mesh".into());
        }
        let p = populations(y)?;
        let mut rates = vec![self.collision; n];
        let (mut collision, mut radiation, mut escaped) = (0., 0., 0.);
        for (u, l, a, factor) in LINES {
            let ratio = G[u] / G[l];
            let gap = E[u] - E[l];
            let tau = self.tau * factor;
            let mut depths = Vec::new();
            let mut source = Vec::new();
            for (i, pop) in p.iter().enumerate() {
                let opacity = pop[l] - pop[u] / ratio;
                if !opacity.is_finite() || opacity <= 0. {
                    return Err("Nonpositive opacity".into());
                }
                depths.push(tau * self.widths[i] * opacity);
                source.push(pop[u] / (ratio * opacity));
            }
            let (mean, boundary) =
                slab_direct::field(&depths, &source, self.angles, self.frequencies)?;
            escaped += gap * a * ratio / tau * boundary;
            for i in 0..n {
                let j = mean[i];
                rates[i][l][u] += ratio * a * j;
                rates[i][u][l] += a * (1. + j);
                collision += self.widths[i]
                    * gap
                    * (self.collision[l][u] * p[i][l] - self.collision[u][l] * p[i][u]);
                radiation += self.widths[i] * gap * a * (p[i][u] * (1. + j) - ratio * p[i][l] * j);
            }
        }
        let mut residual = Vec::new();
        for i in 0..n {
            for level in 1..3 {
                let incoming = (0..3).map(|j| p[i][j] * rates[i][j][level]).sum::<f64>();
                let outgoing = p[i][level] * rates[i][level].iter().sum::<f64>();
                residual.push((incoming - outgoing) / (incoming + outgoing));
            }
        }
        if residual.iter().any(|x| !x.is_finite()) {
            return Err("Nonfinite balance residual".into());
        }
        Ok(State {
            p,
            residual,
            collision,
            radiation,
            escaped,
        })
    }
    fn solve(&self, mut y: Vec<f64>) -> Result<(Vec<f64>, State, usize), String> {
        for iteration in 0..=60 {
            let state = self.evaluate(&y)?;
            let maximum = state.residual.iter().map(|r| r.abs()).fold(0., f64::max);
            if maximum <= 1e-12 {
                return Ok((y, state, iteration));
            }
            if iteration == 60 {
                return Err(format!("Newton iteration limit; residual {maximum}"));
            }
            #[cfg(newton_gmres)]
            let step = self.iterative_step(&y, &state.residual)?;
            #[cfg(not(newton_gmres))]
            let step = {
                #[cfg(not(analytic_jacobian))]
                let size = y.len();
                #[cfg(not(analytic_jacobian))]
                let jacobian = {
                    let mut jacobian = vec![vec![0.; size]; size];
                    for k in 0..size {
                        let mut plus = y.clone();
                        let mut minus = y.clone();
                        plus[k] += 1e-4;
                        minus[k] -= 1e-4;
                        let rp = self.evaluate(&plus)?.residual;
                        let rm = self.evaluate(&minus)?.residual;
                        for i in 0..size {
                            jacobian[i][k] = (rp[i] - rm[i]) / 2e-4;
                        }
                    }
                    jacobian
                };
                #[cfg(analytic_jacobian)]
                let jacobian = self.analytic_jacobian(&y)?.1;
                linear(jacobian, state.residual.iter().map(|r| -r).collect())?
            };
            let norm = state.residual.iter().map(|r| r * r).sum::<f64>();
            let mut accepted = None;
            for power in 0..=10 {
                let scale = 2_f64.powi(-power);
                let trial: Vec<_> = y.iter().zip(&step).map(|(a, b)| a + scale * b).collect();
                if trial.iter().any(|x| !x.is_finite() || *x < -10. || *x > 5.) {
                    continue;
                }
                let next = self.evaluate(&trial)?;
                if next.residual.iter().map(|r| r * r).sum::<f64>() < norm {
                    accepted = Some(trial);
                    break;
                }
            }
            y = accepted.ok_or_else(|| format!("Newton line search failed; residual {maximum}"))?;
        }
        unreachable!()
    }
}

fn main() -> Result<(), String> {
    let mut text = String::new();
    io::stdin()
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    let values: Vec<_> = text.split_whitespace().collect();
    let legacy = values.len() == 5 || values.len() == 21;
    if values.len() < 5 {
        return Err("Require tau theta q angles frequencies".into());
    }
    let (n, offset) = if legacy {
        (8, 5)
    } else {
        let n = values[5]
            .parse::<usize>()
            .map_err(|_| "Invalid cell count")?;
        if ![8, 16, 32, 64, 128, 256, 512, 1024, 2048].contains(&n)
            || (values.len() != 6 && values.len() != 6 + 2 * n)
        {
            return Err(
                "Require 8/16/32/64/128/256/512/1024/2048 cells and a matching initial vector".into(),
            );
        }
        (n, 6)
    };
    let number = |i: usize| {
        values[i]
            .parse::<f64>()
            .map_err(|_| "Invalid numeric input".to_string())
    };
    let (tau, theta, q) = (number(0)?, number(1)?, number(2)?);
    let angles = values[3]
        .parse::<usize>()
        .map_err(|_| "Invalid angular order")?;
    let frequencies = values[4]
        .parse::<usize>()
        .map_err(|_| "Invalid frequency order")?;
    if !tau.is_finite()
        || !(0.01..=1e5).contains(&tau)
        || ![1., 5.].contains(&theta)
        || ![0.001, 0.1].contains(&q)
        || ![64, 128].contains(&angles)
        || ![128, 256].contains(&frequencies)
    {
        return Err("Input outside declared synthetic domain".into());
    }
    let widths = slab_mesh::logarithmic_fractions(tau, n)?;
    let model = Model {
        tau,
        widths,
        collision: collisions(theta, q),
        angles,
        frequencies,
    };
    let initial = if values.len() > offset {
        (offset..values.len())
            .map(number)
            .collect::<Result<Vec<_>, _>>()?
    } else {
        thin_initial(theta, q, n)?
    };
    let (y, state, iterations) = model.solve(initial)?;
    let residual = state.residual.iter().map(|r| r.abs()).fold(0., f64::max);
    let denominator = state
        .escaped
        .abs()
        .max(state.collision.abs())
        .max(state.radiation.abs());
    let collision_error = (state.escaped - state.collision).abs() / denominator;
    let radiation_error = (state.escaped - state.radiation).abs() / denominator;
    let bound_distance = y
        .iter()
        .map(|x| (x + 10.).min(5. - x))
        .fold(f64::INFINITY, f64::min);
    let normalization = state
        .p
        .iter()
        .map(|p| (p.iter().sum::<f64>() - 1.).abs())
        .fold(0., f64::max);
    println!("iterations,residual,normalization,bound_distance,collision,radiation,escaped,collision_error,radiation_error");
    println!("{iterations},{residual:.17e},{normalization:.17e},{bound_distance:.17e},{:.17e},{:.17e},{:.17e},{collision_error:.17e},{radiation_error:.17e}",state.collision,state.radiation,state.escaped);
    println!("cell,width,p0,p1,p2,y0,y1");
    for i in 0..n {
        println!(
            "{i},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
            model.widths[i],
            state.p[i][0],
            state.p[i][1],
            state.p[i][2],
            y[2 * i],
            y[2 * i + 1]
        );
    }
    if residual > 1e-10
        || normalization > 1e-12
        || bound_distance <= 1e-4
        || !denominator.is_finite()
        || denominator <= 0.
        || !collision_error.is_finite()
        || collision_error > 1e-7
        || !radiation_error.is_finite()
        || radiation_error > 1e-7
    {
        return Err("Solved state fails population/energy qualification".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn declared_population_sizes() {
        for n in [8, 16, 32, 64, 128, 256, 512, 1024, 2048] {
            let y = thin_initial(1., 0.001, n).unwrap();
            assert_eq!(y.len(), 2 * n);
            assert_eq!(populations(&y).unwrap().len(), n);
        }
        assert!(populations(&[1.; 18]).is_err());
    }

    #[test]
    fn thin_balance_and_population_domain() {
        for theta in [1., 5.] {
            for q in [0.001, 0.1] {
                let p = populations(&thin_initial(theta, q, 8).unwrap()).unwrap();
                let mut rates = collisions(theta, q);
                for (u, l, a, _) in LINES {
                    rates[u][l] += a;
                }
                for level in 0..3 {
                    let incoming = (0..3).map(|i| p[0][i] * rates[i][level]).sum::<f64>();
                    let outgoing = p[0][level] * rates[level].iter().sum::<f64>();
                    assert!((incoming - outgoing).abs() / (incoming + outgoing) < 1e-12);
                }
                assert!((p[0].iter().sum::<f64>() - 1.).abs() < 1e-15);
                assert!((0..2).all(|i| p[0][i] / G[i] > p[0][i + 1] / G[i + 1]));
            }
        }
        assert!(populations(&[f64::NAN; 16]).is_err());
        assert!(populations(&[6.; 16]).is_err());
    }
}
