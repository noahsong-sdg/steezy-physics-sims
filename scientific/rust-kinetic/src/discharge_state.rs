//! Shared SI state for the axisymmetric multifluid discharge investigation.
use crate::discharge_coefficients::{self, DEUTERIUM_ATOM_KG, HYDROGEN_ATOM_KG};
pub const EV_J: f64 = 1.602176634e-19;
pub const KB: f64 = 1.380649e-23;
pub const MASSES: [f64; 2] = [HYDROGEN_ATOM_KG, DEUTERIUM_ATOM_KG];
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Neutral {
    pub number_density_m3: f64,
    /// Cylindrical components (r, theta, z).
    pub velocity_m_s: [f64; 3],
    pub temperature_ev: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cell {
    pub electron_density_m3: f64,
    /// Fraction of singly charged ions that are H; independent of neutrals.
    pub ion_h_fraction: f64,
    pub electron_temperature_ev: f64,
    pub ion_temperature_ev: f64,
    pub ion_azimuthal_velocity_m_s: f64,
    pub neutrals: [Neutral; 2],
}
impl Cell {
    pub fn published_cold() -> Self {
        let density = 0.3 * (101325. / 760.) / (KB * 300.);
        let neutral = Neutral {
            number_density_m3: density,
            velocity_m_s: [0.; 3],
            temperature_ev: KB * 300. / EV_J,
        };
        Self {
            electron_density_m3: 1e18,
            ion_h_fraction: 0.5,
            electron_temperature_ev: 0.25,
            // Initial ion temperature is a declared cold-start choice; paper does not specify it.
            ion_temperature_ev: neutral.temperature_ev,
            ion_azimuthal_velocity_m_s: 0.,
            neutrals: [neutral; 2],
        }
    }
    pub fn coefficients_state(&self, b: f64) -> discharge_coefficients::State {
        discharge_coefficients::State {
            electron_density_m3: self.electron_density_m3,
            ion_h_fraction: self.ion_h_fraction,
            electron_temperature_ev: self.electron_temperature_ev,
            ion_temperature_ev: self.ion_temperature_ev,
            neutral_density_m3: self.neutrals.map(|s| s.number_density_m3),
            neutral_temperature_ev: self.neutrals.map(|s| s.temperature_ev),
            magnetic_field_t: b,
        }
    }
    pub fn neutral_density(&self) -> f64 {
        self.neutrals.iter().map(|s| s.number_density_m3).sum()
    }
    pub fn ion_densities(&self)->[f64;2] {
        [self.electron_density_m3*self.ion_h_fraction,self.electron_density_m3*(1.0-self.ion_h_fraction)]
    }
    pub fn ion_mass(&self) -> f64 {
        self.ion_h_fraction*MASSES[0]+(1.0-self.ion_h_fraction)*MASSES[1]
    }
    pub fn mass_density(&self) -> f64 {
        self.neutrals
            .iter()
            .zip(MASSES)
            .map(|(s, m)| s.number_density_m3 * m)
            .sum()
    }
    pub fn gas_velocity(&self) -> [f64; 3] {
        let rho = self.mass_density();
        std::array::from_fn(|k| {
            self.neutrals
                .iter()
                .zip(MASSES)
                .map(|(s, m)| s.number_density_m3 * m / rho * s.velocity_m_s[k])
                .sum()
        })
    }
    pub fn validate(&self) -> Result<(), String> {
        if [
            self.electron_density_m3,
            self.electron_temperature_ev,
            self.ion_temperature_ev,
            self.neutral_density(),
        ]
        .iter()
        .any(|x| !x.is_finite() || *x <= 0.)
            || !self.ion_h_fraction.is_finite() || !(0.0..=1.0).contains(&self.ion_h_fraction)
            || !self.ion_azimuthal_velocity_m_s.is_finite()
            || self.neutrals.iter().any(|s| {
                !s.number_density_m3.is_finite()
                    || s.number_density_m3 <= 0.
                    || !s.temperature_ev.is_finite()
                    || s.temperature_ev <= 0.
                    || s.velocity_m_s.iter().any(|v| !v.is_finite())
            })
        {
            return Err("nonpositive or nonfinite discharge state".into());
        }
        Ok(())
    }
    pub fn heavy_particles_m3(&self) -> f64 {
        self.neutral_density() + self.electron_density_m3
    }
    pub fn energy_j_m3(&self) -> f64 {
        let gas: f64 = self
            .neutrals
            .iter()
            .zip(MASSES)
            .map(|(s, m)| {
                1.5 * s.number_density_m3 * EV_J * s.temperature_ev
                    + 0.5
                        * m
                        * s.number_density_m3
                        * s.velocity_m_s.iter().map(|v| v * v).sum::<f64>()
            })
            .sum();
        gas + 1.5
            * self.electron_density_m3
            * EV_J
            * (self.electron_temperature_ev + self.ion_temperature_ev)
            + 0.5
                * self.ion_mass()
                * self.electron_density_m3
                * self.ion_azimuthal_velocity_m_s.powi(2)
            + 13.6 * EV_J * self.electron_density_m3
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn charged_composition_is_independent_and_bounded() {
        let mut c=Cell::published_cold();c.ion_h_fraction=0.2;
        let mass=c.ion_mass();let ions=c.ion_densities();
        c.neutrals[0].number_density_m3*=4.0;
        assert_eq!(c.ion_mass(),mass);assert_eq!(c.ion_densities(),ions);
        assert_eq!(c.coefficients_state(0.5).ion_h_fraction,0.2);
        for fraction in [0.0,1.0] {c.ion_h_fraction=fraction;c.validate().unwrap();}
        for fraction in [-0.1,1.1,f64::NAN] {c.ion_h_fraction=fraction;assert!(c.validate().is_err());}
    }
}
