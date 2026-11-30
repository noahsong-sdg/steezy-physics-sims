//! Local effective-rate equilibrium reference; no energy or discharge closure.
#[derive(Debug)]
pub(crate) struct Table {
    pub(crate) density_log_cm3: Vec<f64>,
    pub(crate) temperature_log_ev: Vec<f64>,
    pub(crate) coefficient_log10: [Vec<f64>; 3],
}

fn numbers(line: &str) -> Result<Vec<f64>, String> {
    line.split_whitespace().map(|word| {
        let value: f64 = word.replace(['D', 'd'], "E").parse().map_err(|_| "Invalid table number.")?;
        if !value.is_finite() { return Err("Nonfinite table number.".into()); }
        Ok(value)
    }).collect()
}

/// Read only complete, unresolved lithium ADF11 tables with three charge blocks.
pub(crate) fn parse(text: &str) -> Result<Table, String> {
    parse_parent(text, 1)
}

/// PLT power tables use parent index zero; do not relax reaction-table identity.
pub(crate) fn parse_line_power(text: &str) -> Result<Table, String> {
    parse_parent(text, 0)
}

fn parse_parent(text: &str, parent: usize) -> Result<Table, String> {
    let mut lines = text.lines();
    let header = lines.next().ok_or("Missing table header.")?;
    let parts: Vec<_> = header.split('/').collect();
    if parts.len() < 2 || parts[1].trim() != "LITHIUM" { return Err("Expected lithium.".into()); }
    let sizes: Vec<usize> = parts[0].split_whitespace().map(str::parse)
        .collect::<Result<_, _>>().map_err(|_| "Invalid table dimensions.")?;
    if sizes.len() != 5 || sizes[0] != 3 || sizes[3..] != [1, 3] || sizes[1] < 2 || sizes[2] < 2 {
        return Err("Expected three complete lithium charge transitions and nonempty grids.".into());
    }
    let (nd, nt) = (sizes[1], sizes[2]);
    let width = nd.checked_mul(nt).ok_or("Table dimensions overflow.")?;
    let mut grid = Vec::new();
    let mut blocks: [Vec<f64>; 3] = std::array::from_fn(|_| Vec::new());
    let mut charge = 0;
    for line in lines {
        let line = line.trim();
        if line.is_empty() { continue; }
        if line.starts_with('C') { break; }
        if line.starts_with('-') && line.contains('/') {
            if grid.len() != nd + nt || (charge > 0 && blocks[charge-1].len() != width) {
                return Err("Incomplete grid or charge block.".into());
            }
            let field = |name: &str| -> Option<usize> {
                line.split('/').filter_map(|part| part.split_once('='))
                    .find(|(key, _)| key.trim() == name)?.1.trim().parse().ok()
            };
            if charge == 3 || field("Z1") != Some(charge+1) || field("IGRD") != Some(1) || field("IPRT") != Some(parent) {
                return Err("Unexpected charge order or resolved metastable block.".into());
            }
            charge += 1;
        } else if line.chars().all(|c| c == '-') {
            continue;
        } else {
            let values = numbers(line)?;
            if charge == 0 { grid.extend(values); }
            else { blocks[charge-1].extend(values); }
            if grid.len() > nd + nt || (charge > 0 && blocks[charge-1].len() > width) {
                return Err("Unexpected table width.".into());
            }
        }
    }
    if charge != 3 || grid.len() != nd+nt || blocks.iter().any(|b| b.len() != width) {
        return Err("Incomplete lithium table.".into());
    }
    let temperature = grid.split_off(nd);
    for axis in [&grid, &temperature] {
        if axis.windows(2).any(|p| p[1] <= p[0]) { return Err("Grid must increase strictly.".into()); }
        if axis.iter().any(|x| !10f64.powf(*x).is_normal()) { return Err("Grid is outside the representable domain.".into()); }
    }
    Ok(Table { density_log_cm3: grid, temperature_log_ev: temperature, coefficient_log10: blocks })
}

fn equilibrium(ion: [f64; 3], recombination: [f64; 3]) -> Result<[f64; 4], String> {
    if ion.iter().chain(&recombination).any(|x| !x.is_finite()) { return Err("Use finite logarithmic rates.".into()); }
    let mut logs = [0.0; 4];
    for z in 0..3 { logs[z+1] = logs[z] + ion[z] - recombination[z]; }
    if logs.iter().any(|x| !x.is_finite()) { return Err("Charge ratio overflow.".into()); }
    let maximum = logs.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let mut fractions = logs.map(|x| 10f64.powf(x-maximum));
    let total: f64 = fractions.iter().sum();
    for f in &mut fractions { *f /= total; }
    Ok(fractions)
}

fn main() -> Result<(), String> {
    let paths: Vec<_> = std::env::args().skip(1).collect();
    if paths.len() != 2 { return Err("Supply local ACD then SCD files. Verify their source hashes before use.".into()); }
    let read = |path: &str| parse(&std::fs::read_to_string(path).map_err(|e| e.to_string())?);
    let acd = read(&paths[0])?;
    let scd = read(&paths[1])?;
    if acd.density_log_cm3 != scd.density_log_cm3 || acd.temperature_log_ev != scd.temperature_log_ev {
        return Err("ACD and SCD grids differ.".into());
    }
    let mut rows = Vec::new();
    for (it, t) in acd.temperature_log_ev.iter().enumerate() {
        for (id, n) in acd.density_log_cm3.iter().enumerate() {
            let index = it * acd.density_log_cm3.len() + id;
            let ion = std::array::from_fn(|z| scd.coefficient_log10[z][index]);
            let rec = std::array::from_fn(|z| acd.coefficient_log10[z][index]);
            rows.push((10f64.powf(*t), 10f64.powf(*n+6.0), equilibrium(ion, rec)?));
        }
    }
    println!("temperature_ev,electron_density_m3,f_neutral,f_plus1,f_plus2,f_plus3");
    for (t, n, f) in rows { println!("{t:.12e},{n:.12e},{:.12e},{:.12e},{:.12e},{:.12e}", f[0], f[1], f[2], f[3]); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> String {
        let mut text = "3 2 2 1 3 /LITHIUM /synthetic\n--------\n8 9\n0 1\n".to_string();
        for z in 1..=3 { text += &format!("---/ IGRD=1 / IPRT=1 / Z1={z} /\n-8 -9\n-10 -11\n"); }
        text + "C end\n"
    }
    #[test]
    fn parser_preserves_density_fastest_order_and_logarithms() {
        let table = parse(&fixture()).unwrap();
        assert_eq!(table.coefficient_log10[2], [-8.0, -9.0, -10.0, -11.0]);
        assert_eq!(table.density_log_cm3, [8.0, 9.0]);
    }
    #[test]
    fn invalid_grids_blocks_and_states_are_rejected() {
        for (old, new) in [("8 9", "8 8"), ("Z1=2", "Z1=1"), ("IGRD=1", "IGRD=2"),
            ("-10 -11", "-10"), ("-8 -9", "NaN -9"), ("LITHIUM", "HELIUM")] {
            assert!(parse(&fixture().replace(old,new)).is_err(), "{new}");
        }
    }
    #[test]
    fn equal_and_unequal_rates_have_analytic_fractions() {
        assert_eq!(equilibrium([-10.0;3],[-10.0;3]).unwrap(), [0.25;4]);
        let f = equilibrium([-9.0;3],[-10.0;3]).unwrap();
        for (actual, weight) in f.iter().zip([1.0,10.0,100.0,1000.0]) { assert!((actual-weight/1111.0).abs()<1e-15); }
    }
    #[test]
    fn line_power_parent_is_explicit_and_reaction_checks_remain_strict() {
        let text = fixture().replace("IPRT=1", "IPRT=0");
        assert!(parse(&text).is_err());
        assert!(parse_line_power(&text).is_ok());
        assert!(parse_line_power(&fixture()).is_err());
    }
    #[test]
    fn extreme_ratios_remain_normalized_and_invalid_rates_fail() {
        let f = equilibrium([200.0;3],[-200.0;3]).unwrap();
        assert_eq!(f, [0.0,0.0,0.0,1.0]);
        assert!(equilibrium([f64::NAN;3],[0.0;3]).is_err());
    }
}
