//! Two-level populations coupled to complete-redistribution slab radiation.
#[allow(dead_code)]
#[path = "slab_escape.rs"]
mod slab;
mod slab_mesh;
use std::io::{self, Read};
type Operator = (Vec<Vec<f64>>, Vec<f64>, Vec<f64>);

pub(crate) fn operator(
    depths: &[f64],
    angles: usize,
    frequencies: usize,
) -> Result<Operator, String> {
    let n = depths.len();
    let mut matrix = vec![vec![0.; n]; n];
    let (mut left, mut right) = (vec![0.; n], vec![0.; n]);
    for (s, ws) in slab::legendre(angles, 0., 1.)? {
        let mu = s * s;
        for (x, wx) in slab::legendre(frequencies, 0., 8.)? {
            let profile = (-x * x).exp();
            let mean_weight = wx * profile / std::f64::consts::PI.sqrt() * 2. * s * ws;
            let flux_weight = wx / std::f64::consts::PI.sqrt() * 2. * s * ws * mu;
            for reverse in [false, true] {
                let mut incoming = vec![0.; n];
                for k in 0..n {
                    let i = if reverse { n - 1 - k } else { k };
                    let d = depths[i] * profile / mu;
                    let removed = -(-d).exp_m1();
                    let local = if d < 1e-4 {
                        d * (0.5 - d / 6. + d * d / 24. - d * d * d / 120.)
                    } else {
                        1. - removed / d
                    };
                    let retained = 1. - local;
                    let contributing = if reverse { i + 1..n } else { 0..i };
                    for j in contributing {
                        matrix[i][j] += mean_weight * retained * incoming[j];
                        incoming[j] *= (-d).exp();
                    }
                    matrix[i][i] += mean_weight * local;
                    incoming[i] += removed;
                }
                let boundary = if reverse { &mut left } else { &mut right };
                for j in 0..n {
                    boundary[j] += flux_weight * incoming[j];
                }
            }
        }
    }
    Ok((matrix, left, right))
}

fn solve(mut a: Vec<Vec<f64>>, mut b: Vec<f64>) -> Result<Vec<f64>, String> {
    let n = b.len();
    for k in 0..n {
        let pivot = (k..n)
            .max_by(|&i, &j| a[i][k].abs().total_cmp(&a[j][k].abs()))
            .unwrap();
        if a[pivot][k] == 0. {
            return Err("Singular source equation.".into());
        }
        a.swap(k, pivot);
        b.swap(k, pivot);
        for i in k + 1..n {
            let factor = a[i][k] / a[k][k];
            for j in k..n {
                a[i][j] -= factor * a[k][j];
            }
            b[i] -= factor * b[k];
        }
    }
    let mut y = vec![0.; n];
    for i in (0..n).rev() {
        y[i] = (b[i] - (i + 1..n).map(|j| a[i][j] * y[j]).sum::<f64>()) / a[i][i];
    }
    if y.iter().any(|v| !v.is_finite()) {
        return Err("Nonfinite source solution.".into());
    }
    Ok(y)
}

fn surface_fractions(n: usize) -> Result<Vec<f64>, String> {
    if n % 2 != 0 {
        return Err("Surface-focused cells require an even count.".into());
    }
    let half = n / 2;
    let mut fractions: Vec<_> = (0..half)
        .map(|i| {
            let lower = i as f64 / half as f64;
            let upper = (i + 1) as f64 / half as f64;
            0.5 * (upper.powi(4) - lower.powi(4))
        })
        .collect();
    fractions.extend(fractions.clone().into_iter().rev());
    if fractions.iter().any(|x| !x.is_finite() || *x <= 0.)
        || (fractions.iter().sum::<f64>() - 1.).abs() > 1e-12
    {
        return Err("Invalid surface-focused physical widths.".into());
    }
    Ok(fractions)
}

fn main() -> Result<(), String> {
    let mut text = String::new();
    io::stdin()
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    let f: Vec<_> = text.split_whitespace().collect();
    if f.len() != 6 && f.len() != 7 {
        return Err("Require depth, theta, destruction parameter, cells, angular order, and frequency order.".into());
    }
    let tau = f[0].parse::<f64>().map_err(|_| "Invalid depth.")?;
    let theta = f[1].parse::<f64>().map_err(|_| "Invalid theta.")?;
    let epsilon = f[2]
        .parse::<f64>()
        .map_err(|_| "Invalid destruction parameter.")?;
    let n = f[3].parse::<usize>().map_err(|_| "Invalid cell count.")?;
    let angles = f[4]
        .parse::<usize>()
        .map_err(|_| "Invalid angular order.")?;
    let frequencies = f[5]
        .parse::<usize>()
        .map_err(|_| "Invalid frequency order.")?;
    let mesh = f.get(6).copied().unwrap_or("uniform");
    let focused = match mesh {
        "uniform" => false,
        "surface4" | "surface-log" => true,
        _ => return Err("Require uniform, surface4, or surface-log mesh.".into()),
    };
    let max_cells = match mesh {
        "surface-log" => 2048,
        "surface4" => 1024,
        _ => 256,
    };
    if !tau.is_finite()
        || tau <= 0.
        || tau > 1e5
        || !theta.is_finite()
        || theta <= 0.
        || !epsilon.is_finite()
        || epsilon <= 0.
        || epsilon >= 1.
        || !(2..=max_cells).contains(&n)
        || !(4..=128).contains(&angles)
        || !(8..=256).contains(&frequencies)
    {
        return Err("Input exceeds the declared coupled-model domain.".into());
    }
    let fractions = match mesh {
        "surface-log" => slab_mesh::logarithmic_fractions(tau, n)?,
        "surface4" => surface_fractions(n)?,
        _ => vec![1. / n as f64; n],
    };
    let ground_depths = if focused {
        fractions.iter().map(|w| tau * w).collect::<Vec<_>>()
    } else {
        vec![tau / n as f64; n]
    };
    let b = 1. / theta.exp_m1();
    if !b.is_finite() || b <= 0. {
        return Err("Unrepresentable thermal occupation.".into());
    }
    let mut source = vec![epsilon * b; n];
    for iteration in 0..100 {
        let depths: Vec<_> = source
            .iter()
            .zip(&ground_depths)
            .map(|(s, depth)| depth / (1. + 4. * s))
            .collect();
        let (lambda, left, right) = operator(&depths, angles, frequencies)?;
        let j: Vec<f64> = lambda
            .iter()
            .map(|row| row.iter().zip(&source).map(|(a, s)| a * s).sum())
            .collect();
        let residual = source
            .iter()
            .zip(&j)
            .map(|(s, j)| (s - (1. - epsilon) * j - epsilon * b).abs() / b)
            .fold(0., f64::max);
        if residual <= 1e-13 {
            let upper: Vec<_> = source.iter().map(|s| 3. * s / (1. + 4. * s)).collect();
            let q = epsilon / (1. - epsilon) / (-(-theta).exp_m1());
            let collision = if focused {
                upper
                    .iter()
                    .zip(&ground_depths)
                    .map(|(p, depth)| depth * q * ((-theta).exp() * (1. - p) - p / 3.))
                    .sum::<f64>()
            } else {
                tau / n as f64
                    * upper
                        .iter()
                        .map(|p| q * ((-theta).exp() * (1. - p) - p / 3.))
                        .sum::<f64>()
            };
            let mean_upper = if focused {
                upper
                    .iter()
                    .zip(&fractions)
                    .map(|(p, w)| p * w)
                    .sum::<f64>()
            } else {
                upper.iter().sum::<f64>() / n as f64
            };
            let flux_left = left.iter().zip(&source).map(|(w, s)| w * s).sum::<f64>();
            let flux_right = right.iter().zip(&source).map(|(w, s)| w * s).sum::<f64>();
            let flux = flux_left + flux_right;
            let energy = (flux - collision).abs() / flux.abs().max(collision.abs());
            println!("iterations,residual,mean_upper,flux,collision_flux,energy_error,left_flux,right_flux");
            println!("{iteration},{residual:.17e},{:.17e},{flux:.17e},{collision:.17e},{energy:.17e},{flux_left:.17e},{flux_right:.17e}",mean_upper);
            if focused {
                println!(
                    "cell,source,mean_intensity,upper_fraction,opacity_fraction,physical_fraction"
                );
            } else {
                println!("cell,source,mean_intensity,upper_fraction,opacity_fraction");
            }
            for i in 0..n {
                if focused {
                    println!(
                        "{i},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                        source[i],
                        j[i],
                        upper[i],
                        depths[i] / ground_depths[i],
                        fractions[i]
                    );
                } else {
                    println!(
                        "{i},{:.17e},{:.17e},{:.17e},{:.17e}",
                        source[i],
                        j[i],
                        upper[i],
                        depths[i] * n as f64 / tau
                    );
                }
            }
            return Ok(());
        }
        let mut matrix = lambda;
        for i in 0..n {
            for value in &mut matrix[i] {
                *value *= -(1. - epsilon);
            }
            matrix[i][i] += 1.;
        }
        source = solve(matrix, vec![epsilon * b; n])?;
        if source
            .iter()
            .any(|s| !s.is_finite() || *s <= 0. || *s > b * (1. + 1e-10))
        {
            return Err("Source left the thermal population domain.".into());
        }
    }
    Err("Coupled source and opacity iteration did not converge.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn nonuniform_operator_reciprocity_and_reflection() {
        let depths = [0.01, 0.3, 1., 3.];
        let (matrix, left, right) = operator(&depths, 16, 64).unwrap();
        let reversed: Vec<_> = depths.iter().copied().rev().collect();
        let (mirror, mirror_left, mirror_right) = operator(&reversed, 16, 64).unwrap();
        for i in 0..4 {
            assert!((left[i] - mirror_right[3 - i]).abs() < 1e-12);
            assert!((right[i] - mirror_left[3 - i]).abs() < 1e-12);
            for j in 0..4 {
                assert!(matrix[i][j] > 0.);
                assert!((depths[i] * matrix[i][j] - depths[j] * matrix[j][i]).abs() < 1e-12);
                assert!((matrix[i][j] - mirror[3 - i][3 - j]).abs() < 1e-12);
            }
        }
    }

    #[test]
    fn known_linear_source_system() {
        let y = solve(vec![vec![2., 1.], vec![1., 3.]], vec![1., 2.]).unwrap();
        assert!((y[0] - 0.2).abs() < 1e-14);
        assert!((y[1] - 0.6).abs() < 1e-14);
    }
}
