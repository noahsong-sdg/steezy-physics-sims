//! Finite-force advection with a prescribed Gaussian relaxation bath.
use std::io::{self, Read};

struct Solution {
    step: f64,
    mass: f64,
    mean: f64,
    second: f64,
    source_mass: f64,
    source_mean: f64,
    source_second: f64,
    minimum: f64,
    outflow: f64,
    last_center: f64,
    samples: Vec<[f64; 2]>,
}

fn solve(alpha: f64, cells: usize) -> Result<Solution, String> {
    if !alpha.is_finite() || !(0. ..=10.).contains(&alpha) || !(8..=262144).contains(&cells) {
        return Err("Require finite force in [0,10] and 8 through 262144 cells".into());
    }
    solve_on(alpha, cells, -12., 12. + 40. * alpha)
}

fn solve_on(alpha: f64, cells: usize, left: f64, right: f64) -> Result<Solution, String> {
    let h = (right - left) / cells as f64;
    let mut result = Solution {
        step: h,
        mass: 0.,
        mean: 0.,
        second: 0.,
        source_mass: 0.,
        source_mean: 0.,
        source_second: 0.,
        minimum: f64::INFINITY,
        outflow: 0.,
        last_center: right - h / 2.,
        samples: Vec::new(),
    };
    let stride = (cells / 4096).max(1);
    let transport = alpha / h;
    let mut previous = 0.;
    for i in 0..cells {
        let v = left + (i as f64 + 0.5) * h;
        let source = (-v * v / 2.).exp() / (2. * std::f64::consts::PI).sqrt();
        let f = (source + transport * previous) / (1. + transport);
        if !f.is_finite() || f < 0. {
            return Err("Invalid velocity distribution".into());
        }
        let weight = h * f;
        let source_weight = h * source;
        result.mass += weight;
        result.mean += v * weight;
        result.second += v * v * weight;
        result.source_mass += source_weight;
        result.source_mean += v * source_weight;
        result.source_second += v * v * source_weight;
        result.minimum = result.minimum.min(f);
        if i % stride == 0 || i + 1 == cells {
            result.samples.push([v, f]);
        }
        previous = f;
    }
    result.outflow = alpha * previous;
    Ok(result)
}

fn main() -> Result<(), String> {
    let mut input = String::new();
    io::stdin()
        .read_to_string(&mut input)
        .map_err(|e| e.to_string())?;
    let words: Vec<_> = input.split_whitespace().collect();
    if words.len() != 2 {
        return Err("Require force and cell count".into());
    }
    let alpha = words[0].parse::<f64>().map_err(|_| "Invalid force")?;
    let cells = words[1]
        .parse::<usize>()
        .map_err(|_| "Invalid cell count")?;
    let r = solve(alpha, cells)?;
    println!("alpha,cells,step,mass,mean,second,source_mass,source_mean,source_second,minimum,outflow,last_center");
    println!("{alpha:.17e},{cells},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",r.step,r.mass,r.mean,r.second,r.source_mass,r.source_mean,r.source_second,r.minimum,r.outflow,r.last_center);
    println!("velocity,distribution");
    for [v, f] in r.samples {
        println!("{v:.17e},{f:.17e}");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn check_ledger(alpha: f64, r: &Solution) {
        let edge = r.last_center + r.step;
        let number = r.source_mass - r.mass - r.outflow;
        let momentum = r.mean - r.source_mean - alpha * r.mass + r.outflow * edge;
        let energy = r.second - r.source_second - 2. * alpha * r.mean - alpha * r.step * r.mass
            + r.outflow * edge * edge;
        let scale = r.second.abs().max(r.source_second.abs()).max(1.);
        assert!(number.abs() < 1e-10 * scale, "number {number}");
        assert!(momentum.abs() < 1e-10 * scale, "momentum {momentum}");
        assert!(energy.abs() < 1e-10 * scale, "energy {energy}");
    }
    #[test]
    fn zero_force_is_the_bath() {
        let r = solve(0., 65536).unwrap();
        assert!((r.mass - 1.).abs() < 1e-12);
        assert!(r.mean.abs() < 1e-12);
        assert!((r.second - 1.).abs() < 1e-12);
        for [v, f] in &r.samples {
            let exact = (-v * v / 2.).exp() / (2. * std::f64::consts::PI).sqrt();
            assert_eq!(*f, exact);
        }
        check_ledger(0., &r);
    }
    #[test]
    fn finite_force_is_positive_and_has_the_discrete_energy_ledger() {
        for a in [0.1, 1., 5., 10.] {
            let r = solve(a, 65536).unwrap();
            assert!(r.minimum >= 0.);
            assert!((r.mass - 1.).abs() < 1e-9);
            assert!((r.mean - a).abs() < 1e-8);
            check_ledger(a, &r);
        }
    }
    #[test]
    fn truncated_domain_retains_boundary_momentum_and_energy() {
        let r = solve_on(1., 256, -2., 2.).unwrap();
        assert!(r.outflow > 0.01);
        assert!(r.mass < 0.9);
        check_ledger(1., &r);
    }
    #[test]
    fn invalid_force_and_mesh_are_rejected() {
        for a in [f64::NAN, f64::INFINITY, -0.1, 10.1] {
            assert!(solve(a, 65536).is_err());
        }
        for n in [0, 7, 262145] {
            assert!(solve(1., n).is_err());
        }
    }
}
