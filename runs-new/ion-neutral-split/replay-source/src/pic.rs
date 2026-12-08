//! Normalized electrostatic 1D3V PIC: epsilon0 = 1, common particle weight w.
//! Charge and gathered E live on nodes, with the same CIC weights.
//! Centered E and periodic second-difference Poisson conserve total force.
//! Energy uses the edge potential gradient; finite grid/time steps can cause drift.
use crate::{Particle, Species};
use std::f64::consts::TAU;

pub struct Field {
    pub electric: Vec<f64>,
    pub dx: f64,
    pub energy: f64,
    pub removed_charge_density: f64,
}

fn stencil(x: f64, dx: f64, cells: usize) -> (usize, usize, f64) {
    let coordinate = (x / dx).rem_euclid(cells as f64);
    let left = coordinate.floor() as usize;
    (left, (left + 1) % cells, coordinate - left as f64)
}

/// Solve -laplacian(phi) = rho using a dependency-free O(cells^2) DFT.
/// Only floating-point neutrality error is removed; no neutralizing background.
pub fn field(
    particles: &[Particle],
    species: &[Species],
    length: f64,
    cells: usize,
    weight: f64,
) -> Result<Field, String> {
    if !length.is_finite() || length <= 0.0 || cells < 3 || !weight.is_finite() || weight <= 0.0 {
        return Err("PIC requires positive finite length/weight and at least three cells".into());
    }
    let dx = length / cells as f64;
    if !dx.is_finite() || dx<=0.0 {return Err("PIC cell length must be representable".into());}
    let mut rho = vec![0.0; cells];
    let mut absolute_charge = 0.0;
    let mut total_charge = 0.0;
    for particle in particles {
        let s = species
            .get(particle.species)
            .ok_or("unknown particle species")?;
        if !particle.x.is_finite() || !s.charge.is_finite() {
            return Err("PIC positions and charges must be finite".into());
        }
        let q = s.charge * weight;
        absolute_charge += q.abs();
        total_charge += q;
        let (left, right, fraction) = stencil(particle.x, dx, cells);
        rho[left] += q * (1.0 - fraction) / dx;
        rho[right] += q * fraction / dx;
    }
    // Summation error grows with particle count; this is a roundoff bound,
    // not permission to silently replace physical net charge with background.
    let tolerance = 16.0 * f64::EPSILON * particles.len().max(1) as f64 * absolute_charge;
    if !total_charge.is_finite() || total_charge.abs() > tolerance {
        return Err("periodic Poisson requires neutral total charge".into());
    }
    let removed_charge_density = rho.iter().sum::<f64>() / cells as f64;
    for value in &mut rho {
        *value -= removed_charge_density;
    }
    let mut potential = vec![0.0; cells];
    for mode in 1..cells {
        let angle = TAU * mode as f64 / cells as f64;
        let eigenvalue = 4.0 * (angle / 2.0).sin().powi(2) / dx.powi(2);
        let mut real = 0.0;
        let mut imaginary = 0.0;
        for (node, charge) in rho.iter().enumerate() {
            let phase = angle * node as f64;
            real += charge * phase.cos();
            imaginary -= charge * phase.sin();
        }
        for (node, phi) in potential.iter_mut().enumerate() {
            let phase = angle * node as f64;
            *phi += (real * phase.cos() - imaginary * phase.sin()) / (cells as f64 * eigenvalue);
        }
    }
    let electric:Vec<f64> = (0..cells)
        .map(|i| -(potential[(i + 1) % cells] - potential[(i + cells - 1) % cells]) / (2.0 * dx))
        .collect();
    let energy = 0.5 / dx
        * (0..cells)
            .map(|i| (potential[(i + 1) % cells] - potential[i]).powi(2))
            .sum::<f64>();
    if !energy.is_finite() || electric.iter().any(|v|!v.is_finite()) {return Err("PIC field overflow".into());}
    Ok(Field {
        electric,
        dx,
        energy,
        removed_charge_density,
    })
}

/// Nodal CIC interpolation, matching charge deposition.
pub fn gather(field: &Field, x: f64) -> f64 {
    let (left, right, fraction) = stencil(x, field.dx, field.electric.len());
    field.electric[left] * (1.0 - fraction) + field.electric[right] * fraction
}

/// Electric acceleration changes only vx; callers supply validated species/dt.
pub fn kick(particles: &mut [Particle], species: &[Species], field: &Field, dt: f64) {
    for particle in particles {
        let s = &species[particle.species];
        particle.v[0] += dt * s.charge / s.mass * gather(field, particle.x);
    }
}

pub fn drift(particles: &mut [Particle], length: f64, dt: f64) {
    for particle in particles {
        particle.x = (particle.x + dt * particle.v[0]).rem_euclid(length);
    }
}
