//! Gaussian line-centre absorption for one allowed fine-structure component.
use std::io::{self, Read};
const C: f64 = 299792458.;
const E: f64 = 1.602176634e-19;
const ME: f64 = 9.1093837139e-31;
const EPS: f64 = 8.8541878188e-12;
const KB: f64 = 1.380649e-23;

fn main() -> Result<(), String> {
    let mut input = String::new();
    io::stdin()
        .read_to_string(&mut input)
        .map_err(|e| e.to_string())?;
    let v: Vec<f64> = input
        .split_whitespace()
        .map(|s| s.parse::<f64>().map_err(|_| "Invalid number.".to_string()))
        .collect::<Result<_, _>>()?;
    if v.len() != 6 || v.iter().any(|x| !x.is_finite() || *x <= 0.) {
        return Err("Require positive A(s^-1), lower and upper weights, wavenumber(cm^-1), temperature(K), and mass(kg).".into());
    }
    let (a, lower, upper, wave_cm, temperature, mass) = (v[0], v[1], v[2], v[3], v[4], v[5]);
    let wavelength = 1. / (100. * wave_cm);
    let f = a * ME * C * EPS * wavelength.powi(2) * upper
        / (2. * std::f64::consts::PI * E.powi(2) * lower);
    let doppler = (2. * KB * temperature / mass).sqrt() / wavelength;
    let integrated = E.powi(2) * f / (4. * EPS * ME * C);
    let sigma = integrated / (std::f64::consts::PI.sqrt() * doppler);
    let thin_column = 0.1 / sigma;
    let unit_column = 1. / sigma;
    let values = [
        wavelength,
        f,
        doppler,
        integrated,
        sigma,
        thin_column,
        unit_column,
    ];
    if values.iter().any(|x| !x.is_finite() || *x <= 0.) {
        return Err("Unrepresentable absorption result.".into());
    }
    println!("wavelength_m,oscillator_strength,doppler_hz,integrated_m2_hz,sigma0_m2,column_tau_point1_m2_inverse,column_tau1_m2_inverse");
    println!("{wavelength:.17e},{f:.17e},{doppler:.17e},{integrated:.17e},{sigma:.17e},{thin_column:.17e},{unit_column:.17e}");
    Ok(())
}
