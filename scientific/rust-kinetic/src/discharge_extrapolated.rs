//! Experimental propagated conservative Richardson extrapolation of the spatial map.
use crate::{
    discharge::Grid,
    discharge_coefficients::Coefficients,
    discharge_state::{Cell, EV_J, MASSES},
    discharge_transient::{SharedReport, StepError, pulse},
};

#[derive(Clone, Copy, Debug)]
struct Conserved {
    ions: [f64; 2],
    electron: f64,
    ion_energy: f64,
    ion_momentum: f64,
    neutrals: [NeutralConserved; 2],
}
#[derive(Clone, Copy, Debug)]
struct NeutralConserved {
    count: f64,
    momentum: [f64; 3],
    energy: f64,
}
// Scaling avoids overflowing 2*a before a cancelling subtraction.
fn weighted(a: f64, b: f64, c: f64) -> f64 {
    let scale = a.abs().max(b.abs()).max(c.abs());
    if scale == 0.0 {
        0.0
    } else {
        (2.0 * (a / scale + b / scale) - c / scale) * scale
    }
}
fn blend(a: f64, b: f64, f: f64, theta: f64) -> f64 {
    if theta == 1.0 {
        return weighted(a, b, f);
    }
    if theta == 0.0 {
        return a + b;
    }
    let scale = a.abs().max(b.abs()).max(f.abs());
    if scale == 0.0 {
        0.0
    } else {
        ((1.0 + theta) * (a / scale + b / scale) - theta * (f / scale)) * scale
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct HeatLimit {
    pub channel: &'static str,
    pub component: usize,
    pub cell: Option<usize>,
}
struct HeatConstraint {
    values: [f64; 3], // first half, second half, full
    location: HeatLimit,
}
fn select_theta(
    heats: &[HeatConstraint],
    limited: bool,
) -> Result<(f64, Option<HeatLimit>), StepError> {
    let mut theta = 1.0_f64;
    let mut limiting = None;
    if heats
        .iter()
        .any(|h| h.values.iter().any(|x| !x.is_finite() || *x < 0.0))
    {
        return Err(StepError::StepTooLarge);
    }
    for h in heats {
        let [a, b, f] = h.values;
        if limited {
            let scale = a.max(b).max(f);
            if scale > 0.0 {
                let low = a / scale + b / scale;
                let slope = f / scale - low;
                if slope > 0.0 {
                    let bound = low / slope;
                    if bound < theta {
                        theta = bound;
                        limiting = Some(h.location);
                    }
                }
            }
        }
    }
    // Repair only floating-point rounding of the analytical common bound.
    for _ in 0..65 {
        if heats.iter().all(|h| {
            let [a, b, f] = h.values;
            let q = blend(a, b, f, theta);
            q.is_finite() && q >= 0.0
        }) {
            return Ok((theta, limiting));
        }
        if !limited || theta == 0.0 {
            break;
        }
        if limiting.is_none() {
            limiting = heats
                .iter()
                .find(|h| {
                    let [a, b, f] = h.values;
                    blend(a, b, f, theta) < 0.0
                })
                .map(|h| h.location);
        }
        theta = f64::from_bits(theta.to_bits() - 1);
    }
    Err(StepError::StepTooLarge)
}
#[cfg(test)]
fn endpoint(half: f64, full: f64) -> f64 {
    weighted(half, 0.0, full)
}
impl Conserved {
    fn encode(c: &Cell) -> Self {
        let rho = c.electron_density_m3 * c.ion_mass();
        Self {
            ions: c.ion_densities(),
            electron: 1.5 * c.electron_density_m3 * EV_J * c.electron_temperature_ev,
            ion_energy: 1.5 * c.electron_density_m3 * EV_J * c.ion_temperature_ev
                + 0.5 * rho * c.ion_azimuthal_velocity_m_s.powi(2),
            ion_momentum: rho * c.ion_azimuthal_velocity_m_s,
            neutrals: std::array::from_fn(|s| {
                let n = c.neutrals[s];
                let rho = n.number_density_m3 * MASSES[s];
                NeutralConserved {
                    count: n.number_density_m3,
                    momentum: n.velocity_m_s.map(|v| rho * v),
                    energy: 1.5 * n.number_density_m3 * EV_J * n.temperature_ev
                        + 0.5 * rho * n.velocity_m_s.iter().map(|v| v * v).sum::<f64>(),
                }
            }),
        }
    }
    #[cfg(test)]
    fn extrapolate(h: Self, f: Self) -> Self {
        Self::blended(h, f, 1.0)
    }
    fn blended(h: Self, f: Self, theta: f64) -> Self {
        let endpoint = |h, f| blend(h, 0.0, f, theta);
        Self {
            ions: std::array::from_fn(|s| endpoint(h.ions[s], f.ions[s])),
            electron: endpoint(h.electron, f.electron),
            ion_energy: endpoint(h.ion_energy, f.ion_energy),
            ion_momentum: endpoint(h.ion_momentum, f.ion_momentum),
            neutrals: std::array::from_fn(|s| NeutralConserved {
                count: endpoint(h.neutrals[s].count, f.neutrals[s].count),
                momentum: std::array::from_fn(|d| {
                    endpoint(h.neutrals[s].momentum[d], f.neutrals[s].momentum[d])
                }),
                energy: endpoint(h.neutrals[s].energy, f.neutrals[s].energy),
            }),
        }
    }
    fn decode(self) -> Result<Cell, StepError> {
        let ne = self.ions.iter().sum::<f64>();
        if self.ions.iter().any(|n| !n.is_finite() || *n < 0.0) {
            return Err(StepError::StepTooLarge);
        }
        let rho = self
            .ions
            .iter()
            .zip(MASSES)
            .map(|(n, m)| n * m)
            .sum::<f64>();
        let velocity = self.ion_momentum / rho;
        let c = Cell {
            electron_density_m3: ne,
            ion_h_fraction: self.ions[0] / ne,
            electron_temperature_ev: self.electron / (1.5 * ne * EV_J),
            ion_temperature_ev: (self.ion_energy - 0.5 * self.ion_momentum * velocity)
                / (1.5 * ne * EV_J),
            ion_azimuthal_velocity_m_s: velocity,
            neutrals: std::array::from_fn(|s| {
                let n = self.neutrals[s];
                let v = n.momentum.map(|p| p / (n.count * MASSES[s]));
                crate::discharge_state::Neutral {
                    number_density_m3: n.count,
                    velocity_m_s: v,
                    temperature_ev: (n.energy
                        - 0.5 * n.momentum.iter().zip(v).map(|(p, v)| p * v).sum::<f64>())
                        / (1.5 * n.count * EV_J),
                }
            }),
        };
        c.validate().map_err(|_| StepError::StepTooLarge)?;
        Ok(c)
    }
}
/// Integrated increments only. Numerical damping and work/impulses are signed.
#[derive(Debug, Default)]
pub struct Ledger {
    pub supply_j: f64,
    pub source_physical_heat_j: [f64; 4],
    pub pair_physical_heat_j: [f64; 5],
    pub ion_viscous_physical_dissipation_j: f64,
    pub source_numerical_damping_removed_j: f64,
    pub ion_viscous_numerical_damping_thermalized_j: f64,
    pub radiation_j: f64,
    pub sheath_j: f64,
    pub population_wall_j: f64,
    pub neutral_conduction_wall_j: f64,
    pub angular_wall_energy_j: f64,
    pub thermal_force_work_j: f64,
    pub applied_angular_impulse_kg_m2_s: f64,
    pub wall_angular_impulse_kg_m2_s: f64,
    pub reaction_constraint_impulse_kg_m_s: [f64; 2],
}
impl Ledger {
    fn from_branch(r: &SharedReport) -> Self {
        Self {
            supply_j: r.source.boundary_energy_j,
            source_physical_heat_j: r.source.heat_j,
            pair_physical_heat_j: std::array::from_fn(|p| {
                r.source.pair_heat_j[p]
                    + r.source
                        .cell_dissipation
                        .iter()
                        .map(|c| c.parallel_pair_heat_j[p])
                        .sum::<f64>()
            }),
            ion_viscous_physical_dissipation_j: r.ion_viscosity.physical_dissipation_j,
            source_numerical_damping_removed_j: r.source.numerical_damping_j,
            ion_viscous_numerical_damping_thermalized_j: r.ion_viscosity.numerical_damping_j,
            radiation_j: r.plasma.radiation_source_j,
            sheath_j: r.plasma.sheath_heat_j,
            population_wall_j: r.population_wall_energy_j,
            neutral_conduction_wall_j: r.neutral_diffusion.wall_conductive_heat_j,
            angular_wall_energy_j: r.source.angular_wall_loss_j,
            thermal_force_work_j: r.source.neutral_thermal_force_work_j
                + r.neutral.thermal_force_work_j,
            applied_angular_impulse_kg_m2_s: r.applied_angular_impulse_kg_m2_s,
            wall_angular_impulse_kg_m2_s: r.wall_angular_momentum_outflow_kg_m2_s,
            reaction_constraint_impulse_kg_m_s: std::array::from_fn(|d| {
                r.plasma.reaction_constraint_impulse_kg_m_s[d]
                    + r.source.balanced_reaction_constraint_impulse_kg_m_s[d]
            }),
        }
    }
    fn combine(a: Self, b: Self, f: Self, theta: f64) -> Result<Self, StepError> {
        let weighted = |a, b, f| blend(a, b, f, theta);
        let q = Self {
            source_physical_heat_j: std::array::from_fn(|k| {
                weighted(
                    a.source_physical_heat_j[k],
                    b.source_physical_heat_j[k],
                    f.source_physical_heat_j[k],
                )
            }),
            pair_physical_heat_j: std::array::from_fn(|k| {
                weighted(
                    a.pair_physical_heat_j[k],
                    b.pair_physical_heat_j[k],
                    f.pair_physical_heat_j[k],
                )
            }),
            reaction_constraint_impulse_kg_m_s: std::array::from_fn(|k| {
                weighted(
                    a.reaction_constraint_impulse_kg_m_s[k],
                    b.reaction_constraint_impulse_kg_m_s[k],
                    f.reaction_constraint_impulse_kg_m_s[k],
                )
            }),
            supply_j: weighted(a.supply_j, b.supply_j, f.supply_j),
            ion_viscous_physical_dissipation_j: weighted(
                a.ion_viscous_physical_dissipation_j,
                b.ion_viscous_physical_dissipation_j,
                f.ion_viscous_physical_dissipation_j,
            ),
            source_numerical_damping_removed_j: weighted(
                a.source_numerical_damping_removed_j,
                b.source_numerical_damping_removed_j,
                f.source_numerical_damping_removed_j,
            ),
            ion_viscous_numerical_damping_thermalized_j: weighted(
                a.ion_viscous_numerical_damping_thermalized_j,
                b.ion_viscous_numerical_damping_thermalized_j,
                f.ion_viscous_numerical_damping_thermalized_j,
            ),
            radiation_j: weighted(a.radiation_j, b.radiation_j, f.radiation_j),
            sheath_j: weighted(a.sheath_j, b.sheath_j, f.sheath_j),
            population_wall_j: weighted(
                a.population_wall_j,
                b.population_wall_j,
                f.population_wall_j,
            ),
            neutral_conduction_wall_j: weighted(
                a.neutral_conduction_wall_j,
                b.neutral_conduction_wall_j,
                f.neutral_conduction_wall_j,
            ),
            angular_wall_energy_j: weighted(
                a.angular_wall_energy_j,
                b.angular_wall_energy_j,
                f.angular_wall_energy_j,
            ),
            thermal_force_work_j: weighted(
                a.thermal_force_work_j,
                b.thermal_force_work_j,
                f.thermal_force_work_j,
            ),
            applied_angular_impulse_kg_m2_s: weighted(
                a.applied_angular_impulse_kg_m2_s,
                b.applied_angular_impulse_kg_m2_s,
                f.applied_angular_impulse_kg_m2_s,
            ),
            wall_angular_impulse_kg_m2_s: weighted(
                a.wall_angular_impulse_kg_m2_s,
                b.wall_angular_impulse_kg_m2_s,
                f.wall_angular_impulse_kg_m2_s,
            ),
        };
        let nonnegative = q
            .source_physical_heat_j
            .into_iter()
            .chain(q.pair_physical_heat_j)
            .chain([
                q.ion_viscous_physical_dissipation_j,
                q.radiation_j,
                q.sheath_j,
                q.population_wall_j,
                q.angular_wall_energy_j,
            ]);
        if nonnegative.into_iter().any(|x| !x.is_finite() || x < 0.0) {
            return Err(StepError::StepTooLarge);
        }
        if [
            q.supply_j,
            q.ion_viscous_physical_dissipation_j,
            q.source_numerical_damping_removed_j,
            q.ion_viscous_numerical_damping_thermalized_j,
            q.radiation_j,
            q.sheath_j,
            q.population_wall_j,
            q.neutral_conduction_wall_j,
            q.angular_wall_energy_j,
            q.thermal_force_work_j,
            q.applied_angular_impulse_kg_m2_s,
            q.wall_angular_impulse_kg_m2_s,
        ]
        .into_iter()
        .chain(q.reaction_constraint_impulse_kg_m_s)
        .any(|x| !x.is_finite())
        {
            return Err(StepError::StepTooLarge);
        }
        Ok(q)
    }
}
#[derive(Debug)]
pub struct Report {
    pub theta: f64,
    pub limiting_heat: Option<HeatLimit>,
    pub affine_isotope_identity_error_particles: [f64; 2],
    pub affine_isotope_roundoff_bound_particles: [f64; 2],
    pub ledger: Ledger,
    /// Full step, first half, second half: unmodified branch diagnostics.
    pub branches: [SharedReport; 3],
    pub nonlinear_iterations: usize,
    pub maximum_normalized_residual: f64,
    pub energy_change_j: f64,
    pub isotope_change_particles: [f64; 2],
    pub angular_change_kg_m2_s: f64,
    pub angular_residual_kg_m2_s: f64,
    pub raw_energy_defect_j: f64,
    pub modeled_energy_residual_j: f64,
    pub affine_energy_identity_error_j: f64,
    pub affine_energy_roundoff_bound_j: f64,
    pub affine_angular_identity_error_kg_m2_s: f64,
    pub affine_angular_roundoff_bound_kg_m2_s: f64,
}
fn inventories(g: &Grid, cells: &[Cell]) -> [f64; 4] {
    let mut v = [0.0; 4];
    for (i, c) in cells.iter().enumerate() {
        let volume = g.volume(i);
        let ions = c.ion_densities();
        v[0] += volume * c.energy_j_m3();
        v[1] += volume
            * g.centers[i][0]
            * (c.electron_density_m3 * c.ion_mass() * c.ion_azimuthal_velocity_m_s
                + c.neutrals
                    .iter()
                    .zip(MASSES)
                    .map(|(n, m)| n.number_density_m3 * m * n.velocity_m_s[1])
                    .sum::<f64>());
        for s in 0..2 {
            v[2 + s] += volume * (ions[s] + c.neutrals[s].number_density_m3);
        }
    }
    v
}
fn identity(actual: f64, expected: f64, operands: f64, n: usize) -> Result<(f64, f64), StepError> {
    // Conservative encoding, decoding, products and inventory summation roundoff.
    let operations = 128.0 * (n as f64 + 1.0);
    let u = operations * f64::EPSILON;
    let bound = (u / (1.0 - u)) * operands;
    let error = actual - expected;
    if !error.is_finite() || !bound.is_finite() || u >= 1.0 || error.abs() > bound {
        return Err("extrapolated affine inventory identity failed".into());
    }
    Ok((error, bound))
}
pub fn advance<F>(
    grid: &Grid,
    cells: &mut [Cell],
    time: f64,
    dt: f64,
    peak: f64,
    b: f64,
    slip: bool,
    coefficients: F,
) -> Result<Report, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_mode(grid, cells, time, dt, peak, b, slip, coefficients, false)
}
/// Experimental whole-step heat limiting; state admissibility still rejects the step.
pub fn advance_heat_limited<F>(
    grid: &Grid,
    cells: &mut [Cell],
    time: f64,
    dt: f64,
    peak: f64,
    b: f64,
    slip: bool,
    coefficients: F,
) -> Result<Report, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    advance_mode(grid, cells, time, dt, peak, b, slip, coefficients, true)
}
fn advance_mode<F>(
    grid: &Grid,
    cells: &mut [Cell],
    time: f64,
    dt: f64,
    peak: f64,
    b: f64,
    slip: bool,
    mut coefficients: F,
    limited: bool,
) -> Result<Report, StepError>
where
    F: FnMut(&Cell) -> Result<Coefficients, String>,
{
    if !b.is_finite() {
        return Err("invalid magnetic field".into());
    }
    advance_with_mode(grid, cells, time, dt, peak, limited, |state, current, h| {
        crate::discharge_coupled::advance_spatial(
            grid,
            state,
            current,
            b,
            h,
            slip,
            &mut coefficients,
        )
    })
}
#[cfg(test)]
fn advance_with<F>(
    g: &Grid,
    cells: &mut [Cell],
    time: f64,
    dt: f64,
    peak: f64,
    step: F,
) -> Result<Report, StepError>
where
    F: FnMut(&mut [Cell], f64, f64) -> Result<SharedReport, StepError>,
{
    advance_with_mode(g, cells, time, dt, peak, false, step)
}
fn advance_with_mode<F>(
    g: &Grid,
    cells: &mut [Cell],
    time: f64,
    dt: f64,
    peak: f64,
    limited: bool,
    mut step: F,
) -> Result<Report, StepError>
where
    F: FnMut(&mut [Cell], f64, f64) -> Result<SharedReport, StepError>,
{
    if cells.len() != g.centers.len()
        || cells.is_empty()
        || !dt.is_finite()
        || dt <= 0.0
        || dt * 0.5 == 0.0
        || !time.is_finite()
        || time < 0.0
        || !(time + dt).is_finite()
        || time + dt <= time
    {
        return Err("invalid extrapolation schedule or grid".into());
    }
    for c in cells.iter() {
        c.validate()?;
    }
    if !crate::discharge_neutral::supports_exchange(g, cells)? {
        return Err("unsupported initial Bruno state".into());
    }
    let currents = [
        pulse(time + dt * 0.5, peak)?,
        pulse(time + dt * 0.25, peak)?,
        pulse(time + dt * 0.75, peak)?,
    ];
    let old = inventories(g, cells);
    let mut full = cells.to_vec();
    let mut halves = cells.to_vec();
    let f = step(&mut full, currents[0], dt)?;
    let a = step(&mut halves, currents[1], dt * 0.5)?;
    for c in full.iter().chain(&halves) {
        c.validate().map_err(|_| StepError::StepTooLarge)?;
    }
    let middle = inventories(g, &halves);
    let middle_state = halves.clone();
    let b = step(&mut halves, currents[2], dt * 0.5)?;
    for c in &halves {
        c.validate().map_err(|_| StepError::StepTooLarge)?;
    }
    let end = inventories(g, &halves);
    let coarse = inventories(g, &full);
    let mut heats = Vec::new();
    let mut constrain = |channel, component, cell, a, b, f| {
        heats.push(HeatConstraint {
            values: [a, b, f],
            location: HeatLimit {
                channel,
                component,
                cell,
            },
        });
    };
    // Production source reports carry every fluid's local physical heat.
    // Zero-length reports occur only in the private manufactured-step tests.
    let heat_lengths = [
        f.source.cell_physical_heat_j.len(),
        a.source.cell_physical_heat_j.len(),
        b.source.cell_physical_heat_j.len(),
    ];
    if heat_lengths.iter().any(|n| *n != 0) {
        if heat_lengths.iter().any(|n| *n != cells.len()) {
            return Err("inconsistent per-cell physical heat reports".into());
        }
        for i in 0..cells.len() {
            for fluid in 0..4 {
                constrain(
                    "cell_fluid",
                    fluid,
                    Some(i),
                    a.source.cell_physical_heat_j[i][fluid],
                    b.source.cell_physical_heat_j[i][fluid],
                    f.source.cell_physical_heat_j[i][fluid],
                );
            }
        }
    }
    let lengths = [
        f.source.cell_dissipation.len(),
        a.source.cell_dissipation.len(),
        b.source.cell_dissipation.len(),
    ];
    if lengths.iter().any(|n| *n != 0) {
        if lengths.iter().any(|n| *n != cells.len()) {
            return Err("inconsistent per-cell dissipation reports".into());
        }
        for i in 0..cells.len() {
            for p in 0..5 {
                let channels = |r: &SharedReport| {
                    [
                        r.source.cell_dissipation[i].perpendicular_pair_heat_j[p],
                        r.source.cell_dissipation[i].parallel_pair_heat_j[p],
                    ]
                };
                for k in 0..2 {
                    constrain(
                        if k == 0 {
                            "perpendicular_pair"
                        } else {
                            "parallel_pair"
                        },
                        p,
                        Some(i),
                        channels(&a)[k],
                        channels(&b)[k],
                        channels(&f)[k],
                    );
                }
            }
        }
    }
    for channel in 0..4 {
        let heat = |r: &SharedReport| match channel {
            0 => r.source.angular_viscous_heat_j,
            1 => r.source.hd_angular_heat_j,
            2 => r.source.hd_meridional_heat_j,
            _ => r.source.balanced_reaction_heat_j,
        };
        for s in 0..2 {
            constrain(
                [
                    "angular_viscous",
                    "hd_angular",
                    "hd_meridional",
                    "balanced_reaction",
                ][channel],
                s,
                None,
                heat(&a)[s],
                heat(&b)[s],
                heat(&f)[s],
            );
        }
    }
    let ledgers = [
        Ledger::from_branch(&a),
        Ledger::from_branch(&b),
        Ledger::from_branch(&f),
    ];
    for r in [&a, &b, &f] {
        if r.source
            .pair_heat_j
            .iter()
            .any(|x| !x.is_finite() || *x < 0.0)
        {
            return Err(StepError::StepTooLarge);
        }
        // Validate signed branch quantities as well, even at the exact H endpoint.
        Ledger::combine(
            Ledger::from_branch(r),
            Ledger::default(),
            Ledger::default(),
            0.0,
        )?;
    }
    for k in 0..14 {
        let heat = |l: &Ledger| match k {
            0..=3 => l.source_physical_heat_j[k],
            4..=8 => l.pair_physical_heat_j[k - 4],
            9 => l.ion_viscous_physical_dissipation_j,
            10 => l.radiation_j,
            11 => l.sheath_j,
            12 => l.population_wall_j,
            _ => l.angular_wall_energy_j,
        };
        let channel = match k {
            0..=3 => "source_fluid",
            4..=8 => "pair_total",
            9 => "ion_viscous",
            10 => "radiation",
            11 => "sheath",
            12 => "population_wall",
            _ => "angular_wall",
        };
        let component = if k < 4 {
            k
        } else if k < 9 {
            k - 4
        } else {
            0
        };
        constrain(
            channel,
            component,
            None,
            heat(&ledgers[0]),
            heat(&ledgers[1]),
            heat(&ledgers[2]),
        );
    }
    let (theta, limiting_heat) = select_theta(&heats, limited)?;
    let next = halves
        .iter()
        .zip(&full)
        .map(|(h, f)| {
            if theta == 0.0 {
                Ok(*h)
            } else {
                Conserved::blended(Conserved::encode(h), Conserved::encode(f), theta).decode()
            }
        })
        .collect::<Result<Vec<_>, _>>()?;
    if !crate::discharge_neutral::supports_exchange(g, &next)
        .map_err(|_| StepError::StepTooLarge)?
    {
        return Err(StepError::StepTooLarge);
    }
    let ledger = Ledger::combine(
        Ledger::from_branch(&a),
        Ledger::from_branch(&b),
        Ledger::from_branch(&f),
        theta,
    )?;
    let actual = inventories(g, &next);
    let change = std::array::from_fn::<_, 4, _>(|k| actual[k] - old[k]);
    let mut errors = [0.0; 4];
    let mut bounds = [0.0; 4];
    for k in 0..4 {
        let expected = blend(
            middle[k] - old[k],
            end[k] - middle[k],
            coarse[k] - old[k],
            theta,
        );
        // Use absolute angular contributions, since counter-rotation can cancel.
        let magnitude = |state: &[Cell]| {
            if k != 1 {
                inventories(g, state)[k].abs()
            } else {
                state
                    .iter()
                    .enumerate()
                    .map(|(i, c)| {
                        g.volume(i)
                            * g.centers[i][0]
                            * ((c.electron_density_m3
                                * c.ion_mass()
                                * c.ion_azimuthal_velocity_m_s)
                                .abs()
                                + c.neutrals
                                    .iter()
                                    .zip(MASSES)
                                    .map(|(n, m)| {
                                        (n.number_density_m3 * m * n.velocity_m_s[1]).abs()
                                    })
                                    .sum::<f64>())
                    })
                    .sum()
            }
        };
        let operands = 3.0 * magnitude(cells)
            + magnitude(&next)
            + 4.0 * magnitude(&middle_state)
            + 2.0 * magnitude(&halves)
            + magnitude(&full);
        (errors[k], bounds[k]) = identity(change[k], expected, operands, cells.len())?;
    }
    let raw = change[0] - ledger.supply_j
        + ledger.radiation_j
        + ledger.sheath_j
        + ledger.population_wall_j
        + ledger.neutral_conduction_wall_j
        + ledger.angular_wall_energy_j;
    let modeled = raw + ledger.source_numerical_damping_removed_j - ledger.thermal_force_work_j;
    if !raw.is_finite() || !modeled.is_finite() {
        return Err("nonfinite extrapolated energy account".into());
    }
    let angular_residual =
        change[1] + ledger.wall_angular_impulse_kg_m2_s - ledger.applied_angular_impulse_kg_m2_s;
    let branches = [f, a, b];
    let nonlinear_iterations = branches.iter().map(|r| r.nonlinear_iterations).sum();
    let maximum_normalized_residual = branches
        .iter()
        .flat_map(|r| {
            [
                r.source.relative_residual,
                r.spatial.continuity_residual,
                r.spatial.momentum_residual,
                r.spatial.energy_residual,
                r.plasma.max_newton_relative_residual,
                r.plasma.diffusion_relative_residual,
                r.ion_viscosity.diffusion_relative_residual,
                r.ion_viscosity.angular_momentum_relative_residual,
                r.heavy_particle_relative_residual,
            ]
        })
        .map(f64::abs)
        .fold(0.0_f64, f64::max);
    cells.copy_from_slice(&next);
    Ok(Report {
        theta,
        limiting_heat,
        affine_isotope_identity_error_particles: [errors[2], errors[3]],
        affine_isotope_roundoff_bound_particles: [bounds[2], bounds[3]],
        ledger,
        branches,
        nonlinear_iterations,
        maximum_normalized_residual,
        energy_change_j: change[0],
        isotope_change_particles: [change[2], change[3]],
        angular_change_kg_m2_s: change[1],
        angular_residual_kg_m2_s: angular_residual,
        raw_energy_defect_j: raw,
        modeled_energy_residual_j: modeled,
        affine_energy_identity_error_j: errors[0],
        affine_energy_roundoff_bound_j: bounds[0],
        affine_angular_identity_error_kg_m2_s: errors[1],
        affine_angular_roundoff_bound_kg_m2_s: bounds[1],
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn grid() -> Grid {
        Grid::new(
            crate::discharge::Geometry {
                radius: 0.02,
                length: 0.04,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            2,
            2,
        )
        .unwrap()
    }
    fn close(a: f64, b: f64) {
        assert!(
            (a - b).abs() <= 2e-13 * a.abs().max(b.abs()).max(1e-100),
            "{a} != {b}"
        );
    }
    fn fixture(g: &Grid) -> Vec<Cell> {
        (0..g.centers.len())
            .map(|i| {
                let mut c = Cell::published_cold();
                c.ion_h_fraction = [0.0, 1.0, 0.2, 0.7][i];
                c.ion_azimuthal_velocity_m_s = 30.0 + i as f64;
                for s in 0..2 {
                    c.neutrals[s].number_density_m3 *= 1.0 + 0.1 * (i + s) as f64;
                    c.neutrals[s].velocity_m_s = [2.0, -10.0 + s as f64, 3.0];
                }
                c
            })
            .collect()
    }
    #[test]
    fn heterogeneous_roundtrip_and_affine_inventories() {
        let g = grid();
        let old = fixture(&g);
        for c in &old {
            let back = Conserved::encode(c).decode().unwrap();
            close(back.energy_j_m3(), c.energy_j_m3());
            close(back.ion_h_fraction, c.ion_h_fraction);
            close(back.ion_temperature_ev, c.ion_temperature_ev);
            for s in 0..2 {
                close(
                    back.neutrals[s].temperature_ev,
                    c.neutrals[s].temperature_ev,
                );
            }
        }
        let mut h = old.clone();
        let mut f = old.clone();
        for c in &mut h {
            c.electron_density_m3 *= 1.02;
            c.neutrals[0].velocity_m_s[1] *= 1.1;
        }
        for c in &mut f {
            c.electron_density_m3 *= 1.03;
            c.neutrals[0].velocity_m_s[1] *= 1.15;
        }
        let next = h
            .iter()
            .zip(&f)
            .map(|(h, f)| {
                Conserved::extrapolate(Conserved::encode(h), Conserved::encode(f))
                    .decode()
                    .unwrap()
            })
            .collect::<Vec<_>>();
        let (a, b, n) = (
            inventories(&g, &h),
            inventories(&g, &f),
            inventories(&g, &next),
        );
        for k in 0..4 {
            close(n[k], endpoint(a[k], b[k]));
        }
        close(endpoint(0.75 * f64::MAX, 0.6 * f64::MAX) / f64::MAX, 0.9);
    }
    fn decay(cells: &mut [Cell], _: f64, h: f64) -> Result<SharedReport, StepError> {
        for c in cells {
            c.electron_temperature_ev /= 1.0 + h;
        }
        Ok(SharedReport {
            nonlinear_iterations: 2,
            ..SharedReport::default()
        })
    }
    #[test]
    fn propagated_be_decay_has_second_order_and_stiff_rejection_rolls_back() {
        let g = grid();
        let run = |n: usize| {
            let mut cells = vec![Cell::published_cold(); 4];
            for i in 0..n {
                let r = advance_with(
                    &g,
                    &mut cells,
                    i as f64 / n as f64,
                    1.0 / n as f64,
                    0.0,
                    decay,
                )
                .unwrap();
                assert_eq!(r.nonlinear_iterations, 6);
            }
            cells[0].electron_temperature_ev / 0.25
        };
        let (a, b, c) = (run(20), run(40), run(80));
        assert!((3.7..4.3).contains(&((a - b) / (b - c))));
        assert!((c - (-1.0_f64).exp()).abs() < 2e-5);
        let mut cells = fixture(&g);
        let old = cells.clone();
        assert!(matches!(
            advance_with(&g, &mut cells, 0.0, 5.0, 0.0, decay),
            Err(StepError::StepTooLarge)
        ));
        assert_eq!(cells, old);
    }
    #[test]
    fn branch_times_heat_rejection_and_invalid_inputs() {
        let g = grid();
        let mut cells = fixture(&g);
        let mut calls = Vec::new();
        let r = advance_with(&g, &mut cells, 0.001, 0.0004, 12.0, |_, current, h| {
            calls.push((current, h));
            Ok(SharedReport::default())
        })
        .unwrap();
        assert_eq!(
            calls,
            vec![
                (pulse(0.0012, 12.0).unwrap(), 0.0004),
                (pulse(0.0011, 12.0).unwrap(), 0.0002),
                (pulse(0.0013, 12.0).unwrap(), 0.0002)
            ]
        );
        assert_eq!(r.energy_change_j, 0.0);
        let old = cells.clone();
        let mut call = 0;
        assert!(matches!(
            advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, |_, _, _| {
                call += 1;
                let mut r = SharedReport::default();
                r.source.heat_j[0] = if call == 1 { 5.0 } else { 1.0 };
                Ok(r)
            }),
            Err(StepError::StepTooLarge)
        ));
        assert_eq!(cells, old);
        for dt in [0.0, -1.0, f64::NAN] {
            assert!(matches!(
                advance_with(&g, &mut cells, 0.0, dt, 0.0, decay),
                Err(StepError::Model(_))
            ));
        }
        cells[0].electron_density_m3 = -1.0;
        assert!(matches!(
            advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, decay),
            Err(StepError::Model(_))
        ));
    }
    #[test]
    fn cold_start_angular_heat_rejection_preserves_state() {
        let g = grid();
        let mut cells = fixture(&g);
        let old = cells.clone();
        // Actual nonnegative branch integrals from the 0.5 ns cold pilot.
        let heat = [
            6.834931459124888e-32,
            1.523157240756025e-33,
            2.669802926348168e-32,
        ];
        let mut call = 0;
        let result = advance_with(&g, &mut cells, 0.0, 5e-10, 960.0, |_, _, _| {
            let mut r = SharedReport::default();
            r.source.angular_viscous_heat_j[0] = heat[call];
            call += 1;
            Ok(r)
        });
        assert!(matches!(result, Err(StepError::StepTooLarge)));
        assert_eq!(cells, old);
    }
    #[test]
    fn cell_negative_pair_cannot_hide_in_positive_global_heat() {
        let g = grid();
        let mut cells = fixture(&g);
        let old = cells.clone();
        let mut call = 0;
        let result = advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, |_, _, _| {
            call += 1;
            let mut r = SharedReport::default();
            r.source.cell_dissipation =
                vec![crate::discharge_dynamic_grid::CellDissipation::default(); 4];
            r.source.heat_j = [100.0; 4];
            r.source.pair_heat_j = [100.0; 5];
            r.source.cell_dissipation[0].perpendicular_pair_heat_j[0] =
                if call == 1 { 5.0 } else { 1.0 };
            Ok(r)
        });
        assert!(matches!(result, Err(StepError::StepTooLarge)));
        assert_eq!(cells, old);
    }
    #[test]
    fn cell_negative_total_heat_cannot_hide_in_positive_global_heat() {
        let g = grid();
        let mut cells = fixture(&g);
        let old = cells.clone();
        let mut call = 0;
        let result = advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, |_, _, _| {
            call += 1;
            let mut r = SharedReport::default();
            r.source.cell_physical_heat_j = vec![[100.0; 4]; 4];
            r.source.cell_physical_heat_j[0][0] = if call == 1 { 5.0 } else { 1.0 };
            r.source.heat_j = [1000.0; 4];
            Ok(r)
        });
        assert!(matches!(result, Err(StepError::StepTooLarge)));
        assert_eq!(cells, old);
    }
    #[test]
    fn integrated_ledger_keeps_signed_channels_and_branch_residuals() {
        let g = grid();
        let mut cells = fixture(&g);
        let mut call = 0;
        let r = advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, |_, _, _| {
            call += 1;
            let mut r = SharedReport::default();
            let x = call as f64;
            r.source.boundary_energy_j = x;
            r.source.numerical_damping_j = -x;
            r.ion_viscosity.numerical_damping_j = 10.0 * x;
            r.neutral_diffusion.wall_conductive_heat_j = -2.0 * x;
            r.source.neutral_thermal_force_work_j = -3.0 * x;
            r.source.balanced_reaction_constraint_impulse_kg_m_s = [-x, x];
            r.plasma.reaction_constraint_impulse_kg_m_s = [2.0 * x, -2.0 * x];
            r.source.relative_residual = x * 1e-10;
            r.source.energy_residual_j = x;
            Ok(r)
        })
        .unwrap();
        close(r.ledger.supply_j, 9.0);
        close(r.ledger.source_numerical_damping_removed_j, -9.0);
        close(r.ledger.ion_viscous_numerical_damping_thermalized_j, 90.0);
        close(r.ledger.reaction_constraint_impulse_kg_m_s[0], 9.0);
        close(r.ledger.reaction_constraint_impulse_kg_m_s[1], -9.0);
        close(r.raw_energy_defect_j, -27.0);
        close(r.modeled_energy_residual_j, -9.0);
        assert_eq!(r.branches[2].source.energy_residual_j, 3.0);
        close(r.maximum_normalized_residual, 3e-10);
    }
    #[test]
    fn unsupported_candidate_retries_but_initial_domain_is_terminal() {
        let g = grid();
        let mut cells = fixture(&g);
        let old = cells.clone();
        let mut call = 0;
        let r = advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, |state, _, _| {
            call += 1;
            // Individually supported branches, unsupported extrapolated temperature.
            for c in state {
                for n in &mut c.neutrals {
                    n.temperature_ev = if call == 1 { 0.006 } else { 0.005 };
                }
            }
            Ok(SharedReport::default())
        });
        assert!(matches!(r, Err(StepError::StepTooLarge)));
        assert_eq!(cells, old);
        for n in &mut cells[0].neutrals {
            n.temperature_ev = 1e-8;
        }
        assert!(matches!(
            advance_with(&g, &mut cells, 0.0, 1e-10, 0.0, decay),
            Err(StepError::Model(_))
        ));
    }
    #[test]
    fn real_spatial_cold_rejection_and_rotating_admission() {
        let g = grid();
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        // Resolving the formerly discarded transport exposes signed heat
        // quadrature at a zero-drift start. The base stage still admits it.
        let initial = vec![Cell::published_cold(); 4];
        let mut base = initial.clone();
        crate::discharge_coupled::advance_spatial(&g, &mut base, 0., 0., 1e-12, false, |c| {
            crate::discharge_coefficients::evaluate(c.coefficients_state(0.), &table)
        })
        .unwrap();
        let mut cold = initial.clone();
        assert!(matches!(
            advance(&g, &mut cold, 0., 1e-12, 0., 0., false, |c| {
                crate::discharge_coefficients::evaluate(c.coefficients_state(0.), &table)
            }),
            Err(StepError::StepTooLarge)
        ));
        assert_eq!(cold, initial);
        for te in [0.25, 3.0] {
            let mut cells = vec![Cell::published_cold(); 4];
            for c in &mut cells {
                c.electron_temperature_ev = te;
                c.ion_azimuthal_velocity_m_s = 40.;
                c.neutrals[0].velocity_m_s[1] = 30.;
                c.neutrals[1].velocity_m_s[1] = 20.;
            }
            let r = advance(&g, &mut cells, 0.0, 1e-12, 0.0, 0.0, false, |c| {
                crate::discharge_coefficients::evaluate(c.coefficients_state(0.0), &table)
            })
            .unwrap_or_else(|e| panic!("Te={te}: {e:?}"));
            assert!(r.nonlinear_iterations > 0);
            assert!(r.ledger.radiation_j > 0.0);
            assert!(r.affine_energy_identity_error_j.abs() <= r.affine_energy_roundoff_bound_j);
            close(
                r.modeled_energy_residual_j,
                r.raw_energy_defect_j + r.ledger.source_numerical_damping_removed_j
                    - r.ledger.thermal_force_work_j,
            );
        }
    }
    fn constraint(values: [f64; 3], component: usize) -> HeatConstraint {
        HeatConstraint {
            values,
            location: HeatLimit {
                channel: "test",
                component,
                cell: Some(0),
            },
        }
    }
    #[test]
    fn limiter_bounds_cold_endpoints_extremes_and_invalid_branches() {
        let cold = constraint(
            [
                1.523157240756025e-33,
                2.669802926348168e-32,
                6.834931459124888e-32,
            ],
            0,
        );
        let (theta, limit) = select_theta(&[cold], true).unwrap();
        close(theta, 0.7032769244317788);
        assert_eq!(limit.unwrap().component, 0);
        assert!(
            blend(
                1.523157240756025e-33,
                2.669802926348168e-32,
                6.834931459124888e-32,
                theta
            ) >= 0.0
        );
        for values in [
            [0., 0., 1.],
            [0., 0., 0.],
            [1., 1., 2.],
            [1., 1., 5.],
            [f64::from_bits(1), f64::from_bits(1), f64::from_bits(5)],
            [0.3 * f64::MAX, 0.3 * f64::MAX, f64::MAX],
        ] {
            let (t, _) = select_theta(&[constraint(values, 0)], true).unwrap();
            assert!((0.0..=1.0).contains(&t));
            assert!(blend(values[0], values[1], values[2], t).is_finite());
            assert!(blend(values[0], values[1], values[2], t) >= 0.0);
        }
        assert_eq!(
            select_theta(&[constraint([0., 0., 1.], 0)], true)
                .unwrap()
                .0,
            0.
        );
        assert_eq!(
            select_theta(&[constraint([1., 1., 2.], 0)], true)
                .unwrap()
                .0,
            1.
        );
        close(
            select_theta(
                &[constraint([1., 1., 5.], 0), constraint([1., 0., 5.], 1)],
                true,
            )
            .unwrap()
            .0,
            0.25,
        );
        for bad in [-1., f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            for k in 0..3 {
                let mut values = [1.; 3];
                values[k] = bad;
                assert!(select_theta(&[constraint(values, 0)], true).is_err());
            }
        }
        assert_eq!(blend(0.2, 0.3, 9., 0.), 0.2 + 0.3);
        assert_eq!(
            blend(0.2, 0.3, 0.1, 1.).to_bits(),
            weighted(0.2, 0.3, 0.1).to_bits()
        );
    }
    #[test]
    fn limited_local_constraints_signed_ledgers_and_transactionality() {
        let g = grid();
        for kind in 0..3 {
            let mut cells = fixture(&g);
            let mut call = 0;
            let r = advance_with_mode(&g, &mut cells, 0., 1e-10, 0., true, |_, _, _| {
                let x = [5., 1., 1.][call];
                call += 1;
                let mut r = SharedReport::default();
                r.source.heat_j = [100.; 4];
                r.source.pair_heat_j = [100.; 5];
                r.source.cell_physical_heat_j = vec![[100.; 4]; 4];
                r.source.cell_dissipation =
                    vec![crate::discharge_dynamic_grid::CellDissipation::default(); 4];
                match kind {
                    0 => r.source.cell_physical_heat_j[2][3] = x,
                    1 => r.source.cell_dissipation[2].perpendicular_pair_heat_j[3] = x,
                    _ => r.source.cell_dissipation[2].parallel_pair_heat_j[3] = x,
                }
                r.source.numerical_damping_j = -x;
                r.ion_viscosity.numerical_damping_j = -2. * x;
                r.source.neutral_thermal_force_work_j = -3. * x;
                r.neutral_diffusion.wall_conductive_heat_j = -4. * x;
                Ok(r)
            })
            .unwrap();
            close(r.theta, 2. / 3.);
            assert_eq!(r.limiting_heat.unwrap().cell, Some(2));
            close(
                r.ledger.source_numerical_damping_removed_j,
                blend(-1., -1., -5., r.theta),
            );
            close(
                r.ledger.thermal_force_work_j,
                blend(-3., -3., -15., r.theta),
            );
            close(
                r.ledger.ion_viscous_numerical_damping_thermalized_j,
                blend(-2., -2., -10., r.theta),
            );
            close(
                r.ledger.neutral_conduction_wall_j,
                blend(-4., -4., -20., r.theta),
            );
            assert_eq!(r.branches[0].source.numerical_damping_j, -5.);
        }
        for kind in 0..7 {
            let mut cells = fixture(&g);
            let old = cells.clone();
            let mut call = 0;
            let result = advance_with_mode(&g, &mut cells, 0., 1e-10, 0., true, |state, _, _| {
                call += 1;
                let mut r = SharedReport::default();
                match kind {
                    0 => r.source.cell_physical_heat_j = vec![[0.; 4]; 1],
                    1 => {
                        r.source.cell_dissipation =
                            vec![crate::discharge_dynamic_grid::CellDissipation::default(); 1]
                    }
                    2 => r.source.heat_j[0] = -1.,
                    3 => r.source.numerical_damping_j = f64::NAN,
                    4 => return Err(StepError::StepTooLarge),
                    5 => {
                        for c in state {
                            c.electron_temperature_ev = if call == 1 { 10. } else { 1. };
                        }
                    }
                    _ => {
                        for c in state {
                            for n in &mut c.neutrals {
                                n.temperature_ev = if call == 1 { 0.006 } else { 0.005 };
                            }
                        }
                    }
                }
                Ok(r)
            });
            assert!(result.is_err(), "kind={kind}");
            assert_eq!(cells, old);
        }
    }
    #[test]
    fn matching_nontrivial_state_ledgers_and_exact_half_endpoint() {
        let g = grid();
        for full_heat in [0., 5., 1e300] {
            let mut cells = fixture(&g);
            for (i, c) in cells.iter_mut().enumerate() {
                c.ion_azimuthal_velocity_m_s *= if i % 2 == 0 { -1. } else { 1. };
            }
            let initial = inventories(&g, &cells);
            let mut call = 0;
            let mut half_endpoint = Vec::new();
            let r = advance_with_mode(&g, &mut cells, 0., 0.01, 0., true, |state, _, h| {
                let old = inventories(&g, state);
                for c in state.iter_mut() {
                    let ions = c.ion_densities();
                    let added = [h * 1e12, h * 2e12];
                    c.electron_density_m3 += added.iter().sum::<f64>();
                    c.ion_h_fraction = (ions[0] + added[0]) / c.electron_density_m3;
                    for s in 0..2 {
                        c.neutrals[s].number_density_m3 -= added[s];
                    }
                    c.electron_temperature_ev /= 1. + h;
                    c.ion_azimuthal_velocity_m_s += 100. * h;
                    c.neutrals[0].velocity_m_s[1] -= 30. * h;
                }
                let new = inventories(&g, state);
                let mut r = SharedReport::default();
                r.source.boundary_energy_j = new[0] - old[0];
                r.applied_angular_impulse_kg_m2_s = new[1] - old[1];
                r.source.angular_viscous_heat_j[0] = if call == 0 {
                    full_heat
                } else if full_heat > 1e200 {
                    0.
                } else {
                    1.
                };
                call += 1;
                if call == 3 {
                    half_endpoint = state.to_vec();
                }
                Ok(r)
            })
            .unwrap();
            if full_heat > 1e200 {
                assert_eq!(r.theta, 0.);
                assert_eq!(cells, half_endpoint);
            }
            let end = inventories(&g, &cells);
            assert!(
                (end[0] - initial[0] - r.ledger.supply_j).abs() <= r.affine_energy_roundoff_bound_j
            );
            assert!(r.angular_residual_kg_m2_s.abs() <= r.affine_angular_roundoff_bound_kg_m2_s);
            for s in 0..2 {
                assert!(
                    (end[2 + s] - initial[2 + s]).abs()
                        <= r.affine_isotope_roundoff_bound_particles[s]
                );
                assert!(
                    r.affine_isotope_identity_error_particles[s].abs()
                        <= r.affine_isotope_roundoff_bound_particles[s]
                );
            }
        }
    }
    #[test]
    fn active_limited_manufactured_decay_measures_first_order() {
        let g = grid();
        let run = |n: usize| {
            let mut cells = vec![Cell::published_cold(); 4];
            for i in 0..n {
                let mut call = 0;
                let r = advance_with_mode(
                    &g,
                    &mut cells,
                    i as f64 / n as f64,
                    1. / n as f64,
                    0.,
                    true,
                    |state, current, h| {
                        let mut r = decay(state, current, h)?;
                        r.source.angular_viscous_heat_j[0] = if call == 0 { 5. } else { 1. };
                        call += 1;
                        Ok(r)
                    },
                )
                .unwrap();
                close(r.theta, 2. / 3.);
            }
            cells[0].electron_temperature_ev / 0.25
        };
        let (a, b, c) = (run(80), run(160), run(320));
        let ratio = (a - b) / (b - c);
        eprintln!(
            "active limited manufactured decay refinement ratio={ratio:.10}, order={:.10}",
            ratio.log2()
        );
        assert!((1.9..2.1).contains(&ratio));
    }
    #[test]
    fn cold_tuple_step_and_inactive_mode_match_strict() {
        let g = grid();
        for cold in [false, true] {
            let run = |limited| {
                let mut cells = fixture(&g);
                let mut call = 0;
                let r = advance_with_mode(
                    &g,
                    &mut cells,
                    0.,
                    0.01,
                    0.,
                    limited,
                    |state, current, h| {
                        let mut r = decay(state, current, h)?;
                        if cold {
                            r.source.angular_viscous_heat_j[0] = [
                                6.834931459124888e-32,
                                1.523157240756025e-33,
                                2.669802926348168e-32,
                            ][call];
                        }
                        call += 1;
                        Ok(r)
                    },
                );
                (cells, r)
            };
            let (limited_state, limited) = run(true);
            let limited = limited.unwrap();
            if cold {
                close(limited.theta, 0.7032769244317788);
                assert_eq!(limited.limiting_heat.unwrap().channel, "angular_viscous");
                assert!(run(false).1.is_err());
            } else {
                let (strict_state, strict) = run(false);
                let strict = strict.unwrap();
                assert_eq!(limited.theta, 1.);
                assert_eq!(limited_state, strict_state);
                assert_eq!(
                    limited.energy_change_j.to_bits(),
                    strict.energy_change_j.to_bits()
                );
                assert_eq!(
                    limited.ledger.supply_j.to_bits(),
                    strict.ledger.supply_j.to_bits()
                );
            }
        }
    }
    #[test]
    fn zero_theta_cannot_hide_invalid_full_branch() {
        let g = grid();
        for invalid in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            for bad_state in [false, true] {
                let mut cells = fixture(&g);
                let old = cells.clone();
                let mut call = 0;
                let result = advance_with_mode(&g, &mut cells, 0., 1e-10, 0., true, |state, _, _| {
                    let mut r = SharedReport::default();
                    if call == 0 {
                        // Valid half heats are zero, forcing theta=0 if admitted.
                        r.source.angular_viscous_heat_j[0] = 1.;
                        if bad_state { state[0].electron_temperature_ev = invalid; }
                        else { r.source.neutral_thermal_force_work_j = invalid; }
                    }
                    call += 1;
                    Ok(r)
                });
                assert!(result.is_err());
                assert_eq!(cells, old);
            }
        }
    }
}
