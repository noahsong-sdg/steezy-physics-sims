//! Local comparison only. Do not redistribute restricted input or result tables.
#[allow(dead_code)]
#[path = "lithium_rates.rs"]
mod rates;

/// Read only the first, ground-to-ground lithium ADF07 transition.
fn ground_rates(text: &str) -> Result<Vec<(f64, f64)>, String> {
    let mut lines = text.lines();
    let title = lines.next().ok_or("Missing collection header.")?;
    if !title.contains("Li  IONISATION RATE COEFFICIENTS") {
        return Err("Expected a lithium ionization collection.".into());
    }
    let header = lines.next().ok_or("Missing transition header.")?;
    let parts: Vec<_> = header.split('/').map(str::trim).collect();
    if parts.len() != 7 || parts[0] != "Li+ 0" || parts[1] != "Li+ 1" {
        return Err("Expected the neutral-to-singly-ionized lithium transition.".into());
    }
    for (field, name) in [(4, "ICODE"), (5, "FCODE"), (6, "ISEL")] {
        let (key, value) = parts[field].split_once('=').ok_or("Missing transition identity.")?;
        if key.trim() != name || value.trim() != "1" {
            return Err("Expected initial state 1, final state 1, and transition 1.".into());
        }
    }
    let count: usize = parts[2].parse().map_err(|_| "Invalid temperature count.")?;
    if count == 0 { return Err("Temperature grid is empty.".into()); }
    let mut values = Vec::new();
    for line in lines {
        if values.len() == 2 * count { break; }
        for word in line.split_whitespace() {
            let value: f64 = word.replace(['D', 'd'], "E").parse().map_err(|_| "Invalid numeric table value.")?;
            if !value.is_finite() || value <= 0.0 { return Err("Use finite positive temperatures and rates.".into()); }
            values.push(value);
        }
        if values.len() > 2 * count { return Err("Unexpected table width.".into()); }
    }
    if values.len() != 2 * count { return Err("Incomplete ground-state table.".into()); }
    if values[..count].windows(2).any(|pair| pair[1] <= pair[0]) {
        return Err("Temperatures must increase strictly.".into());
    }
    Ok((0..count).map(|i| (values[i], values[count+i] * 1e-6)).collect())
}

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() != 1 { return Err("Supply one local lithium ADF07 file.".into()); }
    let data = ground_rates(&std::fs::read_to_string(&args[0]).map_err(|e| e.to_string())?)?;
    let mut rows = Vec::new();
    for temperature in [0.5, 1.0, 2.0, 5.0, 10.0, 20.0, 50.0] {
        let reference = data.iter().find(|(t, _)| *t == temperature)
            .ok_or_else(|| format!("Missing exact temperature node: {temperature} eV."))?.1;
        let calculated = rates::scaled_lithium_rates(temperature, 2000.0, 1024)?[0];
        rows.push((temperature, reference, calculated));
    }
    println!("temperature_ev,adas_ground_m3_s,younger_2s_m3_s,relative_difference");
    for (temperature, reference, calculated) in rows {
        println!("{temperature},{reference:.12e},{calculated:.12e},{:.12e}", calculated/reference-1.0);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> String {
        "1 /Li  IONISATION RATE COEFFICIENTS /\nLi+ 0/Li+ 1/ 2/I.P. = 123/ICODE = 1/FCODE = 1/ISEL= 1\n 1D+00 2D+00\n 3D-08 4D-08\nC end\n".into()
    }
    #[test]
    fn synthetic_table_preserves_nodes_and_converts_cubic_centimeters() {
        let values = ground_rates(&fixture()).unwrap();
        assert_eq!(values.len(), 2);
        assert_eq!(values[0].0, 1.0);
        assert!((values[0].1/3e-14-1.0).abs() < 1e-15);
    }
    #[test]
    fn mismatched_states_and_invalid_tables_are_rejected() {
        for (old, new) in [("FCODE = 1", "FCODE = 2"), ("Li+ 0", "He+ 0"),
            ("2D+00", "1D+00"), ("3D-08", "NaN"), ("3D-08", "0"),
            ("3D-08 4D-08", "3D-08")] {
            assert!(ground_rates(&fixture().replace(old, new)).is_err(), "{new}");
        }
    }
}
