//! Local, quasineutral, singly charged drift closure in the neutral-gas frame.
//! Cao & Acciarri, https://arxiv.org/html/2611.37058v1, Eqs. (2)–(20).
//! Collision frequencies are externally qualified momentum-transfer inputs, not rate fits.
pub const ELECTRON_MASS_KG: f64 = 9.109_383_713_9e-31;
pub const ELEMENTARY_CHARGE_C: f64 = 1.602_176_634e-19;

#[derive(Clone, Copy, Debug)]
pub struct Input {
    pub electron_density_m3: f64,
    pub ion_mass_kg: f64,
    /// Signed axial field; components throughout are (r, theta, z).
    pub magnetic_field_t: f64,
    pub nu_en_s: f64,
    pub nu_in_s: f64,
    pub nu_ei_s: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Conductivity {
    /// J_r = pedersen E'_r - hall E'_theta; J_theta = hall E'_r + pedersen E'_theta.
    pub pedersen: f64,
    pub hall: f64,
    pub parallel: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Dissipation {
    pub electron_neutral_w_m3: f64,
    pub ion_neutral_w_m3: f64,
    /// Relative-drift friction, counted once, not once per species.
    pub electron_ion_w_m3: f64,
    pub total_w_m3: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Response {
    pub conductivity: Conductivity,
    pub electron_drift_m_s: [f64; 3],
    pub ion_drift_m_s: [f64; 3],
    pub electron_current_a_m2: [f64; 3],
    pub ion_current_a_m2: [f64; 3],
    pub total_current_a_m2: [f64; 3],
    /// Species electrical work J_j dot E', as in Eq. (20).
    pub q_omega_e_w_m3: f64,
    pub q_omega_i_w_m3: f64,
    pub q_omega_total_w_m3: f64,
    pub dissipation: Dissipation,
    pub lorentz_force_n_m3: [f64; 3],
    pub relative_momentum_residual: f64,
}
fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    (0..3).map(|k| a[k] * b[k]).sum()
}
fn scale(a: [f64; 3], s: f64) -> [f64; 3] {
    a.map(|x| x * s)
}
fn sub(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    std::array::from_fn(|k| a[k] - b[k])
}

// Row scaling and partial pivoting; exact zero pivots reject a singular balance.
fn solve<const N: usize>(mut a: [[f64; N]; N], mut b: [f64; N]) -> Result<[f64; N], &'static str> {
    for i in 0..N {
        let s = a[i].iter().map(|x| x.abs()).fold(0.0, f64::max);
        if s == 0.0 || !s.is_finite() {
            return Err("singular or unrepresentable momentum balance");
        }
        for x in &mut a[i] {
            *x /= s;
        }
        b[i] /= s;
    }
    for k in 0..N {
        let p = (k..N)
            .max_by(|&i, &j| a[i][k].abs().total_cmp(&a[j][k].abs()))
            .unwrap();
        a.swap(k, p);
        b.swap(k, p);
        if a[k][k] == 0.0 {
            return Err("singular momentum balance");
        }
        for i in k + 1..N {
            let f = a[i][k] / a[k][k];
            for j in k..N {
                a[i][j] -= f * a[k][j];
            }
            b[i] -= f * b[k];
        }
    }
    let mut x = [0.0; N];
    for i in (0..N).rev() {
        x[i] = (b[i] - (i + 1..N).map(|j| a[i][j] * x[j]).sum::<f64>()) / a[i][i];
    }
    if x.iter().any(|x| !x.is_finite()) {
        return Err("unrepresentable drift");
    }
    Ok(x)
}
impl Input {
    pub fn nu_ie_s(&self) -> f64 {
        ELECTRON_MASS_KG / self.ion_mass_kg * self.nu_ei_s
    }
    fn drifts(&self, e: [f64; 3]) -> Result<([f64; 3], [f64; 3]), &'static str> {
        let q = ELEMENTARY_CHARGE_C;
        let me = ELECTRON_MASS_KG;
        let mi = self.ion_mass_kg;
        let (en, inn, ei, ie) = (self.nu_en_s, self.nu_in_s, self.nu_ei_s, self.nu_ie_s());
        let b = self.magnetic_field_t;
        if en == 0.0 && inn == 0.0 {
            // No neutral anchor: choose zero mass-weighted parallel mean velocity.
            // At B=0 that gauge applies in every direction. At B!=0 both species
            // share E' cross B/B² transversely, so there is no transverse current.
            let relative = q / (me * ei);
            let mut we = scale(e, -relative * mi / (me + mi));
            let mut wi = scale(e, relative * me / (me + mi));
            if b != 0.0 {
                for w in [&mut we, &mut wi] {
                    w[0] = e[1] / b;
                    w[1] = -e[0] / b;
                }
            }
            return Ok((we, wi));
        }
        let oe = q * b / me;
        let oi = q * b / mi;
        let x = solve(
            [
                [en + ei, oe, -ei, 0.0],
                [-oe, en + ei, 0.0, -ei],
                [-ie, 0.0, inn + ie, -oi],
                [0.0, -ie, oi, inn + ie],
            ],
            [-q / me * e[0], -q / me * e[1], q / mi * e[0], q / mi * e[1]],
        )?;
        // Sum-force balance anchors the parallel common drift. The determinant
        // is expanded into positive terms rather than subtracting ei*ie.
        let d = en * inn + en * ie + ei * inn;
        if d == 0.0 || !d.is_finite() {
            return Err("no unique parallel drift");
        }
        Ok((
            [x[0], x[1], -q / me * inn / d * e[2]],
            [x[2], x[3], q / mi * en / d * e[2]],
        ))
    }
    pub fn evaluate(&self, e_prime_v_m: [f64; 3]) -> Result<Response, &'static str> {
        let vals = [
            self.electron_density_m3,
            self.ion_mass_kg,
            self.magnetic_field_t,
            self.nu_en_s,
            self.nu_in_s,
            self.nu_ei_s,
        ];
        if vals
            .iter()
            .chain(e_prime_v_m.iter())
            .any(|x| !x.is_finite())
            || self.electron_density_m3 <= 0.0
            || self.ion_mass_kg <= 0.0
            || self.nu_en_s < 0.0
            || self.nu_in_s < 0.0
            || self.nu_ei_s < 0.0
        {
            return Err(
                "finite positive density/mass and nonnegative collision frequencies required",
            );
        }
        if self.nu_en_s == 0.0 && self.nu_in_s == 0.0 && self.nu_ei_s == 0.0 {
            return Err("collisionless parallel balance has no unique solution");
        }
        let n = self.electron_density_m3;
        let q = ELEMENTARY_CHARGE_C;
        let me = ELECTRON_MASS_KG;
        // Expand the determinant before evaluating: charged-species coupling
        // cancels exactly from its imaginary part. This avoids subtracting two
        // nearly equal common E cross B drifts to obtain a small total current.
        let en = self.nu_en_s;
        let inn = self.nu_in_s;
        let ei = self.nu_ei_s;
        let ie = self.nu_ie_s();
        let oe = q * self.magnetic_field_t / me;
        let oi = q * self.magnetic_field_t / self.ion_mass_kg;
        let d = en * inn + en * ie + ei * inn;
        let numerator = n * q * q * (en / self.ion_mass_kg + inn / me);
        let conductivity = if en == 0.0 && inn == 0.0 {
            let parallel = n * q * q / (me * ei);
            Conductivity {
                pedersen: if self.magnetic_field_t == 0.0 {
                    parallel
                } else {
                    0.0
                },
                hall: 0.0,
                parallel,
            }
        } else {
            let real = d + oe * oi;
            let imag = en * oi - inn * oe;
            let magnitude = real.hypot(imag);
            Conductivity {
                pedersen: (numerator / magnitude) * (real / magnitude),
                hall: -(numerator / magnitude) * (imag / magnitude),
                parallel: numerator / d,
            }
        };
        let (we, wi) = self.drifts(e_prime_v_m)?;
        let je = scale(we, -n * q);
        let ji = scale(wi, n * q);
        let j = [
            conductivity.pedersen * e_prime_v_m[0] - conductivity.hall * e_prime_v_m[1],
            conductivity.hall * e_prime_v_m[0] + conductivity.pedersen * e_prime_v_m[1],
            conductivity.parallel * e_prime_v_m[2],
        ];
        let relative = sub(we, wi);
        let den = n * me * self.nu_en_s * dot(we, we);
        let din = n * self.ion_mass_kg * self.nu_in_s * dot(wi, wi);
        let dei = n * me * self.nu_ei_s * dot(relative, relative);
        let mut residual: f64 = 0.0;
        for (w, other, m, sign, neutral, cross) in [
            (we, wi, me, -1.0, self.nu_en_s, self.nu_ei_s),
            (wi, we, self.ion_mass_kg, 1.0, self.nu_in_s, self.nu_ie_s()),
        ] {
            let wxb = [
                w[1] * self.magnetic_field_t,
                -w[0] * self.magnetic_field_t,
                0.0,
            ];
            for k in 0..3 {
                let terms = [
                    sign * q * e_prime_v_m[k],
                    sign * q * wxb[k],
                    -m * neutral * w[k],
                    -m * cross * (w[k] - other[k]),
                ];
                let s: f64 = terms.iter().map(|x| x.abs()).sum();
                if s > 0.0 {
                    residual = residual.max(terms.iter().sum::<f64>().abs() / s);
                }
            }
        }
        let qe = dot(je, e_prime_v_m);
        let qi = dot(ji, e_prime_v_m);
        let result = Response {
            conductivity,
            electron_drift_m_s: we,
            ion_drift_m_s: wi,
            electron_current_a_m2: je,
            ion_current_a_m2: ji,
            total_current_a_m2: j,
            q_omega_e_w_m3: qe,
            q_omega_i_w_m3: qi,
            q_omega_total_w_m3: dot(j, e_prime_v_m),
            dissipation: Dissipation {
                electron_neutral_w_m3: den,
                ion_neutral_w_m3: din,
                electron_ion_w_m3: dei,
                total_w_m3: den + din + dei,
            },
            lorentz_force_n_m3: [
                j[1] * self.magnetic_field_t,
                -j[0] * self.magnetic_field_t,
                0.0,
            ],
            relative_momentum_residual: residual,
        };
        if [
            conductivity.pedersen,
            conductivity.hall,
            conductivity.parallel,
            qe,
            qi,
            den,
            din,
            dei,
            residual,
        ]
        .iter()
        .chain(j.iter())
        .chain(result.lorentz_force_n_m3.iter())
        .any(|x| !x.is_finite())
            || !result.q_omega_total_w_m3.is_finite()
            || !result.dissipation.total_w_m3.is_finite()
        {
            return Err("unrepresentable closure result");
        }
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn input() -> Input {
        Input {
            electron_density_m3: 1e19,
            ion_mass_kg: 1.67262192595e-27,
            magnetic_field_t: 0.5,
            nu_en_s: 2e8,
            nu_in_s: 2e7,
            nu_ei_s: 3e7,
        }
    }
    fn near(a: f64, b: f64) {
        assert!(
            (a - b).abs() <= 2e-9 * a.abs().max(b.abs()).max(1e-25),
            "{a} != {b}"
        );
    }
    #[test]
    fn independent_unmagnetized_mobility() {
        let p = Input {
            magnetic_field_t: 0.0,
            nu_ei_s: 0.0,
            ..input()
        };
        let e = [3.0, -2.0, 5.0];
        let r = p.evaluate(e).unwrap();
        for k in 0..3 {
            near(
                r.electron_drift_m_s[k],
                -ELEMENTARY_CHARGE_C * e[k] / (ELECTRON_MASS_KG * p.nu_en_s),
            );
            near(
                r.ion_drift_m_s[k],
                ELEMENTARY_CHARGE_C * e[k] / (p.ion_mass_kg * p.nu_in_s),
            );
        }
        near(r.conductivity.pedersen, r.conductivity.parallel);
        near(r.conductivity.hall, 0.0);
    }
    #[test]
    fn independent_weakly_ionized_species_and_hall_sign() {
        let p = Input {
            nu_ei_s: 0.0,
            ..input()
        };
        let r = p.evaluate([1.0, 0.0, 0.0]).unwrap();
        let mut expected = [0.0; 2];
        for (m, nu, sign, j) in [
            (ELECTRON_MASS_KG, p.nu_en_s, -1.0, r.electron_current_a_m2),
            (p.ion_mass_kg, p.nu_in_s, 1.0, r.ion_current_a_m2),
        ] {
            let beta = ELEMENTARY_CHARGE_C * p.magnetic_field_t / (m * nu);
            let sigma = p.electron_density_m3 * ELEMENTARY_CHARGE_C.powi(2) / (m * nu);
            let jp = sigma / (1.0 + beta * beta);
            let jh = -sign * jp * beta;
            near(j[0], jp);
            near(j[1], jh);
            expected[0] += jp;
            expected[1] += jh;
        }
        near(r.conductivity.pedersen, expected[0]);
        near(r.conductivity.hall, expected[1]);
        assert!(r.electron_current_a_m2[1] > 0.0);
        assert!(r.ion_current_a_m2[1] < 0.0);
        let reversed = Input {
            magnetic_field_t: -p.magnetic_field_t,
            ..p
        }
        .evaluate([1.0, 0.0, 0.0])
        .unwrap();
        near(reversed.conductivity.hall, -r.conductivity.hall);
    }
    #[test]
    fn fully_ionized_spitzer_and_common_exb() {
        for b in [0.0, 0.5, -0.5] {
            let p = Input {
                nu_en_s: 0.0,
                nu_in_s: 0.0,
                magnetic_field_t: b,
                ..input()
            };
            let r = p.evaluate([3.0, -4.0, 5.0]).unwrap();
            near(
                r.conductivity.parallel,
                p.electron_density_m3 * ELEMENTARY_CHARGE_C.powi(2)
                    / (ELECTRON_MASS_KG * p.nu_ei_s),
            );
            if b != 0.0 {
                near(r.conductivity.pedersen, 0.0);
                near(r.conductivity.hall, 0.0);
                for w in [r.electron_drift_m_s, r.ion_drift_m_s] {
                    near(w[0], -4.0 / b);
                    near(w[1], -3.0 / b);
                }
            } else {
                near(r.conductivity.pedersen, r.conductivity.parallel);
            }
            near(r.dissipation.total_w_m3, r.q_omega_total_w_m3);
            assert!(r.relative_momentum_residual < 1e-14);
        }
    }
    #[test]
    fn coupled_energy_momentum_reciprocity_and_torque() {
        for en in [0.0, 1e3, 2e8] {
            for inn in [0.0, 1e3, 2e7] {
                for b in [-0.5, 0.0, 0.5] {
                    let p = Input {
                        nu_en_s: en,
                        nu_in_s: inn,
                        magnetic_field_t: b,
                        ..input()
                    };
                    near(p.ion_mass_kg * p.nu_ie_s(), ELECTRON_MASS_KG * p.nu_ei_s);
                    let e = [-30.0, 2.0, 5.0];
                    let r = p.evaluate(e).unwrap();
                    near(r.q_omega_total_w_m3, r.dissipation.total_w_m3);
                    near(r.q_omega_e_w_m3 + r.q_omega_i_w_m3, r.q_omega_total_w_m3);
                    assert!(r.dissipation.total_w_m3 >= 0.0);
                    assert!(r.relative_momentum_residual < 1e-11, "{:?}", r);
                    for k in 0..3 {
                        let drag = p.electron_density_m3
                            * (ELECTRON_MASS_KG * en * r.electron_drift_m_s[k]
                                + p.ion_mass_kg * inn * r.ion_drift_m_s[k]);
                        let force = r.lorentz_force_n_m3[k];
                        assert!(
                            (drag - force).abs()
                                < 1e-10
                                    * r.lorentz_force_n_m3
                                        .iter()
                                        .map(|x| x.abs())
                                        .fold(1.0, f64::max)
                        );
                    }
                    let j = r.total_current_a_m2;
                    near(
                        j[0],
                        r.conductivity.pedersen * e[0] - r.conductivity.hall * e[1],
                    );
                    near(
                        j[1],
                        r.conductivity.hall * e[0] + r.conductivity.pedersen * e[1],
                    );
                    near(j[2], r.conductivity.parallel * e[2]);
                }
            }
        }
        let r = input().evaluate([-30.0, 0.0, 0.0]).unwrap();
        assert!(r.total_current_a_m2[0] < 0.0 && r.lorentz_force_n_m3[1] > 0.0);
    }
    #[test]
    fn domain_and_collisionless_rejections() {
        for p in [
            Input {
                nu_en_s: -1.0,
                ..input()
            },
            Input {
                electron_density_m3: 0.0,
                ..input()
            },
            Input {
                ion_mass_kg: f64::NAN,
                ..input()
            },
            Input {
                nu_en_s: 0.0,
                nu_in_s: 0.0,
                nu_ei_s: 0.0,
                ..input()
            },
        ] {
            assert!(p.evaluate([0.0; 3]).is_err());
        }
        assert!(input().evaluate([f64::INFINITY, 0.0, 0.0]).is_err());
    }
}
