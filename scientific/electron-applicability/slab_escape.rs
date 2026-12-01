//! Fixed-source first-flight escape through a uniform plane-parallel slab.
use std::io::{self, Read};

pub(crate) fn legendre(n: usize, low: f64, high: f64) -> Result<Vec<(f64, f64)>, String> {
    let mut points = Vec::with_capacity(n);
    for i in 0..n.div_ceil(2) {
        let mut z = (std::f64::consts::PI * (i as f64 + 0.75) / (n as f64 + 0.5)).cos();
        let mut converged = false;
        for _ in 0..100 {
            let (p, previous) = polynomial(n, z);
            let derivative = n as f64 * (z * p - previous) / (z * z - 1.);
            let delta = p / derivative;
            z -= delta;
            if delta.abs() <= 4e-15 {
                converged = true;
                break;
            }
        }
        if !converged {
            return Err("Angular or frequency quadrature failed to converge.".into());
        }
        let (p, previous) = polynomial(n, z);
        let derivative = n as f64 * (z * p - previous) / (z * z - 1.);
        let weight = (high - low) / ((1. - z * z) * derivative * derivative);
        points.push(((low + high) / 2. - (high - low) * z / 2., weight));
        if points.len() < n && i != n - 1 - i {
            points.push(((low + high) / 2. + (high - low) * z / 2., weight));
        }
    }
    if points.len() != n {
        return Err("Incorrect quadrature size.".into());
    }
    Ok(points)
}

fn polynomial(n: usize, x: f64) -> (f64, f64) {
    let (mut previous, mut current) = (1., x);
    for k in 2..=n {
        let next = ((2 * k - 1) as f64 * x * current - (k - 1) as f64 * previous) / k as f64;
        previous = current;
        current = next;
    }
    (current, previous)
}

fn angular(tau: f64, points: &[(f64, f64)]) -> f64 {
    if tau == 0. {
        return 1.;
    }
    // Integrate mu=s². This resolves the grazing-ray feature near mu=0.
    points
        .iter()
        .map(|&(s, w)| {
            let mu = s * s;
            2. * s * w * (-(-tau / mu).exp_m1()) * mu / tau
        })
        .sum()
}

fn escape(tau: f64, angles: usize, frequencies: usize, gaussian: bool) -> Result<f64, String> {
    let mu = legendre(angles, 0., 1.)?;
    if !gaussian {
        return Ok(angular(tau, &mu));
    }
    if tau == 0. {
        return Ok(1.);
    }
    Ok(legendre(frequencies, -12., 12.)?
        .iter()
        .map(|&(x, w)| {
            let profile = (-x * x).exp();
            w * profile / std::f64::consts::PI.sqrt() * angular(tau * profile, &mu)
        })
        .sum())
}

fn main() -> Result<(), String> {
    let mut input = String::new();
    io::stdin()
        .read_to_string(&mut input)
        .map_err(|e| e.to_string())?;
    let fields: Vec<_> = input.split_whitespace().collect();
    if fields.len() != 4 {
        return Err("Require optical depth, angular order, frequency order, and profile.".into());
    }
    let tau = fields[0]
        .parse::<f64>()
        .map_err(|_| "Invalid optical depth.")?;
    let angles = fields[1]
        .parse::<usize>()
        .map_err(|_| "Invalid angular order.")?;
    let frequencies = fields[2]
        .parse::<usize>()
        .map_err(|_| "Invalid frequency order.")?;
    if !tau.is_finite()
        || !(0. ..=1e6).contains(&tau)
        || !(4..=512).contains(&angles)
        || !(4..=512).contains(&frequencies)
    {
        return Err("Input exceeds the declared optical-depth or quadrature domain.".into());
    }
    let gaussian = match fields[3] {
        "gaussian" => true,
        "grey" => false,
        _ => return Err("Require grey or gaussian profile.".into()),
    };
    let beta = escape(tau, angles, frequencies, gaussian)?;
    if !beta.is_finite() || !(-1e-12..=1. + 1e-12).contains(&beta) {
        return Err("Invalid escape probability.".into());
    }
    println!("escape,absorbed");
    println!("{beta:.17e},{:.17e}", 1. - beta);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn quadrature_moments() {
        for n in [4, 5, 64, 128, 256, 384] {
            let points = legendre(n, 0., 1.).unwrap();
            for power in 0..=6 {
                let value: f64 = points.iter().map(|&(x, w)| w * x.powi(power)).sum();
                assert!((value - 1. / (power + 1) as f64).abs() < 1e-12);
            }
        }
    }
    #[test]
    fn grey_limits() {
        assert_eq!(escape(0., 256, 384, false).unwrap(), 1.);
        assert!((escape(1e6, 256, 384, false).unwrap() * 2e6 - 1.).abs() < 1e-12);
    }
}
