//! Source-based local coefficients, Cao/Acciarri Eqs.3,21–28.
//! https://arxiv.org/html/2611.37058v1#S3.SS3
//! Atomic masses follow Eq3's atomic-mass convention (NIST isotope masses),
//! distinct from the reference proton mass used by the CX fit, Eqs23–24.
//! These are raw Eq27 mobilities: the grid-dependent inertial-frequency cap
//! described in section IV belongs in the density transport discretization.
//! Precompute/interpolate CX thermal coefficients before repeated grid updates.
use crate::{
    discharge_electrons::{ELECTRON_KG, ElasticTable},
    discharge_material, discharge_rates,
};
const E: f64 = 1.602176634e-19;
const EPS0: f64 = 8.8541878188e-12;
const KB: f64 = 1.380649e-23;
const ATOMIC_MASS_KG: f64 = 1.66053906892e-27;
/// NIST https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=H
pub const HYDROGEN_ATOM_KG: f64 = 1.00782503223 * ATOMIC_MASS_KG;
pub const DEUTERIUM_ATOM_KG: f64 = 2.01410177812 * ATOMIC_MASS_KG;
#[derive(Clone, Copy, Debug)]
pub struct State {
    pub electron_density_m3: f64,
    pub ion_h_fraction: f64,
    pub electron_temperature_ev: f64,
    pub ion_temperature_ev: f64,
    pub neutral_density_m3: [f64; 2],
    pub neutral_temperature_ev: [f64; 2],
    pub magnetic_field_t: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Coefficients {
    pub material: discharge_material::Input,
    pub conductivity: discharge_material::Conductivity,
    pub electron_neutral_rate_m3_s: f64,
    pub electron_rate_kernel_coverage: f64,
    pub electron_rate_support_ev: [f64; 2],
    pub charge_exchange_frequency_s: [f64; 2],
    pub ion_neutral_momentum_frequency_s: [f64; 2],
    pub debye_length_m: f64,
    pub coulomb_logarithm: f64,
    /// Ordered [parallel, perpendicular], m^2/s. Raw Eq27, before grid cap.
    pub ambipolar_diffusion_m2_s: [f64; 2],
    /// Ordered [parallel, perpendicular], W/(m K), Eq28.
    pub electron_thermal_conductivity_w_m_k: [f64; 2],
}
pub fn evaluate(state: State, elastic: &ElasticTable) -> Result<Coefficients, String> {
    evaluate_with_cx(state, elastic, |temperature, density, mass| {
        discharge_rates::charge_exchange_frequency(temperature, density, mass)
            .map_err(str::to_string)
    })
}

/// Shared coefficient algebra with an explicit CX frequency evaluator. The
/// callback uses Eq24 arguments (Ti+Ts in eV, species density, mean ion mass).
/// Direct and tabulated paths therefore share validation and every other term.
pub(crate) fn evaluate_with_cx(
    state: State,
    elastic: &ElasticTable,
    cx_frequency: impl Fn(f64, f64, f64) -> Result<f64, String>,
) -> Result<Coefficients, String> {
    let ne = state.electron_density_m3;
    let te = state.electron_temperature_ev;
    let ti = state.ion_temperature_ev;
    if [ne, te, ti].iter().any(|x| !x.is_finite() || *x <= 0.0)
        || !state.ion_h_fraction.is_finite() || !(0.0..=1.0).contains(&state.ion_h_fraction)
        || !state.magnetic_field_t.is_finite()
        || state
            .neutral_density_m3
            .iter()
            .any(|x| !x.is_finite() || *x < 0.0)
        || state
            .neutral_temperature_ev
            .iter()
            .any(|x| !x.is_finite() || *x <= 0.0)
    {
        return Err("require positive finite plasma state/temperatures, nonnegative neutral densities and finite B".into());
    }
    let nn = state.neutral_density_m3.iter().sum::<f64>();
    if !nn.is_finite() || nn <= 0.0 {
        return Err("Eq3 requires a nonempty finite neutral mixture".into());
    }
    let masses = [HYDROGEN_ATOM_KG, DEUTERIUM_ATOM_KG];
    let mi = state.ion_h_fraction*masses[0]+(1.0-state.ion_h_fraction)*masses[1];
    let electron = elastic.maxwellian_rate(te, ELECTRON_KG)?;
    let nu_en = nn * electron.supported_m3_s;
    let mut cx = [0.0; 2];
    let mut momentum = [0.0; 2];
    for s in 0..2 {
        cx[s] = cx_frequency(
            ti + state.neutral_temperature_ev[s],
            state.neutral_density_m3[s],
            mi,
        )?;
        momentum[s] = masses[s] / mi * cx[s];
    }
    let lambda = (EPS0 * te / (ne * E)).sqrt();
    let ln_lambda = (12.0 * std::f64::consts::PI * ne * lambda.powi(3))
        .max(2.0)
        .ln();
    let nu_ei = 4.0 * (2.0 * std::f64::consts::PI).sqrt() * ne * E.powi(4) * ln_lambda
        / (3.0
            * (4.0 * std::f64::consts::PI * EPS0).powi(2)
            * ELECTRON_KG.sqrt()
            * (E * te).powf(1.5));
    let material = discharge_material::Input {
        electron_density_m3: ne,
        ion_mass_kg: mi,
        magnetic_field_t: state.magnetic_field_t,
        nu_en_s: nu_en,
        nu_in_s: momentum.iter().sum(),
        nu_ei_s: nu_ei,
    };
    let conductivity = material.evaluate([0.0; 3])?.conductivity;
    let nue = nu_en + nu_ei;
    let nui = material.nu_in_s + material.nu_ie_s();
    let be = E * state.magnetic_field_t / (ELECTRON_KG * nue);
    let bi = E * state.magnetic_field_t / (mi * nui);
    let mue = E / (ELECTRON_KG * nue);
    let mui = E / (mi * nui);
    let mobility_e = [mue, mue / (1.0 + be * be)];
    let mobility_i = [mui, mui / (1.0 + bi * bi)];
    let da = std::array::from_fn(|k| {
        mobility_i[k] * mobility_e[k] / (mobility_i[k] + mobility_e[k]) * (te + ti)
    });
    let kappa = 3.16 * ne * KB * E * te / (ELECTRON_KG * nue);
    if [
        lambda, ln_lambda, nu_ei, nu_en, cx[0], cx[1], da[0], da[1], kappa,
    ]
    .iter()
    .any(|x| !x.is_finite())
    {
        return Err("local coefficients exceed floating point range".into());
    }
    Ok(Coefficients {
        material,
        conductivity,
        electron_neutral_rate_m3_s: electron.supported_m3_s,
        electron_rate_kernel_coverage: electron.constant_sigma_kernel_coverage,
        electron_rate_support_ev: electron.support_ev,
        charge_exchange_frequency_s: cx,
        ion_neutral_momentum_frequency_s: momentum,
        debye_length_m: lambda,
        coulomb_logarithm: ln_lambda,
        ambipolar_diffusion_m2_s: da,
        electron_thermal_conductivity_w_m_k: [kappa, kappa / (1.0 + be * be)],
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    // Synthetic constant sigma, NOT a redistributed Morgan table.
    fn table() -> ElasticTable {
        ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap()
    }
    fn state() -> State {
        State {
            ion_h_fraction:0.5,
            electron_density_m3: 1e18,
            electron_temperature_ev: 2.0,
            ion_temperature_ev: 0.03,
            neutral_density_m3: [1e22, 1e22],
            neutral_temperature_ev: [0.03; 2],
            magnetic_field_t: 0.5,
        }
    }
    #[test]
    fn ion_mass_tracks_charged_fraction_not_neutral_mixture() {
        let mut s=state();s.ion_h_fraction=0.2;
        let elastic=table();
        let expected=0.2*HYDROGEN_ATOM_KG+0.8*DEUTERIUM_ATOM_KG;
        assert_eq!(evaluate(s,&elastic).unwrap().material.ion_mass_kg,expected);
        s.neutral_density_m3=[9e22,1e22];
        assert_eq!(evaluate(s,&elastic).unwrap().material.ion_mass_kg,expected);
        s.ion_h_fraction=1.1;assert!(evaluate(s,&elastic).is_err());
    }
    #[test]
    fn masses_reciprocity_debye_and_source_formulas() {
        let c = evaluate(state(), &table()).unwrap();
        let m = c.material;
        assert_eq!(m.ion_mass_kg, (HYDROGEN_ATOM_KG + DEUTERIUM_ATOM_KG) / 2.0);
        assert!((m.ion_mass_kg * m.nu_ie_s() / (ELECTRON_KG * m.nu_ei_s) - 1.0).abs() < 1e-14);
        assert!((c.debye_length_m / 10.513e-6 - 1.0).abs() < 3e-5);
        for s in 0..2 {
            assert_eq!(
                c.ion_neutral_momentum_frequency_s[s],
                [HYDROGEN_ATOM_KG, DEUTERIUM_ATOM_KG][s] / m.ion_mass_kg
                    * c.charge_exchange_frequency_s[s]
            );
        }
        let nue = m.nu_en_s + m.nu_ei_s;
        let nui = m.nu_in_s + m.nu_ie_s();
        let inv_mobility = ELECTRON_KG * nue / E + m.ion_mass_kg * nui / E;
        assert!(
            (c.ambipolar_diffusion_m2_s[0] / ((2.0 + 0.03) / inv_mobility) - 1.0).abs() < 1e-14
        );
    }
    #[test]
    fn zero_field_reversal_and_large_field() {
        let mut s = state();
        s.magnetic_field_t = 0.0;
        let zero = evaluate(s, &table()).unwrap();
        assert_eq!(
            zero.ambipolar_diffusion_m2_s[0],
            zero.ambipolar_diffusion_m2_s[1]
        );
        assert_eq!(
            zero.electron_thermal_conductivity_w_m_k[0],
            zero.electron_thermal_conductivity_w_m_k[1]
        );
        assert!((zero.conductivity.parallel / zero.conductivity.pedersen - 1.0).abs() < 1e-14);
        s.magnetic_field_t = 0.5;
        let plus = evaluate(s, &table()).unwrap();
        s.magnetic_field_t = -0.5;
        let minus = evaluate(s, &table()).unwrap();
        assert_eq!(
            plus.ambipolar_diffusion_m2_s,
            minus.ambipolar_diffusion_m2_s
        );
        assert!((plus.conductivity.hall / minus.conductivity.hall + 1.0).abs() < 1e-14);
        s.magnetic_field_t = 1e5;
        let strong = evaluate(s, &table()).unwrap();
        s.magnetic_field_t = 2e5;
        let stronger = evaluate(s, &table()).unwrap();
        assert!(
            (strong.ambipolar_diffusion_m2_s[1] / stronger.ambipolar_diffusion_m2_s[1] - 4.0).abs()
                < 1e-5
        );
        assert_eq!(
            strong.ambipolar_diffusion_m2_s[0],
            stronger.ambipolar_diffusion_m2_s[0]
        );
        s.magnetic_field_t = 1e-8;
        let weak = evaluate(s, &table()).unwrap();
        assert!(
            (weak.ambipolar_diffusion_m2_s[1] / zero.ambipolar_diffusion_m2_s[1] - 1.0).abs()
                < 1e-8
        );
    }
    #[test]
    fn absent_species_and_invalid_domain() {
        let mut s = state();
        s.neutral_density_m3 = [1e22, 0.0];
        s.ion_h_fraction=1.0;
        let c = evaluate(s, &table()).unwrap();
        assert_eq!(c.material.ion_mass_kg, HYDROGEN_ATOM_KG);
        assert_eq!(c.charge_exchange_frequency_s[1], 0.0);
        s.neutral_density_m3 = [0.0; 2];
        assert!(evaluate(s, &table()).is_err());
        s = state();
        s.electron_temperature_ev = f64::NAN;
        assert!(evaluate(s, &table()).is_err());
    }
}
