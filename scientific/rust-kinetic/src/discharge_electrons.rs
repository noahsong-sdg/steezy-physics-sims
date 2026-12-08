//! Runtime-only Morgan atomic-H elastic momentum-transfer data reader.
//! LXCat prohibits third-party redistribution: no source table is embedded here.
//! Linear sigma(E) between source nodes; integrates only the tabulated support.
use std::path::Path;
const EV_J: f64 = 1.602176634e-19;
pub const ELECTRON_KG: f64 = 9.1093837139e-31;

#[derive(Clone, Debug)]
pub struct ElasticTable {
    points: Vec<(f64, f64)>,
}
#[derive(Clone, Copy, Debug)]
pub struct MaxwellRate {
    pub supported_m3_s: f64,
    /// Fraction of the constant-cross-section Maxwell rate kernel in support.
    /// This is NOT a bound on the physical missing cross-section contribution.
    pub constant_sigma_kernel_coverage: f64,
    pub support_ev: [f64; 2],
}
impl ElasticTable {
    pub fn read(path: &Path) -> Result<Self, String> {
        Self::parse(&std::fs::read_to_string(path).map_err(|e| e.to_string())?)
    }
    pub fn parse(source: &str) -> Result<Self, String> {
        let lines: Vec<_> = source.lines().map(str::trim).collect();
        if !lines
            .iter()
            .any(|l| l.starts_with("DATABASE:") && l.contains("Morgan"))
        {
            return Err("expected Morgan database".into());
        }
        let process: Vec<_> = lines
            .iter()
            .enumerate()
            .filter(|(_, l)| {
                [
                    "ELASTIC",
                    "EFFECTIVE",
                    "EXCITATION",
                    "IONIZATION",
                    "ATTACHMENT",
                ]
                .contains(l)
            })
            .collect();
        if process.len() != 1 || *process[0].1 != "ELASTIC" {
            return Err("expected one ELASTIC process".into());
        }
        let start = process[0].0;
        if lines.get(start + 1) != Some(&"H")
            || !lines.contains(&"SPECIES: e / H")
            || !lines.contains(&"PROCESS: E + H -> E + H, Elastic")
        {
            return Err("expected atomic electron-H elastic process".into());
        }
        let column = lines
            .iter()
            .position(|l| *l == "COLUMNS: Energy (eV) | Cross section (m2)")
            .ok_or("expected eV and m2 columns")?;
        if column <= start || !lines.get(column + 1).map_or(false, |l| is_separator(l)) {
            return Err("missing cross-section table separator".into());
        }
        let mut points = Vec::new();
        let mut closed = false;
        for line in &lines[column + 2..] {
            if is_separator(line) {
                closed = true;
                break;
            }
            let row: Vec<_> = line.split_whitespace().collect();
            if row.len() != 2 {
                return Err("expected two numeric columns".into());
            }
            let e: f64 = row[0].parse().map_err(|_| "invalid energy")?;
            let sigma: f64 = row[1].parse().map_err(|_| "invalid cross section")?;
            if !e.is_finite()
                || e < 0.0
                || !sigma.is_finite()
                || sigma < 0.0
                || points.last().map_or(false, |&(prev, _)| e <= prev)
            {
                return Err(
                    "require finite nonnegative values and strictly increasing energies".into(),
                );
            }
            points.push((e, sigma));
        }
        if !closed || points.len() < 2 {
            return Err("incomplete elastic table".into());
        }
        Ok(Self { points })
    }
    /// Ordinary Maxwellian <sigma*g>, distinct from ion-CX g^3 transport.
    /// No value outside the source energy support is assumed.
    pub fn maxwellian_rate(&self, te_ev: f64, mass_kg: f64) -> Result<MaxwellRate, String> {
        if !te_ev.is_finite() || te_ev <= 0.0 || !mass_kg.is_finite() || mass_kg <= 0.0 {
            return Err("require finite positive temperature and particle mass".into());
        }
        let mut moment = 0.0;
        for pair in self.points.windows(2) {
            let ((e0, s0), (e1, s1)) = (pair[0], pair[1]);
            let (l, d) = (e0 / te_ev, (e1 - e0) / te_ev);
            let slope = (s1 - s0) / (e1 - e0) * te_ev;
            // sigma=s0+slope*(x-l); integrate sigma*x*exp(-x) dx.
            moment += (-l).exp()
                * (s0 * (l * exp_moment(0, d) + exp_moment(1, d))
                    + slope * (l * exp_moment(1, d) + exp_moment(2, d)));
        }
        let support = [self.points[0].0, self.points.last().unwrap().0];
        let l = support[0] / te_ev;
        let coverage = (-l).exp()
            * (l * exp_moment(0, (support[1] - support[0]) / te_ev)
                + exp_moment(1, (support[1] - support[0]) / te_ev));
        let rate = (8.0 * EV_J * te_ev / (std::f64::consts::PI * mass_kg)).sqrt() * moment;
        if !rate.is_finite()
            || rate < 0.
            || !coverage.is_finite()
            || !(0.0..=1.0 + 1e-14).contains(&coverage)
        {
            return Err("unrepresentable Maxwellian rate integral".into());
        }
        Ok(MaxwellRate {
            supported_m3_s: rate,
            constant_sigma_kernel_coverage: coverage,
            support_ev: support,
        })
    }
}
fn is_separator(line: &str) -> bool {
    line.len() >= 5 && line.bytes().all(|c| c == b'-')
}
// Integral_0^d s^n exp(-s)ds, n=0,1,2. Series avoids small-interval cancellation.
fn exp_moment(n: usize, d: f64) -> f64 {
    if d < 1.0 {
        let mut term = d.powi(n as i32 + 1);
        let mut sum = term / (n + 1) as f64;
        for j in 1..40 {
            term *= -d / j as f64;
            sum += term / (n + j + 1) as f64;
        }
        sum
    } else {
        match n {
            0 => -(-d).exp_m1(),
            1 => 1.0 - (-d).exp() * (1.0 + d),
            2 => 2.0 - (-d).exp() * (2.0 + 2.0 * d + d * d),
            _ => unreachable!(),
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn source() -> String {
        "DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 2e-19\n1 3e-19\n1000 4e-19\n-----\n".into()
    }
    #[test]
    fn rejects_wrong_process_and_malformed_tables() {
        for (from, to) in [
            ("ELASTIC", "EFFECTIVE"),
            ("\nH\n", "\nH2\n"),
            ("SPECIES: e / H", "SPECIES: e / H2"),
            ("(m2)", "(cm2)"),
            ("1 3e-19", "0 3e-19"),
            ("1 3e-19", "NaN 3e-19"),
            ("1 3e-19", "1 -3e-19"),
            ("1 3e-19", "1 inf"),
            ("1 3e-19", "1 2 3"),
        ] {
            assert!(
                ElasticTable::parse(&source().replace(from, to)).is_err(),
                "{from}->{to}"
            );
        }
        assert!(ElasticTable::parse(&(source() + "ELASTIC\n")).is_err());
    }
    #[test]
    fn analytic_constant_and_linear_cross_sections() {
        for t in [0.25_f64, 1.0, 5.0, 10.0] {
            for b in [0.0, 1e-20] {
                let a = 2e-19;
                let table = ElasticTable {
                    points: vec![(0.0, a), (1000.0, a + b * 1000.0)],
                };
                let got = table.maxwellian_rate(t, ELECTRON_KG).unwrap();
                let exact = (8.0 * EV_J * t / (std::f64::consts::PI * ELECTRON_KG)).sqrt()
                    * (a + 2.0 * b * t);
                assert!((got.supported_m3_s / exact - 1.0).abs() < 1e-12);
                assert!((got.constant_sigma_kernel_coverage - 1.0).abs() < 1e-12);
            }
        }
    }
    #[test]
    fn support_mass_temperature_and_independent_quadrature() {
        let table = ElasticTable::parse(&source()).unwrap();
        for t in [0.25_f64, 1.0, 5.0, 10.0] {
            let exact = table
                .maxwellian_rate(t, ELECTRON_KG)
                .unwrap()
                .supported_m3_s;
            let integrate = |n: usize| {
                let mut sum = 0.0;
                for pair in table.points.windows(2) {
                    let ((a, sa), (b, sb)) = (pair[0], pair[1]);
                    let h = (b - a) / n as f64;
                    for i in 0..=n {
                        let e = a + h * i as f64;
                        let sigma = sa + (sb - sa) * (e - a) / (b - a);
                        let w = if i == 0 || i == n {
                            1.0
                        } else if i % 2 == 0 {
                            2.0
                        } else {
                            4.0
                        };
                        sum += w * sigma * e * (-e / t).exp() * h / 3.0;
                    }
                }
                (8.0 * EV_J / (std::f64::consts::PI * ELECTRON_KG)).sqrt() * sum / t.powf(1.5)
            };
            assert!((integrate(65536) / exact - 1.0).abs() < 2e-7);
            assert!((integrate(32768) / integrate(65536) - 1.0).abs() < 2e-6);
            let doubled = table
                .maxwellian_rate(t, 4.0 * ELECTRON_KG)
                .unwrap()
                .supported_m3_s;
            assert!((doubled / exact - 0.5).abs() < 1e-14);
        }
        let table = ElasticTable {
            points: vec![(0.0, 1e-19), (1e5, 1e-19)],
        };
        assert!(
            (table
                .maxwellian_rate(4.0, ELECTRON_KG)
                .unwrap()
                .supported_m3_s
                / table
                    .maxwellian_rate(1.0, ELECTRON_KG)
                    .unwrap()
                    .supported_m3_s
                - 2.0)
                .abs()
                < 1e-14
        );
        let finite = ElasticTable {
            points: vec![(1.0, 1e-19), (2.0, 1e-19)],
        }
        .maxwellian_rate(1.0, ELECTRON_KG)
        .unwrap();
        assert!(
            (finite.constant_sigma_kernel_coverage
                - (2.0 * (-1.0_f64).exp() - 3.0 * (-2.0_f64).exp()))
            .abs()
                < 1e-14
        );
        assert!(table.maxwellian_rate(0.0, ELECTRON_KG).is_err());
    }
}

#[cfg(test)]
mod numeric_domain_tests {
    use super::*;
    #[test]
    fn unrepresentable_temperature_returns_error() {
        let table = ElasticTable {
            points: vec![(0., 1e-19), (1000., 1e-19)],
        };
        assert!(
            table
                .maxwellian_rate(f64::from_bits(1), ELECTRON_KG)
                .is_err()
        );
        assert!(table.maxwellian_rate(f64::MAX, f64::from_bits(1)).is_err());
    }
}
