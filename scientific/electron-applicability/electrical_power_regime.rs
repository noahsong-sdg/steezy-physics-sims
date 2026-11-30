//! Necessary first-harmonic screen for a conditional electrical power demand.
#[allow(dead_code)]
#[path = "lithium_closed.rs"]
mod chemistry;
#[allow(dead_code)]
#[path = "thermal_exchange.rs"]
mod thermal;

const MASS: f64 = 9.1093837139e-31;
const E: f64 = 1.602176634e-19;
const DENSITY: f64 = 10.0 / (1.380649e-23 * 500.0);

fn required_field(demand: f64, charge: f64, conductivity_per_ne: f64) -> Result<Option<f64>, String> {
    if !demand.is_finite() || !charge.is_finite() || charge <= 0.0
        || !conductivity_per_ne.is_finite() || conductivity_per_ne <= 0.0
    {
        return Err("Require finite demand, positive charge, and positive response.".into());
    }
    if demand < 0.0 { return Ok(None); }
    let field = (demand * E / (charge * conductivity_per_ne)).sqrt();
    if !field.is_finite() { return Err("Required field is not representable.".into()); }
    Ok(Some(field))
}

fn maximum(table: &thermal::cold::tensor::Table, te: f64, b: f64, field: f64, perpendicular: bool)
    -> Result<(f64, f64), String>
{
    if !te.is_finite() || te <= 0.0 || !b.is_finite() || b < 0.0 || !field.is_finite() || field < 0.0 {
        return Err("Invalid perturbation state.".into());
    }
    let omega = if perpendicular { E * b / MASS } else { 0.0 };
    let frequency = |energy: f64| -> Result<f64, String> {
        Ok(DENSITY * table.at(energy, true)? * (2.0 * E * energy / MASS).sqrt())
    };
    let amplitude = |energy: f64| -> Result<f64, String> {
        Ok(field * (2.0 * E * energy / MASS).sqrt() / (te * frequency(energy)?.hypot(omega)))
    };
    let mut best = (0.0, table.0[0].0);
    for &(energy, _) in &table.0 {
        let value = amplitude(energy)?;
        if value > best.0 { best = (value, energy); }
    }
    for pair in table.0.windows(2) {
        let ((a, sa), (b, sb)) = (pair[0], pair[1]);
        let q = (sb.ln() - sa.ln()) / (b.ln() - a.ln()) + 0.5;
        if omega > 0.0 && q > 0.5 {
            let target = omega / (2.0 * q - 1.0).sqrt();
            let log_energy = a.ln() + (target.ln() - frequency(a)?.ln()) / q;
            if a.ln() < log_energy && log_energy < b.ln() {
                let energy = log_energy.exp();
                let value = amplitude(energy)?;
                if value > best.0 { best = (value, energy); }
            }
        }
    }
    if !best.0.is_finite() { return Err("Nonfinite perturbation amplitude.".into()); }
    Ok(best)
}

fn tensor_rows(text: &str) -> Result<Vec<(f64, f64, [f64; 3])>, String> {
    let mut lines = text.lines();
    if lines.next() != Some("temperature_ev,magnetic_t,log_interpolation,intervals,parallel_per_ne,pedersen_per_ne,hall_per_ne") {
        return Err("Stale response-table schema.".into());
    }
    let mut selected = Vec::new();
    for line in lines {
        let row = line.split(',').map(str::parse::<f64>).collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        if row.len() != 7 || row.iter().any(|v| !v.is_finite() || *v < 0.0) {
            return Err("Invalid response-table row.".into());
        }
        if [1.0, 5.0, 20.0].contains(&row[0]) && row[2] == 1.0 && row[3] == 512.0 {
            if ![0.0, 0.05, 0.5].contains(&row[1])
                || selected.iter().any(|&(te, b, _)| te == row[0] && b == row[1])
            {
                return Err("Duplicate or undeclared response state.".into());
            }
            selected.push((row[0], row[1], [row[4], row[5], row[6]]));
        }
    }
    if selected.len() != 9 { return Err("Incomplete response states.".into()); }
    Ok(selected)
}

fn main() -> Result<(), String> {
    let paths: Vec<_> = std::env::args().skip(1).collect();
    if paths.len() != 6 {
        return Err("Supply verified ACD, SCD, PLT, PRB, momentum-transfer, and response CSV files.".into());
    }
    let text = paths.iter().map(std::fs::read_to_string).collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    let tables = [chemistry::balance::parse(&text[0])?, chemistry::balance::parse(&text[1])?,
        chemistry::balance::parse_line_power(&text[2])?, chemistry::balance::parse(&text[3])?];
    if tables.iter().any(|t| t.density_log_cm3 != tables[0].density_log_cm3
        || t.temperature_log_ev != tables[0].temperature_log_ev)
    {
        return Err("Atomic grids differ.".into());
    }
    let elastic = thermal::cold::tensor::Table::parse(&text[4])?;
    println!("te,magnetic_t,perpendicular,hold_temperature,radiation,elastic,potential_rate,electron_capacity_rate,demand,field_vm,max_amplitude,max_energy_ev");
    for (te, b, s) in tensor_rows(&text[5])? {
        let f = [0.99, 0.01, 0.0, 0.0];
        let charge = chemistry::mean_charge(f);
        let c = chemistry::coefficients(&tables, f, chemistry::potential(f) + 1.5 * charge * te)?;
        let radiation = chemistry::radiation(f, c);
        let exchange = chemistry::NUCLEI_CM3 * 1e6 * charge * f[0]
            * thermal::exchange(&elastic, te, 0.0430866663, true, 128)?;
        let flux: [f64; 3] = std::array::from_fn(|z| c[1][z] * f[z] - c[0][z] * f[z+1]);
        let potential: f64 = (0..3).map(|z| chemistry::ION[z] * flux[z]).sum();
        let capacity = 1.5 * te * flux.iter().sum::<f64>();
        for perpendicular in [false, true] {
            for hold_temperature in [false, true] {
                let demand = radiation + exchange + if hold_temperature { potential + capacity } else { 0.0 };
                let response = if perpendicular { s[1] } else { s[0] };
                let field = required_field(demand, charge, response)?;
                let suffix = if let Some(field) = field {
                    let (amplitude, energy) = maximum(&elastic, te, b, field, perpendicular)?;
                    format!("{field:.17e},{amplitude:.17e},{energy:.17e}")
                } else { ",,".into() };
                println!("{te},{b},{},{},{radiation:.17e},{exchange:.17e},{potential:.17e},{capacity:.17e},{demand:.17e},{suffix}",
                    usize::from(perpendicular), usize::from(hold_temperature));
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn signed_power_demand_preserves_the_cooling_boundary() {
        assert!(required_field(-1.0, 0.01, 1.0).unwrap().is_none());
        assert_eq!(required_field(0.0, 0.01, 1.0).unwrap(), Some(0.0));
        let field = required_field(2.0, 0.01, 3.0).unwrap().unwrap();
        assert!((0.01 * 3.0 * field * field / E - 2.0).abs() < 1e-14);
        assert!(required_field(1.0, 0.0, 1.0).is_err());
    }
    #[test]
    fn constant_cross_section_parallel_amplitude_is_energy_independent() {
        let table = thermal::cold::tensor::Table::parse("energy_ev,cross_section_m2\n0.1,1e-20\n10,1e-20").unwrap();
        let expected = 2.0 / (3.0 * DENSITY * 1e-20);
        let (actual, _) = maximum(&table, 3.0, 0.5, 2.0, false).unwrap();
        assert!((actual / expected - 1.0).abs() < 1e-14);
        assert_eq!(maximum(&table, 3.0, 0.5, 0.0, true).unwrap().0, 0.0);
    }
    #[test]
    fn analytic_stationary_point_finds_the_interior_peak() {
        let scale = 1.0 / (DENSITY * (2.0 * E / MASS).sqrt());
        let table = thermal::cold::tensor::Table(vec![(0.1, scale * 0.1_f64.sqrt()), (10.0, scale * 10.0_f64.sqrt())]);
        let (amplitude, energy) = maximum(&table, 1.0, MASS / E, 1.0, true).unwrap();
        assert!((energy - 1.0).abs() < 1e-12);
        assert!((amplitude / (E / MASS).sqrt() - 1.0).abs() < 1e-12);
    }
}
