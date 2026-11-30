//! Finite-window contributions from an inconsistent first angular harmonic.
#[allow(dead_code)]
#[path = "electron_tensor.rs"]
mod tensor;
const E: f64 = 1.602176634e-19;
const MASS: f64 = 9.1093837139e-31;
const DENSITY: f64 = 10.0 / (1.380649e-23 * 500.0);

struct State { te: f64, omega: f64, field: f64 }
impl State {
    fn new(te: f64, b: f64, field: f64, perpendicular: bool) -> Result<Self, String> {
        if !te.is_finite() || te <= 0.0 || !b.is_finite() || b < 0.0
            || !field.is_finite() || field < 0.0 {
            return Err("Invalid exposure state.".into());
        }
        Ok(Self { te, omega: if perpendicular { E * b / MASS } else { 0.0 }, field })
    }
    fn frequency(&self, table: &tensor::Table, energy: f64) -> Result<f64, String> {
        Ok(DENSITY * table.at(energy, true)? * (2.0 * E * energy / MASS).sqrt())
    }
    fn amplitude(&self, table: &tensor::Table, energy: f64) -> Result<f64, String> {
        Ok(self.field * (2.0 * E * energy / MASS).sqrt()
            / (self.te * self.frequency(table, energy)?.hypot(self.omega)))
    }
}

fn negative_mass(amplitude: f64) -> f64 {
    if amplitude <= 1.0 { 0.0 } else { (amplitude - 1.0).powi(2) / (4.0 * amplitude) }
}

fn pieces(table: &tensor::Table, state: &State) -> Result<Vec<(f64, f64, bool)>, String> {
    let mut result = Vec::new();
    for segment in table.0.windows(2) {
        let ((a, sa), (b, sb)) = (segment[0], segment[1]);
        let q = (sb / sa).ln() / (b / a).ln() + 0.5;
        let mut cuts = vec![a, b];
        if state.omega > 0.0 && q > 0.5 {
            let peak = a * ((state.omega / (2.0 * q - 1.0).sqrt()
                / state.frequency(table, a)?).ln() / q).exp();
            if a < peak && peak < b { cuts.push(peak); }
        }
        cuts.sort_by(f64::total_cmp);
        let mut roots = Vec::new();
        for pair in cuts.windows(2) {
            let (mut lo, mut hi) = (pair[0], pair[1]);
            let sign = state.amplitude(table, lo)? - 1.0;
            let end = state.amplitude(table, hi)? - 1.0;
            if sign * end < 0.0 {
                for _ in 0..80 {
                    let mid = lo + (hi - lo) / 2.0;
                    if mid == lo || mid == hi { break; }
                    let value = state.amplitude(table, mid)? - 1.0;
                    if (value > 0.0) == (sign > 0.0) { lo = mid; } else { hi = mid; }
                }
                roots.push(lo + (hi - lo) / 2.0);
            }
        }
        cuts.extend(roots);
        cuts.sort_by(f64::total_cmp);
        cuts.dedup();
        for pair in cuts.windows(2) {
            result.push((pair[0], pair[1], state.amplitude(table, (pair[0] * pair[1]).sqrt())? > 1.0));
        }
    }
    Ok(result)
}

fn exposure(table: &tensor::Table, state: &State, intervals: usize) -> Result<[f64; 4], String> {
    if intervals < 2 || intervals % 2 != 0 { return Err("Require positive even interval count.".into()); }
    let mut sum = [0.0; 5];
    for (a, b, affected) in pieces(table, state)? {
        let h = (b - a) / intervals as f64;
        for i in 0..=intervals {
            let energy = if i == intervals { b } else { a + i as f64 * h };
            let nu = state.frequency(table, energy)?;
            let probability = 2.0 * energy.sqrt() * (-energy / state.te).exp()
                / (std::f64::consts::PI.sqrt() * state.te.powf(1.5));
            let weight = energy * probability / nu / (1.0 + (state.omega / nu).powi(2));
            let factor = h / 3.0 * if i == 0 || i == intervals { 1.0 } else if i % 2 == 0 { 2.0 } else { 4.0 };
            let selected = if affected { 1.0 } else { 0.0 };
            let values = [probability, probability * selected, weight, weight * selected,
                probability * negative_mass(state.amplitude(table, energy)?)];
            for j in 0..5 { sum[j] += factor * values[j]; }
        }
    }
    if sum.iter().any(|v| !v.is_finite() || *v < 0.0) || sum[0] <= 0.0 || sum[2] <= 0.0 {
        return Err("Invalid exposure integral.".into());
    }
    Ok([sum[0], sum[1] / sum[0], sum[3] / sum[2], sum[4] / sum[0]])
}

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() != 2 { return Err("Supply verified cross-section and power CSV paths.".into()); }
    let table = tensor::Table::parse(&std::fs::read_to_string(&args[0]).map_err(|e| e.to_string())?)?;
    let text = std::fs::read_to_string(&args[1]).map_err(|e| e.to_string())?;
    let mut lines = text.lines();
    if lines.next() != Some("te,magnetic_t,perpendicular,hold_temperature,radiation,elastic,potential_rate,electron_capacity_rate,demand,field_vm,max_amplitude,max_energy_ev") {
        return Err("Stale power schema.".into());
    }
    let mut seen = Vec::new();
    println!("te,magnetic_t,perpendicular,hold_temperature,intervals,window_probability,affected_probability_fraction,affected_response_fraction,negative_mass_per_window");
    for line in lines {
        let values = line.split(',').map(str::parse::<f64>).collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?;
        if values.len() != 12 || values.iter().any(|v| !v.is_finite())
            || ![1.0, 5.0, 20.0].contains(&values[0]) || ![0.0, 0.05, 0.5].contains(&values[1])
            || ![0.0, 1.0].contains(&values[2]) || ![0.0, 1.0].contains(&values[3]) || values[8] < 0.0 {
            return Err("Require declared positive-demand power cases.".into());
        }
        let key = [values[0], values[1], values[2], values[3]];
        if seen.contains(&key) { return Err("Duplicate power case.".into()); }
        seen.push(key);
        let state = State::new(values[0], values[1], values[9], values[2] == 1.0)?;
        for n in [128, 256, 512] {
            let result = exposure(&table, &state, n)?;
            println!("{},{},{},{},{n},{:.17e},{:.17e},{:.17e},{:.17e}", key[0], key[1], key[2], key[3],
                result[0], result[1], result[2], result[3]);
        }
    }
    if seen.len() != 36 { return Err("Incomplete power cases.".into()); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn constant() -> tensor::Table { tensor::Table(vec![(0.1, 1e-20), (10.0, 1e-20)]) }
    #[test]
    fn constant_amplitude_all_none_and_zero() {
        for amplitude in [0.0, 0.5, 2.0] {
            let state = State::new(3.0, 0.5, amplitude * 3.0 * DENSITY * 1e-20, false).unwrap();
            let result = exposure(&constant(), &state, 512).unwrap();
            let expected = if amplitude > 1.0 { 1.0 } else { 0.0 };
            assert!((result[1] - expected).abs() < 1e-14);
            assert!((result[2] - expected).abs() < 1e-14);
            assert!((result[3] - negative_mass(amplitude)).abs() < 1e-14);
        }
    }
    #[test]
    fn interior_peak_splits_both_unit_crossings() {
        let scale = 1.0 / (DENSITY * (2.0 * E / MASS).sqrt());
        let table = tensor::Table(vec![(0.1, scale * 0.1_f64.sqrt()), (10.0, scale * 10.0_f64.sqrt())]);
        let state = State::new(1.0, MASS / E, 1.2 / (E / MASS).sqrt(), true).unwrap();
        let result = pieces(&table, &state).unwrap();
        assert_eq!(result.len(), 4);
        assert_eq!(result.iter().map(|p| p.2).collect::<Vec<_>>(), vec![false, true, true, false]);
        for energy in [result[0].1, result[2].1] {
            assert!((state.amplitude(&table, energy).unwrap() - 1.0).abs() < 1e-14);
        }
    }
    #[test]
    fn angular_negative_mass_and_domain() {
        assert_eq!(negative_mass(1.0), 0.0);
        assert_eq!(negative_mass(2.0), 0.125);
        assert!(State::new(0.0, 0.0, 1.0, false).is_err());
        assert!(State::new(1.0, -1.0, 1.0, true).is_err());
        assert!(State::new(1.0, 0.0, f64::NAN, false).is_err());
        assert!(exposure(&constant(), &State::new(1.0, 0.0, 1.0, false).unwrap(), 3).is_err());
    }
}
