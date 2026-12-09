use plasma_kinetic::quantum::{Pair, moments};
use std::f64::consts::PI;

// Integrate the scattering amplitudes directly, independently of the
// phase-difference formulas used by the production moment calculation.
fn amplitude(phases: &[f64], x: f64, k: f64) -> [f64; 2] {
    let mut sum = [0.0; 2];
    let (mut previous, mut current) = (0.0, 1.0);
    for (l, &phase) in phases.iter().enumerate() {
        let scale = (2 * l + 1) as f64 * current * phase.sin() / k;
        sum[0] += scale * phase.cos();
        sum[1] += scale * phase.sin();
        let next = ((2 * l + 1) as f64 * x * current - l as f64 * previous)
            / (l + 1) as f64;
        previous = current;
        current = next;
    }
    sum
}

fn norm(amplitude: [f64; 2]) -> f64 {
    amplitude[0].powi(2) + amplitude[1].powi(2)
}

fn differential(singlet: &[f64], triplet: &[f64], x: f64, k: f64, pair: Pair) -> f64 {
    let mut result = 0.0;
    for (phases, electronic_weight, is_singlet) in
        [(singlet, 0.25, true), (triplet, 0.75, false)]
    {
        let forward = amplitude(phases, x, k);
        if matches!(pair, Pair::Unlike) {
            result += electronic_weight * norm(forward);
            continue;
        }
        let backward = amplitude(phases, -x, k);
        let symmetric = [forward[0] + backward[0], forward[1] + backward[1]];
        let antisymmetric = [forward[0] - backward[0], forward[1] - backward[1]];
        // Nuclear-spin multiplicities from IAEA Vol. 8, Eqs. 44–55.
        let even_weight = match (pair, is_singlet) {
            (Pair::Hydrogen, true) => 0.25,
            (Pair::Hydrogen, false) => 0.75,
            (Pair::Deuterium, true) => 2.0 / 3.0,
            (Pair::Deuterium, false) => 1.0 / 3.0,
            (Pair::Unlike, _) => unreachable!(),
        };
        // The half avoids counting both identical outgoing atoms as collisions.
        result += 0.5 * electronic_weight
            * (even_weight * norm(symmetric) + (1.0 - even_weight) * norm(antisymmetric));
    }
    result
}

#[test]
fn partial_wave_moments_match_independent_angular_integrals() {
    let singlet = [0.31, -0.47, 0.83, -0.22, 0.0, 0.0];
    let triplet = [-0.19, 0.61, -0.38, 0.72, 0.0, 0.0];
    let k = 0.7;
    let bins = 65_536;
    let dx = 2.0 / bins as f64;
    for pair in [Pair::Unlike, Pair::Hydrogen, Pair::Deuterium] {
        let mut integrated = [0.0; 3];
        for i in 0..bins {
            let x = -1.0 + (i as f64 + 0.5) * dx;
            let dcs = differential(&singlet, &triplet, x, k, pair);
            for (sum, weight) in integrated.iter_mut().zip([1.0, 1.0 - x, 1.0 - x * x]) {
                *sum += 2.0 * PI * dx * dcs * weight;
            }
        }
        let calculated = moments(&singlet, &triplet, k, 3, pair).unwrap();
        for (index, (actual, expected)) in calculated.into_iter().zip(integrated).enumerate() {
            assert!((actual / expected - 1.0).abs() < 1e-7,
                "{pair:?} moment {index}: partial waves {actual}, angular integral {expected}");
        }
    }
}
