//! Fixed-population formal transfer probe for independent multilevel comparison.
#[allow(dead_code)]
#[path = "two_level_transfer.rs"]
mod transfer;
use std::io::{self, Read};

fn main() -> Result<(), String> {
    let mut text = String::new();
    io::stdin()
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    let values: Vec<_> = text.split_whitespace().collect();
    if values.len() != 18 {
        return Err("Require angular/frequency orders and eight depth/source pairs.".into());
    }
    let angles = values[0]
        .parse::<usize>()
        .map_err(|_| "Invalid angular order")?;
    let frequencies = values[1]
        .parse::<usize>()
        .map_err(|_| "Invalid frequency order")?;
    if ![16, 32, 64, 128].contains(&angles) || ![64, 128, 256].contains(&frequencies) {
        return Err("Quadrature exceeds declared probe settings.".into());
    }
    let mut depths = Vec::new();
    let mut sources = Vec::new();
    for pair in values[2..].chunks_exact(2) {
        let depth = pair[0].parse::<f64>().map_err(|_| "Invalid depth")?;
        let source = pair[1].parse::<f64>().map_err(|_| "Invalid source")?;
        if !depth.is_finite() || depth <= 0. || !source.is_finite() || source <= 0. {
            return Err("Require positive finite depths and sources.".into());
        }
        depths.push(depth);
        sources.push(source);
    }
    let (matrix, left, right) = transfer::operator(&depths, angles, frequencies)?;
    let dot = |weights: &[f64]| {
        weights
            .iter()
            .zip(&sources)
            .map(|(a, b)| a * b)
            .sum::<f64>()
    };
    println!("left,right");
    println!("{:.17e},{:.17e}", dot(&left), dot(&right));
    println!("cell,intensity");
    for (i, row) in matrix.iter().enumerate() {
        println!("{i},{:.17e}", dot(row));
    }
    Ok(())
}
