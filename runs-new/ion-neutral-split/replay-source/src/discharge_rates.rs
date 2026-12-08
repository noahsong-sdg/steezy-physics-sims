//! AMJUEL PDF pp.135,141,280,284; official source and SHA below.
//! Density argument is ln(ne[m^-3]/1e14), NOT ln(ne[m^-3]).
//! Paper section III.5 clamps both arguments to the declared fit rectangle.
pub const SOURCE: &str = "https://www.eirene.de/Documentation/amjuel.pdf";
pub const SOURCE_SHA256: &str = "42a08a12908fc8e602df4140e6ad7be74b3252ecdc9e50b6ec8fb9b50d3b9229";

#[derive(Clone, Copy, Debug)]
pub enum Rate {
    Ionization,
    Recombination,
    IonizationEnergy,
    RecombinationRadiation,
}

/// Particle rates are m^3/s; energy-weighted rates are J m^3/s.
/// RecombinationRadiation requires subtracting 13.6 eV * recombination rate
/// to obtain net electron cooling (paper Eq.28); do not subtract twice.
pub fn evaluate(rate: Rate, te_ev: f64, ne_m3: f64) -> Result<f64, &'static str> {
    if !te_ev.is_finite() || te_ev <= 0.0 || !ne_m3.is_finite() || ne_m3 <= 0.0 {
        return Err("AMJUEL requires finite positive temperature and density");
    }
    let x = te_ev.clamp(0.1, 2e4).ln();
    let y = (ne_m3.clamp(1e14, 1e22) / 1e14).ln();
    let (a, scale) = match rate {
        Rate::Ionization => (&IONIZATION, 1e-6),
        Rate::Recombination => (&RECOMBINATION, 1e-6),
        Rate::IonizationEnergy => (&IONIZATION_ENERGY, 1.602176634e-25),
        Rate::RecombinationRadiation => (&RECOMBINATION_RADIATION, 1.602176634e-25),
    };
    let log_rate = a.iter().rev().fold(0.0, |acc, row| {
        acc * x + row.iter().rev().fold(0.0, |v, c| v * y + c)
    });
    Ok(log_rate.exp() * scale)
}

#[rustfmt::skip]
const IONIZATION: [[f64; 9]; 9] = [
    [-3.248025330340e+01, -5.440669186583e-02, 9.048888225109e-02, -4.054078993576e-02, 8.976513750477e-03, -1.060334011186e-03, 6.846238436472e-05, -2.242955329604e-06, 2.890437688072e-08,],
    [1.425332391510e+01, -3.594347160760e-02, -2.014729121556e-02, 1.039773615730e-02, -1.771792153042e-03, 1.237467264294e-04, -3.130184159149e-06, -3.051994601527e-08, 1.888148175469e-09,],
    [-6.632235026785e+00, 9.255558353174e-02, -5.580210154625e-03, -5.902218748238e-03, 1.295609806553e-03, -1.056721622588e-04, 4.646310029498e-06, -1.479612391848e-07, 2.852251258320e-09,],
    [2.059544135448e+00, -7.562462086943e-02, 1.519595967433e-02, 5.803498098354e-04, -3.527285012725e-04, 3.201533740322e-05, -1.835196889733e-06, 9.474014343303e-08, -2.342505583774e-09,],
    [-4.425370331410e-01, 2.882634019199e-02, -7.285771485050e-03, 4.643389885987e-04, 1.145700685235e-06, 8.493662724988e-07, -1.001032516512e-08, -1.476839184318e-08, 6.047700368169e-10,],
    [6.309381861496e-02, -5.788686535780e-03, 1.507382955250e-03, -1.201550548662e-04, 6.574487543511e-06, -9.678782818849e-07, 5.176265845225e-08, 1.291551676860e-09, -9.685157340473e-11,],
    [-5.620091829261e-03, 6.329105568040e-04, -1.527777697951e-04, 8.270124691336e-06, 3.224101773605e-08, 4.377402649057e-08, -2.622921686955e-09, -2.259663431436e-10, 1.161438990709e-11,],
    [2.812016578355e-04, -3.564132950345e-05, 7.222726811078e-06, 1.433018694347e-07, -1.097431215601e-07, 7.789031791949e-09, -4.197728680251e-10, 3.032260338723e-11, -8.911076930014e-13,],
    [-6.011143453374e-06, 8.089651265488e-07, -1.186212683668e-07, -2.381080756307e-08, 6.271173694534e-09, -5.483010244930e-10, 3.064611702159e-11, -1.355903284487e-12, 2.935080031599e-14,],
];

#[rustfmt::skip]
const RECOMBINATION: [[f64; 9]; 9] = [
    [-2.858858570847e+01, 2.068671746773e-02, -7.868331504755e-03, 3.843362133859e-03, -7.411492158905e-04, 9.273687892997e-05, -7.063529824805e-06, 3.026539277057e-07, -5.373940838104e-09,],
    [-7.676413320499e-01, 1.278006032590e-02, -1.870326896978e-02, 3.828555048890e-03, -3.627770385335e-04, 4.401007253801e-07, 1.932701779173e-06, -1.176872895577e-07, 2.215851843121e-09,],
    [2.823851790251e-03, -1.907812518731e-03, 1.121251125171e-02, -3.711328186517e-03, 6.617485083301e-04, -6.860774445002e-05, 4.508046989099e-06, -1.723423509284e-07, 2.805361431741e-09,],
    [-1.062884273731e-02, -1.010719783828e-02, 4.208412930611e-03, -1.005744410540e-03, 1.013652422369e-04, -2.044691594727e-06, -4.431181498017e-07, 3.457903389784e-08, -7.374639775683e-10,],
    [1.582701550903e-03, 2.794099401979e-03, -2.024796037098e-03, 6.250304936976e-04, -9.224891301052e-05, 7.546853961575e-06, -3.682709551169e-07, 1.035928615391e-08, -1.325312585168e-10,],
    [-1.938012790522e-04, 2.148453735781e-04, 3.393285358049e-05, -3.746423753955e-05, 7.509176112468e-06, -8.688365258514e-07, 7.144767938783e-08, -3.367897014044e-09, 6.250111099227e-11,],
    [6.041794354114e-06, -1.421502819671e-04, 6.143879076080e-05, -1.232549226121e-05, 1.394562183496e-06, -6.434833988001e-08, -2.746804724917e-09, 3.564291012995e-10, -8.551708197610e-12,],
    [1.742316850715e-06, 1.595051038326e-05, -7.858419208668e-06, 1.774935420144e-06, -2.187584251561e-07, 1.327090702659e-08, -1.386720240985e-10, -1.946206688519e-11, 5.745422385081e-13,],
    [-1.384927774988e-07, -5.664673433879e-07, 2.886857762387e-07, -6.591743182569e-08, 8.008790343319e-09, -4.805837071646e-10, 6.459706573699e-12, 5.510729582791e-13, -1.680871303639e-14,],
];

#[rustfmt::skip]
const IONIZATION_ENERGY: [[f64; 9]; 9] = [
    [-2.497580168306e+01, 1.081653961822e-03, -7.358936044605e-04, 4.122398646951e-04, -1.408153300988e-04, 2.469730836220e-05, -2.212823709798e-06, 9.648139704737e-08, -1.611904413846e-09,],
    [1.004448839974e+01, -3.189474633369e-03, 2.510128351932e-03, -7.707040988954e-04, 1.031309578578e-04, -3.716939423005e-06, -4.249704742353e-07, 4.164960852522e-08, -9.893423877739e-10,],
    [-4.867952931298e+00, -5.852267850690e-03, 2.867458651322e-03, -8.328668093987e-04, 2.056134355492e-04, -3.301570807523e-05, 2.831739755462e-06, -1.164969298033e-07, 1.785440278790e-09,],
    [1.689422238067e+00, 7.744372210287e-03, -3.087364236497e-03, 4.707676288420e-04, -5.508611815406e-05, 7.305867762241e-06, -6.000115718138e-07, 2.045211951761e-08, -1.790312871690e-10,],
    [-4.103532320100e-01, -3.622291213236e-03, 1.327415215304e-03, -1.424078519508e-04, 3.307339563081e-06, 5.256679519499e-09, 7.597020291557e-10, 1.799505288362e-09, -9.280890205774e-11,],
    [6.469718387357e-02, 8.268567898126e-04, -2.830939623802e-04, 2.411848024960e-05, 5.707984861100e-07, -1.016945693300e-07, 3.517154874443e-09, -4.453195673947e-10, 2.002478264932e-11,],
    [-6.215861314764e-03, -9.836595524255e-05, 3.017296919092e-05, -1.474253805845e-06, -2.397868837417e-07, 1.518743025531e-08, 4.149084521319e-10, -6.803200444549e-12, -1.151855939531e-12,],
    [3.289809895460e-04, 5.845697922558e-06, -1.479323780613e-06, -4.633029022577e-08, 3.337390374041e-08, -1.770252084837e-09, -5.289806153651e-11, 3.864394776250e-12, -8.694978774411e-15,],
    [-7.335808238917e-06, -1.367574486885e-07, 2.423236476442e-08, 5.733871119707e-09, -1.512777532459e-09, 8.733801272834e-11, 7.196798841269e-13, -1.441033650378e-13, 1.734769090475e-15,],
];

#[rustfmt::skip]
const RECOMBINATION_RADIATION: [[f64; 9]; 9] = [
    [-2.592450349909e+01, 1.222097271874e-02, 4.278499401907e-05, 1.943967743593e-03, -7.123474602102e-04, 1.303523395892e-04, -1.186560752561e-05, 5.334455630031e-07, -9.349857887253e-09,],
    [-7.290670236493e-01, -1.540323930666e-02, -3.406093779190e-03, 1.532243431817e-03, -4.658423772784e-04, 5.972448753445e-05, -4.070843294052e-06, 1.378709880644e-07, -1.818079729166e-09,],
    [2.363925869096e-02, 1.164453346305e-02, -5.845209334594e-03, 2.854145868307e-03, -5.077485291132e-04, 4.211106637742e-05, -1.251436618314e-06, -1.626555745259e-08, 1.073458810743e-09,],
    [3.645333930947e-03, -1.005820792983e-03, 6.956352274249e-04, -9.305056373739e-04, 2.584896294384e-04, -3.294643898894e-05, 2.112924018518e-06, -6.544682842175e-08, 7.810293075700e-10,],
    [1.594184648757e-03, -1.582238007548e-05, 4.073695619272e-04, -9.379169243859e-05, 1.490890502214e-06, 2.245292872209e-06, -3.150901014513e-07, 1.631965635818e-08, -2.984093025695e-10,],
    [-1.216668033378e-03, -3.503070140126e-04, 1.043500296633e-04, 9.536162767321e-06, -6.908681884097e-06, 8.232019008169e-07, -2.905331051259e-08, -3.169038517749e-10, 2.442765766167e-11,],
    [2.376115895241e-04, 1.172709777146e-04, -6.695182045674e-05, 1.188184006210e-05, -4.381514364966e-07, -6.936267173079e-08, 6.592249255001e-09, -1.778887958831e-10, 1.160762106747e-12,],
    [-1.930977636766e-05, -1.318401491304e-05, 8.848025453481e-06, -2.072370711390e-06, 2.055919993599e-07, -7.489632654212e-09, -7.073797030749e-11, 1.047087505147e-11, -1.877446271350e-13,],
    [5.599257775146e-07, 4.977823319311e-07, -3.615013823092e-07, 9.466989306497e-08, -1.146485227699e-08, 6.772338917155e-10, -1.776496344763e-11, 7.199195061382e-14, 3.929300283002e-15,],
];

const PROTON_KG: f64 = 1.67262192595e-27;
const EV_J: f64 = 1.602176634e-19;

/// H.1 3.1.8 total resonant CX cross section, in m^2.
/// Argument is proton LAB energy against stationary H, not COM energy.
/// Below/above the fit use AMJUEL's supplied al/ar logarithmic asymptotes.
pub fn charge_exchange_cross_section(lab_ev: f64) -> Result<f64, &'static str> {
    if !lab_ev.is_finite() || lab_ev <= 0.0 {
        return Err("CX requires positive finite LAB energy");
    }
    let x = lab_ev.ln();
    let a: &[f64] = if lab_ev < 0.1 {
        &[-3.294589355000e1, -1.713112000000e-1, 0.0]
    } else if lab_ev > 5e5 {
        &[-5.787734011000e1, 7.671416829000, -5.208376804000e-1]
    } else {
        &[
            -3.274123792568e1,
            -8.916456579806e-2,
            -3.016990732025e-2,
            9.205482406462e-3,
            2.400266568315e-3,
            -1.927122311323e-3,
            3.654750340106e-4,
            -2.788866460622e-5,
            7.422296363524e-7,
        ]
    };
    Ok(a.iter().rev().fold(0.0, |v, c| v * x + c).exp() * 1e-4)
}

// Relative Maxwellian for equal reference proton masses: component variance
// e*(Ti+Ts)/mp = e*T/mu at Ti=Ts=T, mu=mp/2. With u=g/v0,
// v0=sqrt(2e*(Ti+Ts)/mp), LAB energy=mp*g^2/(2e)=(Ti+Ts)*u^2.
// Thus Eq23 becomes 8*v0/(3*sqrt(pi))*integral sigma(Tsum*u^2)u^5 exp(-u^2)du.
fn cx_integral(t_sum_ev: f64, intervals: usize, sigma: impl Fn(f64) -> f64) -> f64 {
    let h = 12.0 / intervals as f64;
    let mut sum = 0.0;
    for i in 1..intervals {
        let u = i as f64 * h;
        let weight = if i % 2 == 0 { 2.0 } else { 4.0 };
        sum += weight * sigma(t_sum_ev * u * u) * u.powi(5) * (-u * u).exp();
    }
    let endpoint = sigma(t_sum_ev * 144.0) * 12.0_f64.powi(5) * (-144.0_f64).exp();
    (sum + endpoint) * h / 3.0
}

/// Paper Eq23 k_eff(Ti+Ts), m^3/s. A g^3 transport moment, not <sigma*g>.
/// AMJUEL reference proton LAB cross section is integrated first; isotope
/// scaling is applied separately in charge_exchange_frequency (paper Eq24).
pub fn charge_exchange_transport(t_sum_ev: f64) -> Result<f64, &'static str> {
    if !t_sum_ev.is_finite() || t_sum_ev <= 0.0 {
        return Err("CX requires positive finite Ti+Ts");
    }
    let v0 = (2.0 * EV_J / PROTON_KG * t_sum_ev).sqrt();
    if !v0.is_finite() || !(t_sum_ev * 144.0).is_finite()
        || t_sum_ev * (12.0_f64 / 4096.0).powi(2) == 0.0 {
        return Err("unrepresentable CX quadrature energy");
    }
    Ok(8.0 * v0 / (3.0 * std::f64::consts::PI.sqrt())
        * cx_integral(t_sum_ev, 4096, |e| {
            charge_exchange_cross_section(e).unwrap()
        }))
}

/// Paper Eq24 isotope-scaled CX frequency, s^-1, for local species density.
/// Ion momentum-transfer frequency additionally multiplies by ms/mi (Eq25).
pub fn charge_exchange_frequency(
    t_sum_ev: f64,
    neutral_m3: f64,
    ion_mass_kg: f64,
) -> Result<f64, &'static str> {
    if !neutral_m3.is_finite() || neutral_m3 < 0.0 || !ion_mass_kg.is_finite() || ion_mass_kg <= 0.0
    {
        return Err("CX requires nonnegative finite density and positive finite ion mass");
    }
    let frequency = neutral_m3 * charge_exchange_transport(t_sum_ev)? * (PROTON_KG / ion_mass_kg).sqrt();
    if !frequency.is_finite() {return Err("unrepresentable CX frequency");}
    Ok(frequency)
}

#[cfg(test)]
mod tests {
    use super::*;
    const RATES: [Rate; 4] = [
        Rate::Ionization,
        Rate::Recombination,
        Rate::IonizationEnergy,
        Rate::RecombinationRadiation,
    ];
    #[test]
    fn independent_power_sum_matches_horner() {
        for (rate, a, scale) in [
            (Rate::Ionization, IONIZATION, 1e-6),
            (Rate::Recombination, RECOMBINATION, 1e-6),
            (Rate::IonizationEnergy, IONIZATION_ENERGY, 1.602176634e-25),
            (
                Rate::RecombinationRadiation,
                RECOMBINATION_RADIATION,
                1.602176634e-25,
            ),
        ] {
            for te in [0.1_f64, 0.25, 1.0, 10.0, 2e4] {
                for ne in [1e14_f64, 1e18, 1e22] {
                    let (x, y) = (te.ln(), (ne / 1e14).ln());
                    let mut log_rate = 0.0;
                    for (i, row) in a.iter().enumerate() {
                        for (j, c) in row.iter().enumerate() {
                            log_rate += c * x.powi(i as i32) * y.powi(j as i32);
                        }
                    }
                    let expected = log_rate.exp() * scale;
                    let actual = evaluate(rate, te, ne).unwrap();
                    assert!((actual / expected - 1.0).abs() < 1e-8);
                }
            }
        }
    }
    #[test]
    fn source_origin_and_units() {
        for (rate, origin, scale) in [
            (Rate::Ionization, -3.248025330340e1_f64, 1e-6),
            (Rate::Recombination, -2.858858570847e1, 1e-6),
            (Rate::IonizationEnergy, -2.497580168306e1, 1.602176634e-25),
            (
                Rate::RecombinationRadiation,
                -2.592450349909e1,
                1.602176634e-25,
            ),
        ] {
            assert_eq!(evaluate(rate, 1.0, 1e14).unwrap(), origin.exp() * scale);
        }
    }
    #[test]
    fn clamp_and_domain() {
        for rate in RATES {
            assert_eq!(evaluate(rate, 0.01, 1e10), evaluate(rate, 0.1, 1e14));
            assert_eq!(evaluate(rate, 1e6, 1e25), evaluate(rate, 2e4, 1e22));
            for bad in [0.0, -1.0, f64::NAN, f64::INFINITY] {
                assert!(evaluate(rate, bad, 1e18).is_err());
                assert!(evaluate(rate, 1.0, bad).is_err());
            }
        }
    }

    #[test]
    fn cx_constant_sigma_maxwell_moment() {
        for t in [0.01_f64, 0.1, 1.0, 10.0] {
            let sigma = 2e-19;
            let v0 = (2.0 * EV_J / PROTON_KG * t).sqrt();
            let numerical =
                8.0 * v0 / (3.0 * std::f64::consts::PI.sqrt()) * cx_integral(t, 4096, |_| sigma);
            // <g^3>=4*v0^3/sqrt(pi), giving k_eff=8*v0*sigma/(3sqrt(pi)).
            let exact = 8.0 * v0 * sigma / (3.0 * std::f64::consts::PI.sqrt());
            assert!((numerical / exact - 1.0).abs() < 1e-11);
        }
    }
    #[test]
    fn cx_refinement_source_and_isotope_scaling() {
        assert!(
            (charge_exchange_cross_section(0.1).unwrap() / 7.296111150006803e-19 - 1.0).abs()
                < 1e-13
        );
        assert_eq!(
            charge_exchange_cross_section(1.0).unwrap(),
            (-3.274123792568e1_f64).exp() * 1e-4
        );
        for t in [0.01_f64, 0.051704, 0.1, 1.0, 10.0, 100.0, 2e4] {
            let quadrature = |n| cx_integral(t, n, |e| charge_exchange_cross_section(e).unwrap());
            assert!((quadrature(4096) / quadrature(8192) - 1.0).abs() < 2e-6);
            let reference = charge_exchange_transport(t).unwrap() * 1e20;
            assert_eq!(
                charge_exchange_frequency(t, 1e20, PROTON_KG).unwrap(),
                reference
            );
            assert!(
                (charge_exchange_frequency(t, 1e20, 2.0 * PROTON_KG).unwrap() / reference
                    - 1.0 / 2.0_f64.sqrt())
                .abs()
                    < 1e-14
            );
        }
        assert!(charge_exchange_cross_section(0.0).is_err());
        assert!(charge_exchange_transport(f64::NAN).is_err());
        assert!(charge_exchange_frequency(1.0, -1.0, PROTON_KG).is_err());
    }
}

#[cfg(test)]
mod numeric_domain_tests {
    use super::*;
    #[test]
    fn extreme_inputs_return_errors_instead_of_panicking() {
        assert!(charge_exchange_transport(f64::MAX).is_err());
        assert!(charge_exchange_transport(f64::from_bits(1)).is_err());
        assert!(charge_exchange_frequency(1.,f64::MAX,f64::MIN_POSITIVE).is_err());
    }
}
