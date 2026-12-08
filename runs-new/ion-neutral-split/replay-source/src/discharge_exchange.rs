//! Local two-neutral-species exchange, not a spatial species-flow solver.
//! Cao–Acciarri Eqs. (37)–(39), numerical method Section IV:
//! https://arxiv.org/html/2611.37058v1#S3.SS7
//! K and G are frozen during each step, supplied directly or evaluated from Bruno
//! H-H transport fits for a hydrogen-isotope pair by `Input::from_bruno`.
//! Thermal force (Eq. 40) is omitted: no temperature gradient or external work
//! enters this isolated exchange block. Both populations must be positive.

#[derive(Clone, Copy, Debug)]
pub struct Species {
    pub number_density_m3: f64,
    pub mass_kg: f64,
    pub velocity_m_s: [f64; 3],
    /// k_B T in joules per particle; internal energy density is 3 n k_B T / 2.
    pub thermal_energy_j: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Input {
    pub species: [Species; 2],
    /// Symmetric pair friction K: force density on species 1 is K (u_2-u_1).
    pub friction_kg_m3_s: f64,
    /// G: power density into species 1 is G (k_B T_2-k_B T_1).
    /// Units m^-3 s^-1, equivalently W m^-3 J^-1; not W m^-3 K^-1.
    pub thermal_conductance_m3_s: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Exchange {
    pub species: [Species; 2],
    /// Removed relative kinetic energy, partitioned in inverse particle-mass ratio.
    pub friction_heat_j_m3: [f64; 2],
    pub kinetic_energy_removed_j_m3: f64,
    /// Signed thermal exchange after friction heating; species 2 gets its opposite.
    pub thermal_transfer_to_first_j_m3: f64,
}
fn dot(v: [f64; 3]) -> f64 {
    v.iter().map(|x| x * x).sum()
}
fn reduced(a: f64, b: f64) -> f64 {
    let lo = a.min(b);
    let hi = a.max(b);
    lo / (1. + lo / hi)
}
fn fraction(a: f64, b: f64) -> f64 {
    if a <= b {
        (a / b) / (1. + a / b)
    } else {
        1. / (1. + b / a)
    }
}
/// Backward-Euler relative-mode retention, without overflow in dt * rate.
fn retention(dt: f64, coefficient: f64, inertia: f64) -> (f64, f64) {
    if dt == 0. || coefficient == 0. {
        return (1., 0.);
    }
    // dt*K/rho may overflow even though the relaxation itself remains bounded.
    let x = if coefficient <= inertia {
        dt * (coefficient / inertia)
    } else {
        dt / (inertia / coefficient)
    };
    if x <= 1. {
        (1. / (1. + x), x / (1. + x))
    } else {
        ((1. / x) / (1. + 1. / x), 1. / (1. + 1. / x))
    }
}
impl Input {
    /// Required momentum and reduced thermal fit temperatures, in K.
    /// Validates species preconditions without evaluating collision fits.
    pub fn bruno_temperatures(species:[Species;2],mixture_temperature_k:f64)->Result<[f64;2],String> {
        Self{species,friction_kg_m3_s:0.,thermal_conductance_m3_s:0.}.advance(0.).map_err(str::to_string)?;
        let m=species.map(|s|s.mass_kg);
        let thermal_t=(fraction(m[1],m[0])*species[0].thermal_energy_j
            +fraction(m[0],m[1])*species[1].thermal_energy_j)/1.380649e-23;
        Ok([mixture_temperature_k,thermal_t])
    }
    /// Hydrogen-isotope pair coefficients from Eqs. (38)–(39). Momentum uses
    /// the caller's mixture temperature; thermal exchange independently uses
    /// (m_2 T_1 + m_1 T_2)/(m_1+m_2). Both fits require 50..=50000 K.
    /// This constructor applies H-H collision integrals to isotope masses; it
    /// does not qualify those integrals for other atomic species.
    pub fn from_bruno(species: [Species; 2], mixture_temperature_k: f64) -> Result<Self, String> {
        use crate::hydrogen::Transport;
        const KB: f64 = 1.380649e-23;
        let mut input = Self {
            species,
            friction_kg_m3_s: 0.,
            thermal_conductance_m3_s: 0.,
        };
        let [_,thermal_t]=Self::bruno_temperatures(species,mixture_temperature_k)?;
        let m = species.map(|s| s.mass_kg);
        let n = species.map(|s| s.number_density_m3);
        let momentum = Transport::at_temperature(mixture_temperature_k)?;
        let thermal = Transport::at_temperature(thermal_t)?;
        let mu = reduced(m[0], m[1]);
        let frequency = |q11: f64, t: f64| {
            (4. / 3.)
                * fraction(m[1], m[0])
                * n[1]
                * q11
                * (8. * KB * t / (std::f64::consts::PI * mu)).sqrt()
        };
        let nu_m = frequency(momentum.q11, mixture_temperature_k);
        let nu_t = frequency(thermal.q11, thermal_t);
        input.friction_kg_m3_s = m[0] * n[0] * nu_m;
        input.thermal_conductance_m3_s = 3. * fraction(m[0], m[1]) * n[0] * nu_t;
        input.advance(0.).map_err(str::to_string)?;
        Ok(input)
    }
    /// Implicit momentum solve, exact discrete kinetic-energy recovery, then
    /// implicit thermal solve. This is first-order in time, unconditionally
    /// dissipative, and approaches common velocity/temperature in the stiff limit.
    /// Returning all lost discrete kinetic energy also recovers the numerical
    /// damping of backward Euler, as specified in the paper's Section IV.
    pub fn advance(&self, dt_s: f64) -> Result<Exchange, &'static str> {
        if !dt_s.is_finite()
            || dt_s < 0.
            || !self.friction_kg_m3_s.is_finite()
            || self.friction_kg_m3_s < 0.
            || !self.thermal_conductance_m3_s.is_finite()
            || self.thermal_conductance_m3_s < 0.
        {
            return Err("finite nonnegative timestep and pair coefficients required");
        }
        for s in self.species {
            if [s.number_density_m3, s.mass_kg, s.thermal_energy_j]
                .iter()
                .any(|x| !x.is_finite() || *x <= 0.)
                || s.velocity_m_s.iter().any(|x| !x.is_finite())
            {
                return Err(
                    "both species require positive finite density, mass and kBT, and finite velocity",
                );
            }
        }
        let mut species = self.species;
        let rho = species.map(|s| s.number_density_m3 * s.mass_kg);
        let capacity = species.map(|s| 1.5 * s.number_density_m3);
        if rho
            .iter()
            .chain(capacity.iter())
            .any(|x| !x.is_finite() || *x <= 0.)
        {
            return Err("unrepresentable mass density or thermal capacity");
        }
        if dt_s == 0. || (self.friction_kg_m3_s == 0. && self.thermal_conductance_m3_s == 0.) {
            return Ok(Exchange {
                species,
                friction_heat_j_m3: [0.; 2],
                kinetic_energy_removed_j_m3: 0.,
                thermal_transfer_to_first_j_m3: 0.,
            });
        }
        let (keep, remove) = retention(dt_s, self.friction_kg_m3_s, reduced(rho[0], rho[1]));
        let relative =
            std::array::from_fn(|k| species[0].velocity_m_s[k] - species[1].velocity_m_s[k]);
        let share_first = fraction(rho[1], rho[0]);
        let share_second = fraction(rho[0], rho[1]);
        for k in 0..3 {
            let a = species[0].velocity_m_s[k];
            let b = species[1].velocity_m_s[k];
            if keep >= 0.5 {
                species[0].velocity_m_s[k] = a - remove * share_first * relative[k];
                species[1].velocity_m_s[k] = b + remove * share_second * relative[k];
            } else {
                let mean = share_second * a + share_first * b;
                species[0].velocity_m_s[k] = mean + keep * share_first * relative[k];
                species[1].velocity_m_s[k] = mean - keep * share_second * relative[k];
            }
        }
        // 1-keep² = remove*(1+keep) retains accuracy for small timesteps.
        let lost = 0.5 * reduced(rho[0], rho[1]) * dot(relative) * remove * (1. + keep);
        let heat_share = fraction(species[1].mass_kg, species[0].mass_kg);
        let heat = [
            lost * heat_share,
            lost * fraction(species[0].mass_kg, species[1].mass_kg),
        ];
        let heated = [
            species[0].thermal_energy_j + heat[0] / capacity[0],
            species[1].thermal_energy_j + heat[1] / capacity[1],
        ];
        let (keep_t, remove_t) = retention(
            dt_s,
            self.thermal_conductance_m3_s,
            reduced(capacity[0], capacity[1]),
        );
        let thermal_share = fraction(capacity[1], capacity[0]);
        let thermal_second = fraction(capacity[0], capacity[1]);
        let difference = heated[0] - heated[1];
        if keep_t >= 0.5 {
            species[0].thermal_energy_j = heated[0] - remove_t * thermal_share * difference;
            species[1].thermal_energy_j = heated[1] + remove_t * thermal_second * difference;
        } else {
            let mean = thermal_second * heated[0] + thermal_share * heated[1];
            species[0].thermal_energy_j = mean + keep_t * thermal_share * difference;
            species[1].thermal_energy_j = mean - keep_t * thermal_second * difference;
        }
        let transfer = -reduced(capacity[0], capacity[1]) * remove_t * difference;
        if !lost.is_finite()
            || !transfer.is_finite()
            || species.iter().any(|s| {
                !s.thermal_energy_j.is_finite()
                    || s.thermal_energy_j <= 0.
                    || s.velocity_m_s.iter().any(|x| !x.is_finite())
            })
        {
            return Err("unrepresentable exchange result");
        }
        Ok(Exchange {
            species,
            friction_heat_j_m3: heat,
            kinetic_energy_removed_j_m3: lost,
            thermal_transfer_to_first_j_m3: transfer,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn input() -> Input {
        Input {
            species: [
                Species {
                    number_density_m3: 2e19,
                    mass_kg: 1.67e-27,
                    velocity_m_s: [300., -800., 12.],
                    thermal_energy_j: 4e-21,
                },
                Species {
                    number_density_m3: 1e19,
                    mass_kg: 3.34e-27,
                    velocity_m_s: [-500., 200., -14.],
                    thermal_energy_j: 9e-21,
                },
            ],
            friction_kg_m3_s: 0.2,
            thermal_conductance_m3_s: 2e25,
        }
    }
    fn close(a: f64, b: f64) {
        assert!(
            (a - b).abs() < 2e-12 * a.abs().max(b.abs()).max(1e-30),
            "{a} != {b}"
        );
    }
    fn momentum(s: [Species; 2], k: usize) -> f64 {
        s.iter()
            .map(|s| s.number_density_m3 * s.mass_kg * s.velocity_m_s[k])
            .sum()
    }
    fn kinetic(s: [Species; 2]) -> f64 {
        s.iter()
            .map(|s| 0.5 * s.number_density_m3 * s.mass_kg * dot(s.velocity_m_s))
            .sum()
    }
    fn thermal(s: [Species; 2]) -> f64 {
        s.iter()
            .map(|s| 1.5 * s.number_density_m3 * s.thermal_energy_j)
            .sum()
    }
    // Entropy/kB, omitting density-dependent constants (densities remain fixed).
    fn entropy(s: [Species; 2]) -> f64 {
        s.iter()
            .map(|s| 1.5 * s.number_density_m3 * s.thermal_energy_j.ln())
            .sum()
    }
    #[test]
    fn independent_implicit_two_by_two_equations_and_energy() {
        let p = input();
        let dt = 2e-7;
        let out = p.advance(dt).unwrap();
        for k in 0..3 {
            let force = p.friction_kg_m3_s
                * (out.species[1].velocity_m_s[k] - out.species[0].velocity_m_s[k]);
            for i in 0..2 {
                let s = p.species[i];
                let momentum_change = s.number_density_m3
                    * s.mass_kg
                    * (out.species[i].velocity_m_s[k] - s.velocity_m_s[k]);
                close(momentum_change, dt * force * if i == 0 { 1. } else { -1. });
            }
            close(momentum(p.species, k), momentum(out.species, k));
        }
        let transfer = dt
            * p.thermal_conductance_m3_s
            * (out.species[1].thermal_energy_j - out.species[0].thermal_energy_j);
        close(transfer, out.thermal_transfer_to_first_j_m3);
        for i in 0..2 {
            let delta = 1.5
                * p.species[i].number_density_m3
                * (out.species[i].thermal_energy_j - p.species[i].thermal_energy_j);
            close(
                delta,
                out.friction_heat_j_m3[i] + transfer * if i == 0 { 1. } else { -1. },
            );
        }
        close(
            out.friction_heat_j_m3[0] / out.friction_heat_j_m3[1],
            p.species[1].mass_kg / p.species[0].mass_kg,
        );
        close(
            kinetic(p.species) - kinetic(out.species),
            out.kinetic_energy_removed_j_m3,
        );
        close(
            kinetic(p.species) + thermal(p.species),
            kinetic(out.species) + thermal(out.species),
        );
    }
    #[test]
    fn analytic_relaxation_and_first_order_timestep_convergence() {
        let p = Input {
            thermal_conductance_m3_s: 0.,
            ..input()
        };
        let rate = p.friction_kg_m3_s
            * (1. / (p.species[0].number_density_m3 * p.species[0].mass_kg)
                + 1. / (p.species[1].number_density_m3 * p.species[1].mass_kg));
        let total = 1. / rate;
        let initial = p.species[0].velocity_m_s[0] - p.species[1].velocity_m_s[0];
        let exact = initial * (-rate * total).exp();
        let mut errors = Vec::new();
        for steps in [16, 32, 64] {
            let dt = total / steps as f64;
            let mut state = p;
            for _ in 0..steps {
                state.species = state.advance(dt).unwrap().species;
            }
            let slip = state.species[0].velocity_m_s[0] - state.species[1].velocity_m_s[0];
            close(slip, initial / (1. + rate * dt).powi(steps));
            errors.push((slip - exact).abs());
            close(
                kinetic(p.species) + thermal(p.species),
                kinetic(state.species) + thermal(state.species),
            );
        }
        for x in errors.windows(2) {
            assert!(x[0] / x[1] > 1.9 && x[0] / x[1] < 2.1);
        }
    }
    #[test]
    fn stiff_limit_positivity_entropy_and_galilean_invariance() {
        for dt in [0., 1e-14, 1e-8, 1e-3, 1e100, 1e308] {
            let p = input();
            let out = p.advance(dt).unwrap();
            for k in 0..3 {
                close(momentum(p.species, k), momentum(out.species, k));
            }
            close(
                kinetic(p.species) + thermal(p.species),
                kinetic(out.species) + thermal(out.species),
            );
            assert!(out.kinetic_energy_removed_j_m3 >= 0.);
            assert!(entropy(out.species) >= entropy(p.species) - 1e-13 * entropy(p.species).abs());
            assert!(out.species.iter().all(|s| s.thermal_energy_j > 0.));
            let mut shifted = p;
            for s in &mut shifted.species {
                for k in 0..3 {
                    s.velocity_m_s[k] += 1e4;
                }
            }
            let shifted = shifted.advance(dt).unwrap();
            close(
                out.kinetic_energy_removed_j_m3,
                shifted.kinetic_energy_removed_j_m3,
            );
            for i in 0..2 {
                close(
                    out.species[i].thermal_energy_j,
                    shifted.species[i].thermal_energy_j,
                );
            }
            if dt > 1e90 {
                for k in 0..3 {
                    close(
                        out.species[0].velocity_m_s[k],
                        out.species[1].velocity_m_s[k],
                    );
                }
                close(
                    out.species[0].thermal_energy_j,
                    out.species[1].thermal_energy_j,
                );
                let expected = (kinetic(p.species) + thermal(p.species) - kinetic(out.species))
                    / (1.5 * (p.species[0].number_density_m3 + p.species[1].number_density_m3));
                close(out.species[0].thermal_energy_j, expected);
            }
        }
    }
    #[test]
    fn isolated_thermal_exchange_and_no_op() {
        let p = Input {
            friction_kg_m3_s: 0.,
            ..input()
        };
        let dt = 1e-6;
        let out = p.advance(dt).unwrap();
        let n = p.species.map(|s| s.number_density_m3);
        let decay =
            1. / (1. + dt * p.thermal_conductance_m3_s * (1. / (1.5 * n[0]) + 1. / (1.5 * n[1])));
        close(
            out.species[0].thermal_energy_j - out.species[1].thermal_energy_j,
            (p.species[0].thermal_energy_j - p.species[1].thermal_energy_j) * decay,
        );
        close(thermal(p.species), thermal(out.species));
        assert_eq!(out.kinetic_energy_removed_j_m3, 0.);
        for out in [
            input().advance(0.).unwrap(),
            Input {
                friction_kg_m3_s: 0.,
                thermal_conductance_m3_s: 0.,
                ..input()
            }
            .advance(1e308)
            .unwrap(),
        ] {
            for i in 0..2 {
                assert_eq!(out.species[i].velocity_m_s, input().species[i].velocity_m_s);
                assert_eq!(
                    out.species[i].thermal_energy_j,
                    input().species[i].thermal_energy_j
                );
            }
        }
    }
    #[test]
    fn unequal_populations_preserve_invariants() {
        for ratio in [1e-9, 0.03, 2., 17., 1e9] {
            let mut p = input();
            p.species[0].number_density_m3 *= ratio;
            // Positive drift prevents net-momentum cancellation from obscuring
            // the conservation comparison in the trace-population cases.
            for s in &mut p.species {
                s.velocity_m_s = s.velocity_m_s.map(|u| u + 2000.);
            }
            for dt in [1e-9, 1e-4, 1e100] {
                let out = p.advance(dt).unwrap();
                for k in 0..3 {
                    close(momentum(p.species, k), momentum(out.species, k));
                }
                close(
                    kinetic(p.species) + thermal(p.species),
                    kinetic(out.species) + thermal(out.species),
                );
                assert!(
                    entropy(out.species) >= entropy(p.species) - 1e-13 * entropy(p.species).abs()
                );
            }
        }
    }
    #[test]
    fn bruno_coefficients_reciprocity_and_distinct_temperatures() {
        const KB: f64 = 1.380649e-23;
        let mut species = input().species;
        species[0].thermal_energy_j = KB * 300.;
        species[1].thermal_energy_j = KB * 1200.;
        let p = Input::from_bruno(species, 500.).unwrap();
        let reversed = Input::from_bruno([species[1], species[0]], 500.).unwrap();
        close(p.friction_kg_m3_s, reversed.friction_kg_m3_s);
        close(
            p.thermal_conductance_m3_s,
            reversed.thermal_conductance_m3_s,
        );
        let reduced_t = 600.; // (2*300 + 1200)/3 for the H/D mass ratio.
        let q = crate::hydrogen::Transport::at_temperature(reduced_t)
            .unwrap()
            .q11;
        let m = species.map(|s| s.mass_kg);
        let n = species.map(|s| s.number_density_m3);
        let nu = (4. / 3.)
            * (m[1] / (m[0] + m[1]))
            * n[1]
            * q
            * (8. * KB * reduced_t / (std::f64::consts::PI * (m[0] * m[1] / (m[0] + m[1])))).sqrt();
        close(
            p.thermal_conductance_m3_s,
            3. * m[0] / (m[0] + m[1]) * n[0] * nu,
        );
        let at_reduced = Input::from_bruno(species, reduced_t).unwrap();
        close(
            p.thermal_conductance_m3_s,
            at_reduced.thermal_conductance_m3_s,
        );
        assert!((p.friction_kg_m3_s / at_reduced.friction_kg_m3_s - 1.).abs() > 0.01);
        for t in [49., 50001., f64::NAN] {
            assert!(Input::from_bruno(species, t).is_err());
        }
        species[0].thermal_energy_j = KB * 1.;
        species[1].thermal_energy_j = KB * 1.;
        assert!(Input::from_bruno(species, 300.).is_err());
        for t in [50., 50000.] {
            for s in &mut species {
                s.thermal_energy_j = KB * t;
            }
            assert!(Input::from_bruno(species, t).is_ok());
        }
    }
    #[test]
    fn domains_are_explicit() {
        for dt in [-1., f64::INFINITY, f64::NAN] {
            assert!(input().advance(dt).is_err());
        }
        for x in [0., -1., f64::INFINITY, f64::NAN] {
            let mut p = input();
            p.species[0].number_density_m3 = x;
            assert!(p.advance(1.).is_err());
            let mut p = input();
            p.species[1].thermal_energy_j = x;
            assert!(p.advance(1.).is_err());
        }
        let mut p = input();
        p.friction_kg_m3_s = -1.;
        assert!(p.advance(1.).is_err());
        let mut p = input();
        p.thermal_conductance_m3_s = f64::NAN;
        assert!(p.advance(1.).is_err());
    }
}
