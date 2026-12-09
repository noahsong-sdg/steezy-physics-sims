//! Bounded numerical acceleration of the existing Eq23–24 CX quadrature.
//! This qualifies interpolation against that quadrature, not physical accuracy.
//! The AMJUEL integral is evaluated in reference-proton LAB energy BEFORE
//! isotope scaling. A table solely in sqrt((Ti+Ts)/mi) would change the source
//! energy convention when mixture mass varies and is deliberately not used.
use crate::{
    discharge_coefficients::{self, Coefficients, State},
    discharge_electrons::ElasticTable,
    discharge_rates,
};
const KB_EV: f64 = 1.380649e-23 / 1.602176634e-19;
const EV_J: f64 = 1.602176634e-19;
const PROTON_KG: f64 = 1.67262192595e-27;
const MIN_SUM: f64 = 100. * KB_EV;
const MAX_SUM: f64 = 100000. * KB_EV;
const INTERVALS: usize = 512;

pub struct Lookup {
    /// Uniform coordinate is log(v_reference/v_reference_min).
    log_speed_step: f64,
    /// log(k_eff/v_reference), with area in m² as the numerical unit.
    log_area: Vec<f64>,
    sum_bounds_ev: [f64; 2],
    max_off_grid_relative_error: f64,
}
impl Lookup {
    /// Construct once outside the spatial/time loop, using the original summed-temperature extent.
    pub fn new() -> Result<Self, String> {
        Self::with_temperature_sum_bounds_ev([MIN_SUM, MAX_SUM])
    }
    /// Explicit numerical cache extent; no physical calibration claim follows.
    /// Builds 513 nodes and checks three off-grid positions in every interval
    /// against direct quadrature. Rejects sampled error exceeding 1e-4.
    pub fn with_temperature_sum_bounds_ev(bounds: [f64; 2]) -> Result<Self, String> {
        if bounds.iter().any(|x| !x.is_finite() || *x <= 0.) || bounds[1] <= bounds[0] {
            return Err("CX cache requires finite positive ordered sum-energy bounds".into());
        }
        let step = 0.5 * (bounds[1] / bounds[0]).ln() / INTERVALS as f64;
        let mut areas = Vec::with_capacity(INTERVALS + 1);
        for i in 0..=INTERVALS {
            let temperature = if i == INTERVALS {
                bounds[1]
            } else {
                bounds[0] * (2. * step * i as f64).exp()
            };
            let speed = (2. * EV_J / PROTON_KG * temperature).sqrt();
            let area = discharge_rates::charge_exchange_transport(temperature)
                .map_err(str::to_string)?
                / speed;
            if !area.is_finite() || area <= 0. {
                return Err("nonpositive CX table ordinate".into());
            }
            areas.push(area.ln());
        }
        let mut table = Self {
            log_speed_step: step,
            log_area: areas,
            sum_bounds_ev: bounds,
            max_off_grid_relative_error: 0.,
        };
        for i in 0..INTERVALS {
            for fraction in [0.173, 0.5, 0.827] {
                let t = bounds[0] * (2. * step * (i as f64 + fraction)).exp();
                let direct =
                    discharge_rates::charge_exchange_transport(t).map_err(str::to_string)?;
                let fast = table.frequency(t, 1., PROTON_KG)?;
                let error = (fast / direct - 1.).abs();
                if !error.is_finite() {
                    return Err("unrepresentable CX cache qualification residual".into());
                }
                table.max_off_grid_relative_error = table.max_off_grid_relative_error.max(error);
            }
        }
        if table.max_off_grid_relative_error > 1e-4 {
            return Err(format!(
                "CX cache sampled interpolation error {} exceeds 1e-4; refine explicit cache design",
                table.max_off_grid_relative_error
            ));
        }
        Ok(table)
    }
    /// Numerical interpolation support for Ti+Ts, in eV.
    /// This is a cache-coordinate bound, not a physical calibration interval
    /// or a bound on either individual temperature. Neutral Bruno transport
    /// owns its separate physical temperature-domain checks.
    pub fn temperature_sum_bounds_ev(&self) -> [f64; 2] {
        self.sum_bounds_ev
    }
    /// Maximum observed relative error at 1536 construction checks.
    pub fn max_off_grid_relative_error(&self) -> f64 {
        self.max_off_grid_relative_error
    }
    pub fn frequency(
        &self,
        temperature_sum_ev: f64,
        neutral_density_m3: f64,
        ion_mass_kg: f64,
    ) -> Result<f64, String> {
        if !temperature_sum_ev.is_finite()
            || !(self.sum_bounds_ev[0]..=self.sum_bounds_ev[1]).contains(&temperature_sum_ev)
            || !neutral_density_m3.is_finite()
            || neutral_density_m3 < 0.
            || !ion_mass_kg.is_finite()
            || ion_mass_kg <= 0.
        {
            return Err(format!(
                "CX lookup requires Ti+Ts in {:?} eV, nonnegative finite density and positive finite mass",
                self.sum_bounds_ev
            ));
        }
        let coordinate =
            0.5 * (temperature_sum_ev / self.sum_bounds_ev[0]).ln() / self.log_speed_step;
        // At the upper endpoint use the final interval at unit fraction;
        // this is endpoint indexing, not clamping an out-of-domain request.
        let i = (coordinate.floor() as usize).min(INTERVALS - 1);
        let fraction = coordinate - i as f64;
        let area = ((1. - fraction) * self.log_area[i] + fraction * self.log_area[i + 1]).exp();
        let reference_speed = (2. * EV_J / PROTON_KG * temperature_sum_ev).sqrt();
        let result = neutral_density_m3 * area * reference_speed * (PROTON_KG / ion_mass_kg).sqrt();
        if !result.is_finite() {
            return Err("unrepresentable tabulated CX frequency".into());
        }
        Ok(result)
    }
    pub fn evaluate(&self, state: State, elastic: &ElasticTable) -> Result<Coefficients, String> {
        discharge_coefficients::evaluate_with_cx(state, elastic, |t, n, m| self.frequency(t, n, m))
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::OnceLock;
    fn lookup() -> &'static Lookup {
        static TABLE: OnceLock<Lookup> = OnceLock::new();
        TABLE.get_or_init(|| Lookup::new().unwrap())
    }
    fn elastic() -> ElasticTable {
        // Synthetic constant sigma, not redistributed Morgan data.
        ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap()
    }
    #[test]
    fn dense_off_grid_matches_reference_quadrature() {
        let table = lookup();
        let mut maximum = 0.0_f64;
        // Three distinct off-grid fractions in every table interval; reference
        // is recomputed rather than interpolated from construction samples.
        for i in 0..INTERVALS {
            for fraction in [0.173, 0.5, 0.827] {
                let t = MIN_SUM * (2. * table.log_speed_step * (i as f64 + fraction)).exp();
                let reference = discharge_rates::charge_exchange_transport(t).unwrap();
                for mass in [
                    discharge_coefficients::HYDROGEN_ATOM_KG,
                    0.37 * discharge_coefficients::HYDROGEN_ATOM_KG
                        + 0.63 * discharge_coefficients::DEUTERIUM_ATOM_KG,
                    discharge_coefficients::DEUTERIUM_ATOM_KG,
                ] {
                    let direct = 1e22 * reference * (PROTON_KG / mass).sqrt();
                    let fast = table.frequency(t, 1e22, mass).unwrap();
                    maximum = maximum.max((fast / direct - 1.).abs());
                }
            }
        }
        eprintln!(
            "CX lookup:1536 off-grid energies,4608 mass/energy points; maximum relative error={maximum:.12e}"
        );
        assert!(maximum < 1e-4);
    }
    #[test]
    fn explicit_broad_sum_extent_is_checked_without_extrapolation() {
        let table = Lookup::with_temperature_sum_bounds_ev([MIN_SUM, 1000.]).unwrap();
        eprintln!(
            "CX explicit 100K..1000eV cache max observed error={:.12e}",
            table.max_off_grid_relative_error()
        );
        assert!(table.max_off_grid_relative_error() < 1e-4);
        for t in [10., 37., 333., 1000.] {
            let direct = discharge_rates::charge_exchange_frequency(t, 1e22, PROTON_KG).unwrap();
            assert!((table.frequency(t, 1e22, PROTON_KG).unwrap() / direct - 1.).abs() < 1e-4);
        }
        assert!(
            table
                .frequency(1000. * (1. + 1e-12), 1e22, PROTON_KG)
                .is_err()
        );
        assert!(Lookup::with_temperature_sum_bounds_ev([1., 1.]).is_err());
        assert!(Lookup::with_temperature_sum_bounds_ev([f64::NAN, 1000.]).is_err());
    }
    #[test]
    fn hot_ions_with_supported_temperature_sums_match_direct() {
        let lookup = lookup();
        let elastic = elastic();
        let mut state = State {
            ion_h_fraction:0.5,
            electron_density_m3: 1e18,
            electron_temperature_ev: 2.,
            ion_temperature_ev: 60000. * KB_EV,
            neutral_density_m3: [1e22, 2e22],
            neutral_temperature_ev: [300. * KB_EV, 10000. * KB_EV],
            magnetic_field_t: 0.5,
        };
        // The cache coordinate is Ti+Ts, not either temperature separately.
        // An ion above 50000 K remains within both tabulated pair sums.
        let direct = discharge_coefficients::evaluate(state, &elastic).unwrap();
        let fast = lookup.evaluate(state, &elastic).unwrap();
        for s in 0..2 {
            assert!(
                (fast.charge_exchange_frequency_s[s] / direct.charge_exchange_frequency_s[s] - 1.)
                    .abs()
                    < 1e-4
            );
        }
        // Existing positive-state invariants and the actual cache bounds remain.
        state.ion_temperature_ev = 0.;
        assert!(lookup.evaluate(state, &elastic).is_err());
        state.ion_temperature_ev = 100000. * KB_EV;
        assert!(lookup.evaluate(state, &elastic).is_err());
        state.ion_temperature_ev = 1. * KB_EV;
        state.neutral_temperature_ev = [1. * KB_EV; 2];
        assert!(lookup.evaluate(state, &elastic).is_err());
    }
    #[test]
    fn coefficient_paths_match_and_reject_outside_domain() {
        let lookup = lookup();
        let elastic = elastic();
        for f in [0., 0.23, 1.] {
            let state = State {
                ion_h_fraction:0.5,
                electron_density_m3: 1e18,
                electron_temperature_ev: 2.,
                ion_temperature_ev: KB_EV * 321.,
                neutral_density_m3: [f * 1e22, (1. - f) * 1e22],
                neutral_temperature_ev: [KB_EV * 73., KB_EV * 17000.],
                magnetic_field_t: 0.5,
            };
            let direct = discharge_coefficients::evaluate(state, &elastic).unwrap();
            let fast = lookup.evaluate(state, &elastic).unwrap();
            for s in 0..2 {
                if direct.charge_exchange_frequency_s[s] != 0. {
                    assert!(
                        (fast.charge_exchange_frequency_s[s]
                            / direct.charge_exchange_frequency_s[s]
                            - 1.)
                            .abs()
                            < 1e-4
                    );
                } else {
                    assert_eq!(fast.charge_exchange_frequency_s[s], 0.);
                }
            }
            assert!((fast.conductivity.pedersen / direct.conductivity.pedersen - 1.).abs() < 1e-4);
            assert!(
                (fast.ambipolar_diffusion_m2_s[1] / direct.ambipolar_diffusion_m2_s[1] - 1.).abs()
                    < 1e-4
            );
            assert_eq!(fast.material.nu_ei_s, direct.material.nu_ei_s);
            assert_eq!(fast.material.nu_en_s, direct.material.nu_en_s);
        }
        for t in [MIN_SUM, MAX_SUM] {
            assert!(lookup.frequency(t, 1e22, PROTON_KG).is_ok());
        }
        for t in [0., MIN_SUM * (1. - 1e-12), MAX_SUM * (1. + 1e-12), f64::NAN] {
            assert!(lookup.frequency(t, 1e22, PROTON_KG).is_err());
        }
        assert!(lookup.frequency(1., f64::MAX, f64::MIN_POSITIVE).is_err());
    }
}
