//! Conditional population equilibrium with a maintained Maxwellian electron bath.
use std::{
    collections::BTreeMap,
    io::{self, Read},
};
const KB: f64 = 1.380649e-23;
const HC100: f64 = 6.62607015e-34 * 299792458.0 * 100.0;
const RATE_C: f64 = 8.629e-12; // Conventional rounded coefficient in m³ K^0.5/s.

fn stationary(mut matrix: Vec<Vec<f64>>) -> Result<Vec<f64>, String> {
    let n = matrix.len();
    if n < 2
        || matrix
            .iter()
            .any(|r| r.len() != n || r.iter().any(|x| !x.is_finite()))
    {
        return Err("Invalid population matrix.".into());
    }
    let mut b = vec![0.; n];
    b[n - 1] = 1.;
    matrix[n - 1].fill(1.);
    for col in 0..n {
        let pivot = (col..n)
            .max_by(|&i, &j| matrix[i][col].abs().total_cmp(&matrix[j][col].abs()))
            .unwrap();
        if matrix[pivot][col] == 0. {
            return Err("Singular population matrix.".into());
        }
        matrix.swap(col, pivot);
        b.swap(col, pivot);
        let d = matrix[col][col];
        for j in col..n {
            matrix[col][j] /= d;
        }
        b[col] /= d;
        for i in 0..n {
            if i != col {
                let a = matrix[i][col];
                for j in col..n {
                    matrix[i][j] -= a * matrix[col][j];
                }
                b[i] -= a * b[col];
            }
        }
    }
    if b.iter().any(|x| !x.is_finite()) {
        return Err("Nonfinite population solution.".into());
    }
    Ok(b)
}

fn generator(
    t: f64,
    levels: &[(f64, f64)],
    pairs: &[(usize, usize, f64)],
) -> Result<(Vec<Vec<f64>>, f64), String> {
    if !t.is_finite()
        || t <= 0.
        || levels.len() < 2
        || levels
            .iter()
            .any(|&(g, e)| !g.is_finite() || g <= 0. || !e.is_finite() || e < 0.)
    {
        return Err("Invalid temperature or level.".into());
    }
    let n = levels.len();
    let mut q = vec![vec![0.; n]; n];
    let mut seen = std::collections::BTreeSet::new();
    for &(u, l, upsilon) in pairs {
        if u >= n
            || l >= n
            || u <= l
            || !upsilon.is_finite()
            || upsilon < 0.
            || !seen.insert((u, l))
            || levels[u].1 <= levels[l].1
        {
            return Err("Invalid or duplicated excitation pair.".into());
        }
        let down = RATE_C * upsilon / (levels[u].0 * t.sqrt());
        let up = RATE_C * upsilon / (levels[l].0 * t.sqrt())
            * (-(levels[u].1 - levels[l].1) * HC100 / (KB * t)).exp();
        if !down.is_finite() || !up.is_finite() || (upsilon > 0. && (up == 0. || down == 0.)) {
            return Err("Unrepresentable positive rate.".into());
        }
        q[l][u] += down;
        q[u][u] -= down;
        q[u][l] += up;
        q[l][l] -= up;
    }
    if seen.len() != n * (n - 1) / 2 {
        return Err("Incomplete excitation pair set.".into());
    }
    let scale = (0..n).map(|i| -q[i][i]).fold(0., f64::max);
    if !scale.is_finite() || scale <= 0. {
        return Err("Invalid population rate scale.".into());
    }
    for row in &mut q {
        for x in row {
            *x /= scale;
        }
    }
    Ok((q, scale))
}

fn radiation_generator(
    mut q: Vec<Vec<f64>>,
    collision_scale: f64,
    density: f64,
    levels: &[(f64, f64)],
    radiation: &[(usize, usize, f64)],
    occupation: &BTreeMap<(usize, usize), f64>,
) -> Result<(Vec<Vec<f64>>, f64), String> {
    if !density.is_finite() || density <= 0. {
        return Err("Require positive finite electron density.".into());
    }
    let collision_frequency = collision_scale * density;
    if !collision_frequency.is_finite() || collision_frequency <= 0. {
        return Err("Unrepresentable collision frequency.".into());
    }
    for row in &mut q {
        for value in row {
            *value *= collision_frequency;
        }
    }
    let mut seen = std::collections::BTreeSet::new();
    for &(upper, lower, rate) in radiation {
        if upper >= levels.len()
            || lower >= levels.len()
            || upper <= lower
            || levels[upper].1 <= levels[lower].1
            || !rate.is_finite()
            || rate < 0.
            || !seen.insert((upper, lower))
        {
            return Err("Invalid or duplicated radiation record.".into());
        }
        let j = occupation.get(&(upper, lower)).copied().unwrap_or(0.);
        if !j.is_finite() || j < 0. {
            return Err("Require nonnegative finite photon occupation.".into());
        }
        if j == 0. {
            q[lower][upper] += rate;
            q[upper][upper] -= rate;
        } else {
            let downward = rate * (1. + j);
            let upward = rate * (levels[upper].0 / levels[lower].0) * j;
            q[lower][upper] += downward;
            q[upper][upper] -= downward;
            q[upper][lower] += upward;
            q[lower][lower] -= upward;
        }
    }
    if occupation.keys().any(|pair| !seen.contains(pair)) {
        return Err("Photon occupation requires a matching radiation record.".into());
    }
    let scale = (0..q.len()).map(|i| -q[i][i]).fold(0., f64::max);
    if !scale.is_finite() || scale <= 0. || q.iter().flatten().any(|x| !x.is_finite()) {
        return Err("Unrepresentable total transition frequency.".into());
    }
    for row in &mut q {
        for value in row {
            *value /= scale;
        }
    }
    Ok((q, scale))
}

fn main() -> Result<(), String> {
    let mut text = String::new();
    io::stdin()
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    let mut temperature = None;
    let mut density = None;
    let mut radiation = Vec::new();
    let mut occupation = BTreeMap::new();
    let mut levels = BTreeMap::new();
    let mut pairs = Vec::new();
    for line in text.lines() {
        let f: Vec<_> = line.split_whitespace().collect();
        match f.as_slice() {
            ["N", value] => {
                if density.is_some() {
                    return Err("Duplicate electron density.".into());
                }
                density = Some(
                    value
                        .parse::<f64>()
                        .map_err(|_| "Invalid electron density.")?,
                );
            }
            ["J", upper, lower, value] => {
                let pair = (
                    upper.parse::<usize>().map_err(|_| "Invalid upper index.")?,
                    lower.parse::<usize>().map_err(|_| "Invalid lower index.")?,
                );
                let j = value
                    .parse::<f64>()
                    .map_err(|_| "Invalid photon occupation.")?;
                if occupation.insert(pair, j).is_some() {
                    return Err("Duplicate photon occupation.".into());
                }
            }
            ["A", upper, lower, value] => radiation.push((
                upper.parse::<usize>().map_err(|_| "Invalid upper index.")?,
                lower.parse::<usize>().map_err(|_| "Invalid lower index.")?,
                value
                    .parse::<f64>()
                    .map_err(|_| "Invalid radiation frequency.")?,
            )),
            ["T", value] => {
                if temperature.is_some() {
                    return Err("Duplicate temperature.".into());
                }
                temperature = Some(value.parse::<f64>().map_err(|_| "Invalid temperature.")?);
            }
            ["L", index, weight, energy] => {
                let i = index.parse::<usize>().map_err(|_| "Invalid level index.")?;
                if levels
                    .insert(
                        i,
                        (
                            weight.parse::<f64>().map_err(|_| "Invalid weight.")?,
                            energy.parse::<f64>().map_err(|_| "Invalid energy.")?,
                        ),
                    )
                    .is_some()
                {
                    return Err("Duplicate level.".into());
                }
            }
            ["C", upper, lower, value] => pairs.push((
                upper.parse::<usize>().map_err(|_| "Invalid upper index.")?,
                lower.parse::<usize>().map_err(|_| "Invalid lower index.")?,
                value
                    .parse::<f64>()
                    .map_err(|_| "Invalid collision strength.")?,
            )),
            _ => return Err("Invalid population input record.".into()),
        }
    }
    if levels.keys().copied().collect::<Vec<_>>() != (0..levels.len()).collect::<Vec<_>>() {
        return Err("Require consecutive level indices.".into());
    }
    let levels: Vec<_> = levels.into_values().collect();
    let (q, scale) = generator(temperature.ok_or("Missing temperature.")?, &levels, &pairs)?;
    let (q, scale) = if let Some(density) = density {
        radiation_generator(q, scale, density, &levels, &radiation, &occupation)?
    } else {
        if !radiation.is_empty() || !occupation.is_empty() {
            return Err("Radiation requires electron density.".into());
        }
        (q, scale)
    };
    let p = stationary(q.clone())?;
    let conservation = (0..q.len())
        .map(|j| q.iter().map(|row| row[j]).sum::<f64>().abs())
        .fold(0., f64::max);
    let residual = q
        .iter()
        .map(|row| row.iter().zip(&p).map(|(a, b)| a * b).sum::<f64>().abs())
        .fold(0., f64::max);
    if density.is_some() {
        println!("scale_s_minus1,column_sum_residual,stationary_residual");
    } else {
        println!("scale_m3_s,column_sum_residual,stationary_residual");
    }
    println!("{scale:.17e},{conservation:.17e},{residual:.17e}");
    println!("level,population");
    for (i, value) in p.iter().enumerate() {
        println!("{i},{value:.17e}");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn two_level_analytic() {
        let p = stationary(vec![vec![-2., 1.], vec![2., -1.]]).unwrap();
        assert!((p[0] - 1. / 3.).abs() < 1e-14);
        assert!((p[1] - 2. / 3.).abs() < 1e-14);
    }
    #[test]
    fn three_level_analytic() {
        let p = stationary(vec![
            vec![-5., 1., 1.],
            vec![2., -4., 2.],
            vec![3., 3., -3.],
        ])
        .unwrap();
        for (a, b) in p.iter().zip([1. / 6., 1. / 3., 1. / 2.]) {
            assert!((a - b).abs() < 1e-14);
        }
    }
    #[test]
    fn invalid_state_and_pairs() {
        let l = [(2., 0.), (6., 10000.)];
        assert!(generator(-1., &l, &[(1, 0, 1.)]).is_err());
        assert!(generator(10000., &l, &[(0, 1, 1.)]).is_err());
        assert!(generator(10000., &l, &[(1, 0, 1.), (1, 0, 1.)]).is_err());
        assert!(generator(1e-10, &l, &[(1, 0, 1.)]).is_err());
    }
}
