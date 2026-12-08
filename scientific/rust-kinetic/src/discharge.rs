//! Conservative axisymmetric current continuity, Cao–Acciarri Eqs. 15,17,18.
//! https://arxiv.org/html/2611.37058v1#S3.SS2
//! This block accepts conductivity and gas velocity; it does not prescribe their evolution.
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug)]
pub struct Geometry {
    pub radius: f64,
    pub length: f64,
    pub cathode_radius: f64,
    pub cathode_length: f64,
}
impl Geometry {
    pub const PUBLISHED: Self = Self {
        radius: 0.18,
        length: 0.425,
        cathode_radius: 0.0275,
        cathode_length: 0.15,
    };
}
#[derive(Clone, Debug)]
pub struct Grid {
    pub geometry: Geometry,
    pub nr: usize,
    pub nz: usize,
    pub dr: f64,
    pub dz: f64,
    pub centers: Vec<[f64; 2]>,
    map: Vec<Option<usize>>,
}
impl Grid {
    pub fn new(g: Geometry, nr: usize, nz: usize) -> Result<Self, &'static str> {
        if nr < 2
            || nz < 2
            || [g.radius, g.length, g.cathode_radius, g.cathode_length]
                .iter()
                .any(|x| !x.is_finite() || *x < 0.)
            || g.radius == 0.
            || g.length == 0.
            || (g.cathode_radius == 0.) != (g.cathode_length == 0.)
            || g.cathode_radius >= g.radius
            || g.cathode_length >= g.length
        {
            return Err("invalid electrode domain");
        }
        let (dr, dz) = (g.radius / nr as f64, g.length / nz as f64);
        for x in [g.cathode_radius / dr, g.cathode_length / dz] {
            if (x - x.round()).abs() > 1e-10 {
                return Err("electrode must coincide with mesh faces");
            }
        }
        let mut centers = Vec::new();
        let mut map = vec![None; nr * nz];
        for z in 0..nz {
            for r in 0..nr {
                let center = [(r as f64 + 0.5) * dr, (z as f64 + 0.5) * dz];
                if center[0] > g.cathode_radius || center[1] > g.cathode_length {
                    map[z * nr + r] = Some(centers.len());
                    centers.push(center);
                }
            }
        }
        Ok(Self {
            geometry: g,
            nr,
            nz,
            dr,
            dz,
            centers,
            map,
        })
    }
    pub fn index(&self, r: usize, z: usize) -> Option<usize> {
        self.map[z * self.nr + r]
    }
    pub fn volume(&self, i: usize) -> f64 {
        2. * PI * self.centers[i][0] * self.dr * self.dz
    }
}
#[derive(Clone, Copy, Debug)]
struct Face {
    a: usize,
    b: Option<usize>,
    conductance: f64,
    motional: f64,
    radial_weight: f64,
}
#[derive(Debug)]
struct FullKinematics {
    material: Vec<crate::discharge_material::Input>,
    u_r: Vec<f64>,
}
#[derive(Debug)]
pub struct Electrical {
    grid: Grid,
    faces: Vec<Face>,
    rhs: Vec<f64>,
    diagonal: Vec<f64>,
    cathode: Vec<(usize, f64, f64)>,
    b_t: f64,
    u_theta: Vec<f64>,
    full: Option<FullKinematics>,
}
#[derive(Debug)]
pub struct Solution {
    pub potential_v: Vec<f64>,
    pub iterations: usize,
    pub relative_residual: f64,
    pub max_cell_current_residual_a: f64,
    pub cathode_current_a: f64,
    pub anode_current_a: f64,
    pub boundary_power_w: f64,
    pub electrical_power_w: f64,
    pub joule_power_w: f64,
    pub mechanical_power_w: f64,
    pub torque_nm: f64,
}
fn harmonic(a: f64, b: f64) -> f64 {
    2. * a.min(b) / (1. + a.min(b) / a.max(b))
}
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}
impl Electrical {
    /// Conductivity in S/m, azimuthal gas velocity in m/s; positive current exits gas at cathode.
    /// Cathode profile is integrated over each ring, not sampled at its center.
    pub fn assemble(
        grid: Grid,
        pedersen: &[f64],
        parallel: &[f64],
        u_theta: &[f64],
        b_t: f64,
        current: f64,
    ) -> Result<Self, &'static str> {
        let n = grid.centers.len();
        if grid.geometry.cathode_radius == 0. && current != 0. {
            return Err("nonzero imposed current requires a cathode");
        }
        if [pedersen.len(), parallel.len(), u_theta.len()]
            .iter()
            .any(|m| *m != n)
            || pedersen
                .iter()
                .chain(parallel)
                .any(|x| !x.is_finite() || *x <= 0.)
            || u_theta.iter().any(|x| !x.is_finite())
            || !b_t.is_finite()
            || !current.is_finite()
        {
            return Err("invalid material fields");
        }
        let mut rhs = vec![0.; n];
        let mut diagonal = vec![0.; n];
        let mut faces = Vec::new();
        let mut cathode = Vec::new();
        for z in 0..grid.nz {
            for r in 0..grid.nr {
                let Some(a) = grid.index(r, z) else { continue };
                let r0 = r as f64 * grid.dr;
                let r1 = r0 + grid.dr;
                if r + 1 < grid.nr {
                    if let Some(b) = grid.index(r + 1, z) {
                        let area = 2. * PI * r1 * grid.dz;
                        let sigma = harmonic(pedersen[a], pedersen[b]);
                        let g = sigma * area / grid.dr;
                        let emf = b_t * (u_theta[a] + u_theta[b]) / 2. * grid.dr;
                        faces.push(Face {
                            a,
                            b: Some(b),
                            conductance: g,
                            motional: g * emf,
                            radial_weight: r1 * grid.dr,
                        });
                    }
                } else {
                    // No-slip grounded vessel: motional term vanishes at the wall itself.
                    faces.push(Face {
                        a,
                        b: None,
                        conductance: pedersen[a] * 2. * PI * r1 * grid.dz / (grid.dr / 2.),
                        motional: 0.,
                        radial_weight: (r1 * r1 - grid.centers[a][0].powi(2)) / 2.,
                    });
                }
                if z + 1 < grid.nz {
                    if let Some(b) = grid.index(r, z + 1) {
                        faces.push(Face {
                            a,
                            b: Some(b),
                            conductance: harmonic(parallel[a], parallel[b])
                                * PI
                                * (r1 * r1 - r0 * r0)
                                / grid.dz,
                            motional: 0.,
                            radial_weight: 0.,
                        });
                    }
                }
                if z > 0 && grid.index(r, z - 1).is_none() {
                    let width = grid.geometry.cathode_radius / 3.;
                    let weight = ((-r0 * r0 / (2. * width * width)).exp()
                        - (-r1 * r1 / (2. * width * width)).exp())
                        / (1.
                            - (-grid.geometry.cathode_radius.powi(2) / (2. * width * width)).exp());
                    let flux = current * weight;
                    rhs[a] -= flux;
                    cathode.push((
                        a,
                        flux,
                        parallel[a] * PI * (r1 * r1 - r0 * r0) / (grid.dz / 2.),
                    ));
                }
            }
        }
        for f in &faces {
            diagonal[f.a] += f.conductance;
            rhs[f.a] -= f.motional;
            if let Some(b) = f.b {
                diagonal[b] += f.conductance;
                rhs[b] += f.motional;
            }
        }
        Ok(Self {
            grid,
            faces,
            rhs,
            diagonal,
            cathode,
            b_t,
            u_theta: u_theta.to_vec(),
            full: None,
        })
    }
    /// Full gas-frame Hall closure with an energy-adjoint outer half-cell.
    /// This explicitly changes the legacy zero-motional-EMF wall policy.
    pub fn assemble_full(
        grid: Grid,
        coefficients: &[crate::discharge_coefficients::Coefficients],
        u_r: &[f64],
        u_theta: &[f64],
        b_t: f64,
        current: f64,
    ) -> Result<Self, &'static str> {
        let n = grid.centers.len();
        if coefficients.len() != n || u_r.len() != n || u_r.iter().any(|v| !v.is_finite()) {
            return Err("invalid full electrical fields");
        }
        let material: Vec<_> = coefficients.iter().map(|c| c.material).collect();
        let mut p = Vec::with_capacity(n);
        let mut z = Vec::with_capacity(n);
        let mut eta = Vec::with_capacity(n);
        for (m, supplied) in material.iter().zip(coefficients) {
            if m.magnetic_field_t != b_t {
                return Err("full electrical material B mismatch");
            }
            let c = m.evaluate([0.; 3])?.conductivity;
            for (actual, recorded) in [
                (c.pedersen, supplied.conductivity.pedersen),
                (c.hall, supplied.conductivity.hall),
                (c.parallel, supplied.conductivity.parallel),
            ] {
                if !recorded.is_finite()
                    || (actual - recorded).abs() > 1e-10 * actual.abs().max(recorded.abs())
                {
                    return Err("full electrical conductivity record differs from material");
                }
            }
            p.push(c.pedersen);
            z.push(c.parallel);
            eta.push(c.hall / c.pedersen);
        }
        let mut field = Self::assemble(grid, &p, &z, u_theta, b_t, current)?;
        for f in &mut field.faces {
            if f.radial_weight == 0. {
                continue;
            }
            let a = f.a;
            let emf = if let Some(b) = f.b {
                b_t * field.grid.dr / 2.
                    * (u_theta[a] + eta[a] * u_r[a] + u_theta[b] + eta[b] * u_r[b])
            } else {
                b_t * f.radial_weight / field.grid.centers[a][0] * (u_theta[a] + eta[a] * u_r[a])
            };
            let motional = f.conductance * emf;
            let delta = motional - f.motional;
            if !motional.is_finite() {
                return Err("nonfinite Hall motional source");
            }
            field.rhs[a] -= delta;
            if let Some(b) = f.b {
                field.rhs[b] += delta;
            }
            f.motional = motional;
        }
        field.full = Some(FullKinematics {
            material,
            u_r: u_r.to_vec(),
        });
        Ok(field)
    }
    fn full_deposition(
        &self,
        potential: &[f64],
    ) -> Result<crate::discharge_deposition::Deposition, String> {
        use crate::discharge_deposition::Half;
        let full = self.full.as_ref().ok_or("full electrical mode required")?;
        let mut halves = Vec::new();
        for face in &self.faces {
            let radial = face.radial_weight != 0.;
            let length = if radial {
                self.grid.dr / 2.
            } else {
                self.grid.dz / 2.
            };
            let area = if radial {
                let radius = face.b.map_or(self.grid.geometry.radius, |b| {
                    (self.grid.centers[face.a][0] + self.grid.centers[b][0]) / 2.
                });
                2. * PI * radius * self.grid.dz
            } else {
                2. * PI * self.grid.centers[face.a][0] * self.grid.dr
            };
            let current = face.conductance
                * (potential[face.a] - face.b.map_or(0., |b| potential[b]))
                + face.motional;
            for cell in [Some(face.a), face.b].into_iter().flatten() {
                let work_length = if radial && face.b.is_none() {
                    face.radial_weight / self.grid.centers[cell][0]
                } else {
                    length
                };
                halves.push(Half {
                    cell,
                    area,
                    length,
                    work_length,
                    current,
                    radial,
                });
            }
        }
        for &(cell, current, _) in &self.cathode {
            halves.push(Half {
                cell,
                area: 2. * PI * self.grid.centers[cell][0] * self.grid.dr,
                length: self.grid.dz / 2.,
                work_length: self.grid.dz / 2.,
                current,
                radial: false,
            });
        }
        // An insulating radial cathode half still carries Hall azimuthal
        // current, radial magnetic drag and heat when the cell gas moves.
        for z in 0..self.grid.nz {
            for r in 1..self.grid.nr {
                if let Some(cell) = self.grid.index(r, z) {
                    if self.grid.index(r - 1, z).is_none() {
                        halves.push(Half {
                            cell,
                            area: 2. * PI * r as f64 * self.grid.dr * self.grid.dz,
                            length: self.grid.dr / 2.,
                            work_length: self.grid.dr / 2.,
                            current: 0.,
                            radial: true,
                        });
                    }
                }
            }
        }
        crate::discharge_deposition::full(
            &self.grid,
            &full.material,
            &full.u_r,
            &self.u_theta,
            self.b_t,
            &halves,
        )
    }
    /// Allocate solved face dissipation by the exact material half-resistances.
    /// This preserves the existing field operator and explicitly reports the
    /// difference between its face EMF work and the deposited cell force work.
    pub fn deposition(
        &self,
        solution: &Solution,
        coefficients: &[crate::discharge_coefficients::Coefficients],
    ) -> Result<crate::discharge_deposition::Deposition, String> {
        let n = self.grid.centers.len();
        if coefficients.len() != n
            || solution.potential_v.len() != n
            || solution.potential_v.iter().any(|v| !v.is_finite())
            || [
                solution.joule_power_w,
                solution.torque_nm,
                solution.mechanical_power_w,
            ]
            .iter()
            .any(|v| !v.is_finite())
        {
            return Err("deposition requires matching finite material and potential fields".into());
        }
        if let Some(full) = &self.full {
            let values = |m: &crate::discharge_material::Input| {
                [
                    m.electron_density_m3,
                    m.ion_mass_kg,
                    m.magnetic_field_t,
                    m.nu_en_s,
                    m.nu_in_s,
                    m.nu_ei_s,
                ]
            };
            if coefficients
                .iter()
                .zip(&full.material)
                .any(|(c, m)| values(&c.material) != values(m))
            {
                return Err("full deposition material differs from electrical assembly".into());
            }
            let mut d = self.full_deposition(&solution.potential_v)?;
            let torque_scale: f64 = self
                .faces
                .iter()
                .map(|f| {
                    let current = f.conductance
                        * (solution.potential_v[f.a] - f.b.map_or(0., |b| solution.potential_v[b]))
                        + f.motional;
                    (self.b_t * current * f.radial_weight).abs()
                })
                .sum();
            if (d.deposited_joule_power_w - solution.joule_power_w).abs()
                > 1e-9 * (d.deposited_joule_power_w.abs() + solution.joule_power_w.abs())
                || (d.deposited_torque_nm - solution.torque_nm).abs() > 1e-9 * torque_scale
            {
                return Err("full deposition differs from solved power or torque".into());
            }
            d.mechanical_mismatch_w = d.cell_mechanical_power_w - solution.mechanical_power_w;
            return Ok(d);
        }
        let mut sigma = Vec::with_capacity(n);
        let mut fraction = Vec::with_capacity(n);
        let mut hall = Vec::with_capacity(n);
        let mut species_hall = Vec::with_capacity(n);
        for c in coefficients {
            if c.material.magnetic_field_t != self.b_t {
                return Err("deposition magnetic field differs from electrical assembly".into());
            }
            let radial = c.material.evaluate([1., 0., 0.]).map_err(str::to_owned)?;
            let axial = c.material.evaluate([0., 0., 1.]).map_err(str::to_owned)?;
            let conductivities = [radial.conductivity.pedersen, axial.conductivity.parallel];
            if conductivities.iter().any(|v| !v.is_finite() || *v <= 0.) {
                return Err("deposition requires positive directional conductivity".into());
            }
            sigma.push(conductivities);
            // Unit-field work equals directional current. The complementary
            // ion fraction is the analytic two-species current partition.
            fraction.push([
                radial.q_omega_e_w_m3 / radial.q_omega_total_w_m3,
                axial.q_omega_e_w_m3 / axial.q_omega_total_w_m3,
            ]);
            hall.push(radial.conductivity.hall / radial.conductivity.pedersen);
            species_hall.push([
                radial.electron_current_a_m2[1] / radial.conductivity.pedersen,
                radial.ion_current_a_m2[1] / radial.conductivity.pedersen,
            ]);
        }
        let mut qe = vec![0.; n];
        let mut qi = vec![0.; n];
        let mut je = vec![0.; n];
        let mut ji = vec![0.; n];
        let mut absolute_face_torque = 0.;
        for face in &self.faces {
            let a = face.a;
            let radial = face
                .b
                .is_none_or(|b| self.grid.centers[a][0] != self.grid.centers[b][0]);
            let direction = if radial { 0 } else { 1 };
            let width = if radial { self.grid.dr } else { self.grid.dz };
            let area = if radial {
                let radius = face.b.map_or(self.grid.geometry.radius, |b| {
                    (self.grid.centers[a][0] + self.grid.centers[b][0]) / 2.
                });
                2. * PI * radius * self.grid.dz
            } else {
                2. * PI * self.grid.centers[a][0] * self.grid.dr
            };
            let resistance_a = width / (2. * sigma[a][direction] * area);
            let resistance_b = face
                .b
                .map_or(0., |b| width / (2. * sigma[b][direction] * area));
            if ((resistance_a + resistance_b) * face.conductance - 1.).abs() > 1e-10 {
                return Err("deposition material differs from assembled face conductivity".into());
            }
            let voltage = solution.potential_v[a] - face.b.map_or(0., |b| solution.potential_v[b]);
            let current = face.conductance * voltage + face.motional;
            absolute_face_torque += (self.b_t * current * face.radial_weight).abs();
            for (cell, resistance) in [(Some(a), resistance_a), (face.b, resistance_b)] {
                let Some(i) = cell else { continue };
                let volume = self.grid.volume(i);
                let heat = current * current * resistance / volume;
                qe[i] += heat * fraction[i][direction];
                qi[i] += heat * (1. - fraction[i][direction]);
                if radial {
                    // Interior current half-lengths preserve both the face
                    // torque and its arithmetic-velocity motional work. At the
                    // wall, retain the existing exact radial torque weight.
                    let length = if face.b.is_some() {
                        width / 2.
                    } else {
                        face.radial_weight / self.grid.centers[i][0]
                    };
                    let jr = current * length / volume;
                    je[i] += jr * fraction[i][0];
                    ji[i] += jr * (1. - fraction[i][0]);
                }
            }
        }
        for &(cell, current, conductance) in &self.cathode {
            let r = self.grid.centers[cell][0];
            let area = 2. * PI * r * self.grid.dr;
            let resistance = self.grid.dz / (2. * sigma[cell][1] * area);
            if (resistance * conductance - 1.).abs() > 1e-10 {
                return Err(
                    "deposition material differs from cathode half-cell conductivity".into(),
                );
            }
            let heat = current * current * resistance / self.grid.volume(cell);
            qe[cell] += heat * fraction[cell][1];
            qi[cell] += heat * (1. - fraction[cell][1]);
        }
        let theta: Vec<_> = je
            .iter()
            .zip(&ji)
            .map(|(e, i)| -self.b_t * (e + i))
            .collect();
        let radial_force: Vec<_> = je
            .iter()
            .zip(&ji)
            .zip(&hall)
            .map(|((e, i), h)| self.b_t * h * (e + i))
            .collect();
        let deposited_joule_power_w: f64 =
            (0..n).map(|i| (qe[i] + qi[i]) * self.grid.volume(i)).sum();
        let deposited_torque_nm: f64 = (0..n)
            .map(|i| theta[i] * self.grid.centers[i][0] * self.grid.volume(i))
            .sum();
        let cell_mechanical_power_w: f64 = (0..n)
            .map(|i| theta[i] * self.u_theta[i] * self.grid.volume(i))
            .sum();
        if qe
            .iter()
            .chain(&qi)
            .chain(&je)
            .chain(&ji)
            .chain(&theta)
            .chain(&radial_force)
            .any(|v| !v.is_finite())
            || !deposited_joule_power_w.is_finite()
            || !deposited_torque_nm.is_finite()
            || !cell_mechanical_power_w.is_finite()
            || (deposited_joule_power_w - solution.joule_power_w).abs()
                > 1e-9
                    * deposited_joule_power_w
                        .abs()
                        .max(solution.joule_power_w.abs())
            || (deposited_torque_nm - solution.torque_nm).abs() > 1e-9 * absolute_face_torque
        {
            return Err("deposition does not match solved Joule power or torque".into());
        }
        Ok(crate::discharge_deposition::Deposition {
            electron_joule_w_m3: qe,
            ion_joule_w_m3: qi,
            electron_lab_radial_current_a_m2: je.clone(),
            ion_lab_radial_current_a_m2: ji.clone(),
            electron_azimuthal_current_a_m2: je
                .iter()
                .zip(&ji)
                .zip(&species_hall)
                .map(|((e, i), h)| (e + i) * h[0])
                .collect(),
            ion_azimuthal_current_a_m2: je
                .iter()
                .zip(&ji)
                .zip(&species_hall)
                .map(|((e, i), h)| (e + i) * h[1])
                .collect(),
            radial_force_n_m3: radial_force.clone(),
            radial_drag_kg_m3_s: vec![0.; n],
            electron_radial_current_a_m2: je,
            ion_radial_current_a_m2: ji,
            hall_radial_force_n_m3: radial_force,
            azimuthal_force_n_m3: theta,
            deposited_joule_power_w,
            deposited_torque_nm,
            cell_mechanical_power_w,
            mechanical_mismatch_w: cell_mechanical_power_w - solution.mechanical_power_w,
        })
    }

    pub fn grid(&self) -> &Grid {
        &self.grid
    }
    fn multiply(&self, x: &[f64]) -> Vec<f64> {
        let mut result = vec![0.; x.len()];
        for f in &self.faces {
            let flow = f.conductance * (x[f.a] - f.b.map_or(0., |b| x[b]));
            result[f.a] += flow;
            if let Some(b) = f.b {
                result[b] -= flow;
            }
        }
        result
    }
    pub fn solve(&self, tolerance: f64, max_iterations: usize) -> Result<Solution, &'static str> {
        if !tolerance.is_finite() || tolerance <= 0. || tolerance >= 1. || max_iterations == 0 {
            return Err("invalid solve tolerance");
        }
        let n = self.rhs.len();
        let mut x = vec![0.; n];
        let mut residual = self.rhs.clone();
        let norm = dot(&residual, &residual).sqrt();
        let mut z: Vec<_> = residual
            .iter()
            .zip(&self.diagonal)
            .map(|(r, d)| r / d)
            .collect();
        let mut p = z.clone();
        let mut rz = dot(&residual, &z);
        let mut iterations = 0;
        while norm > 0. {
            if dot(&residual, &residual).sqrt() <= tolerance * norm {
                // Recursive Krylov residuals accumulate roundoff. Only the
                // independently evaluated current imbalance can stop the solve.
                residual = self
                    .rhs
                    .iter()
                    .zip(self.multiply(&x))
                    .map(|(b, a)| b - a)
                    .collect();
                if dot(&residual, &residual).sqrt() <= tolerance * norm {
                    break;
                }
                z = residual
                    .iter()
                    .zip(&self.diagonal)
                    .map(|(r, d)| r / d)
                    .collect();
                p = z.clone();
                rz = dot(&residual, &z);
            }
            if iterations == max_iterations {
                return Err("current solver did not converge");
            }
            let ap = self.multiply(&p);
            let pap = dot(&p, &ap);
            if !pap.is_finite() || pap <= 0. {
                return Err("nonpositive electrical operator");
            }
            let alpha = rz / pap;
            for i in 0..n {
                x[i] += alpha * p[i];
                residual[i] -= alpha * ap[i];
            }
            z = residual
                .iter()
                .zip(&self.diagonal)
                .map(|(r, d)| r / d)
                .collect();
            let next = dot(&residual, &z);
            let beta = next / rz;
            for i in 0..n {
                p[i] = z[i] + beta * p[i];
            }
            rz = next;
            iterations += 1;
        }
        // Recompute the residual independently of the recursive Krylov update.
        let ax = self.multiply(&x);
        let exact: Vec<_> = ax.iter().zip(&self.rhs).map(|(a, b)| a - b).collect();
        let relative = if norm > 0. {
            dot(&exact, &exact).sqrt() / norm
        } else {
            0.
        };
        if !relative.is_finite() || relative > tolerance {
            return Err("recomputed current residual exceeds tolerance");
        }
        let mut anode = 0.;
        let mut electrical = 0.;
        let mut joule = 0.;
        let mut mechanical = 0.;
        let mut torque = 0.;
        for f in &self.faces {
            let voltage = x[f.a] - f.b.map_or(0., |b| x[b]);
            let current = f.conductance * voltage + f.motional;
            let emf = f.motional / f.conductance;
            electrical += current * voltage;
            joule += current * current / f.conductance;
            mechanical -= current * emf;
            torque -= self.b_t * current * f.radial_weight;
            if f.b.is_none() {
                anode += current;
            }
        }
        let cathode_current = self.cathode.iter().map(|(_, q, _)| q).sum();
        // Include the prescribed-current half-cell resistance at the cathode tip.
        let tip_loss = self.cathode.iter().map(|(_, q, g)| q * q / g).sum::<f64>();
        electrical += tip_loss;
        joule += tip_loss;
        let boundary = -self
            .cathode
            .iter()
            .map(|(a, q, g)| (x[*a] - q / g) * q)
            .sum::<f64>();
        let mut solution = Solution {
            potential_v: x,
            iterations,
            relative_residual: relative,
            max_cell_current_residual_a: exact.iter().fold(0_f64, |a, b| a.max(b.abs())),
            cathode_current_a: cathode_current,
            anode_current_a: anode,
            boundary_power_w: boundary,
            electrical_power_w: electrical,
            joule_power_w: joule,
            mechanical_power_w: mechanical,
            torque_nm: torque,
        };
        if self.full.is_some() {
            let d = self
                .full_deposition(&solution.potential_v)
                .map_err(|_| "full electrical deposition failed")?;
            solution.joule_power_w = d.deposited_joule_power_w;
            solution.mechanical_power_w = d.cell_mechanical_power_w;
            let scale = solution.joule_power_w.abs()
                + solution.mechanical_power_w.abs()
                + solution.electrical_power_w.abs();
            if (solution.joule_power_w + solution.mechanical_power_w - solution.electrical_power_w)
                .abs()
                > 1e-9 * scale
            {
                return Err("full electrical work identity failed");
            }
        }
        Ok(solution)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn published(current: f64) -> Electrical {
        let g = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let n = g.centers.len();
        Electrical::assemble(g, &vec![2.; n], &vec![20.; n], &vec![0.; n], 0.5, current).unwrap()
    }
    #[test]
    fn electrode_current_power_and_linearity() {
        let a = published(760.).solve(1e-10, 20000).unwrap();
        let b = published(-1520.).solve(1e-10, 20000).unwrap();
        assert!((a.cathode_current_a - 760.).abs() < 1e-10);
        assert!((a.anode_current_a + 760.).abs() < 1e-6);
        assert!((a.boundary_power_w / a.electrical_power_w - 1.).abs() < 1e-8);
        assert!((a.joule_power_w / a.electrical_power_w - 1.).abs() < 1e-12);
        for (x, y) in a.potential_v.iter().zip(&b.potential_v) {
            assert!((y + 2. * x).abs() < 1e-8);
        }
        assert!((b.torque_nm + 2. * a.torque_nm).abs() < 1e-8);
        assert!(a.torque_nm > 0.);
    }
    #[test]
    fn rotating_energy_identity() {
        let g = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let n = g.centers.len();
        let u: Vec<_> = g
            .centers
            .iter()
            .map(|c| 1000. * c[0] * (1. - c[0] / g.geometry.radius))
            .collect();
        let s = Electrical::assemble(g, &vec![2.; n], &vec![20.; n], &u, 0.5, 760.)
            .unwrap()
            .solve(1e-10, 20000)
            .unwrap();
        assert!(
            (s.electrical_power_w - s.joule_power_w - s.mechanical_power_w).abs()
                < 1e-7 * s.electrical_power_w.abs()
        );
        assert!((s.boundary_power_w / s.electrical_power_w - 1.).abs() < 1e-8);
        assert!(s.mechanical_power_w > 0.);
    }
    #[test]
    fn torque_boundary_identity_and_gaussian_convergence() {
        let g = Geometry::PUBLISHED;
        let field = 0.5;
        let imposed = 760.;
        let width = g.cathode_radius / 3.;
        let a = g.cathode_radius.powi(2) / (2. * width * width);
        let mean_r2 = 2. * width * width * (1. - (1. + a) * (-a).exp()) / (1. - (-a).exp());
        let continuum = field * imposed * (g.radius.powi(2) - mean_r2) / 2.;
        let mut errors = Vec::new();
        for nr in [72, 144, 288] {
            let problem = published_on_grid(nr, imposed);
            let s = problem.solve(1e-11, 20000).unwrap();
            // Discrete integration by parts of -B integral r J_r dV.
            let tip_moment = problem
                .cathode
                .iter()
                .map(|(i, q, _)| q * problem.grid.centers[*i][0].powi(2))
                .sum::<f64>();
            let boundary = -field * (s.anode_current_a * g.radius.powi(2) + tip_moment) / 2.;
            assert!((s.torque_nm - boundary).abs() < 1e-8);
            errors.push((s.torque_nm - continuum).abs());
        }
        for pair in errors.windows(2) {
            assert!(pair[0] / pair[1] > 3.8, "{errors:?}");
        }
    }
    fn published_on_grid(nr: usize, current: f64) -> Electrical {
        let grid = Grid::new(Geometry::PUBLISHED, nr, 34).unwrap();
        let n = grid.centers.len();
        let u: Vec<_> = grid
            .centers
            .iter()
            .map(|c| 1000. * c[0] * (1. - c[0] / grid.geometry.radius))
            .collect();
        Electrical::assemble(grid, &vec![2.; n], &vec![20.; n], &u, 0.5, current).unwrap()
    }
    #[test]
    fn imposed_current_requires_an_electrode() {
        let geom = Geometry {
            radius: 0.18,
            length: 0.425,
            cathode_radius: 0.,
            cathode_length: 0.,
        };
        let grid = Grid::new(geom, 16, 16).unwrap();
        let n = grid.centers.len();
        assert!(Electrical::assemble(
            grid.clone(),
            &vec![2.; n],
            &vec![20.; n],
            &vec![0.; n],
            0.5,
            760.
        )
        .is_err());
        let zero = Electrical::assemble(grid, &vec![2.; n], &vec![20.; n], &vec![0.; n], 0.5, 0.)
            .unwrap()
            .solve(1e-10, 100)
            .unwrap();
        assert_eq!(zero.cathode_current_a, 0.);
        assert_eq!(zero.electrical_power_w, 0.);
    }
    fn manufactured(n: usize) -> f64 {
        let geom = Geometry {
            radius: 0.18,
            length: 0.425,
            cathode_radius: 0.,
            cathode_length: 0.,
        };
        let g = Grid::new(geom, n, n).unwrap();
        let m = g.centers.len();
        let mut problem =
            Electrical::assemble(g, &vec![2.; m], &vec![20.; m], &vec![0.; m], 0., 0.).unwrap();
        let k = PI / geom.length;
        for i in 0..m {
            let [r, z] = problem.grid.centers[i];
            problem.rhs[i] = (8. + 20. * k * k * (geom.radius.powi(2) - r * r))
                * (k * z).cos()
                * problem.grid.volume(i);
        }
        let s = problem.solve(1e-11, 20000).unwrap();
        (s.potential_v
            .iter()
            .enumerate()
            .map(|(i, v)| {
                let [r, z] = problem.grid.centers[i];
                (v - (geom.radius.powi(2) - r * r) * (k * z).cos()).powi(2) * problem.grid.volume(i)
            })
            .sum::<f64>()
            / (PI * geom.radius.powi(2) * geom.length))
            .sqrt()
    }
    #[test]
    fn manufactured_second_order() {
        let errors = [manufactured(16), manufactured(32), manufactured(64)];
        for p in errors.windows(2) {
            assert!(p[0] / p[1] > 3.8, "{errors:?}");
        }
    }
    #[test]
    fn domain_and_nonconvergence_are_explicit() {
        assert!(Grid::new(Geometry::PUBLISHED, 32, 32).is_err());
        assert!(published(760.).solve(1e-12, 1).is_err());
        let zero = published(0.).solve(1e-10, 100).unwrap();
        assert_eq!(zero.joule_power_w, 0.);
        let g = Grid::new(Geometry::PUBLISHED, 72, 34).unwrap();
        let n = g.centers.len();
        assert!(Electrical::assemble(g, &vec![0.; n], &vec![1.; n], &vec![0.; n], 0., 1.).is_err());
    }
}

#[cfg(test)]
mod stopping_tests {
    use super::*;
    #[test]
    #[ignore = "fine-mesh regression: run with --release --ignored"]
    fn actual_current_residual_meets_requested_tolerance() {
        // This mesh previously stopped at a true residual 1.0767e-10 despite
        // requesting 1e-10; recurrence roundoff grows during the long solve.
        let g = Grid::new(Geometry::PUBLISHED, 576, 272).unwrap();
        let n = g.centers.len();
        let s = Electrical::assemble(g, &vec![2.; n], &vec![200.; n], &vec![0.; n], 0.5, 760.)
            .unwrap()
            .solve(1e-10, 100000)
            .unwrap();
        assert!(s.relative_residual <= 1e-10);
    }
}
