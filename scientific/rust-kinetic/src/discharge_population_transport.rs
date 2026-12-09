//! Conservative population-energy transport for the new coupled discharge path.
//! Number fluxes come from the ambipolar backward-Euler solve. Ion mass follows
//! the transported charged H fraction; both ion isotopes share velocity and temperature.
//! Wall ions recycle locally as stationary 300 K atoms in their outgoing ion composition;
//! their chemical energy and remaining charged energy leave through the wall.
use crate::{
    discharge::Grid,
    discharge_state::{Cell, EV_J, KB, MASSES},
    discharge_transport::DiffusionSolution,
};

#[derive(Debug, Default)]
pub struct Report {
    pub energy_change_j: f64,
    pub wall_energy_out_j: f64,
    pub wall_angular_momentum_out_kg_m2_s: f64,
    pub wall_recycled_particles: f64,
    pub heavy_particle_relative_residual: f64,
    pub energy_ledger_residual_j: f64,
    pub max_relative_residual: f64,
    /// Transported ion kinetic energy minus reconstructed mean kinetic energy,
    /// plus neutral kinetic energy thermalized when stationary atoms are mixed.
    pub induced_mixing_heat_j: f64,
    /// Conservation residual of total neutral plus explicit ion H/D inventories.
    /// Both charged isotopes share velocity/temperature, but not neutral composition.
    pub isotope_inventory_change_particles: [f64; 2],
    pub mass_change_kg: f64,
}

/// Total neutral plus explicit charged isotope inventory.
/// Charged isotope counts are explicit and independent of local neutral composition.
pub(crate) fn represented_isotope_inventory(grid: &Grid, state: &[Cell]) -> [f64; 2] {
    std::array::from_fn(|s| {
        state
            .iter()
            .enumerate()
            .map(|(i, c)| {
                (c.neutrals[s].number_density_m3
                    + c.ion_densities()[s])
                    * grid.volume(i)
            })
            .sum()
    })
}
/// Apply density and its matching energy/angular-momentum fluxes transactionally.
/// The supplied plan must correspond to these exact pre-transport populations.
pub fn advance(
    grid: &Grid,
    cells: &mut [Cell],
    plan: &DiffusionSolution,
) -> Result<Report, String> {
    let n = cells.len();
    if n != grid.centers.len()
        || plan.values.len() != n
        || plan.cell_boundary_outflow.len() != n
        || !plan.total_boundary_outflow.is_finite()
        || plan.total_boundary_outflow < 0.0
    {
        return Err("invalid population transport dimensions or boundary inventory".into());
    }
    for c in cells.iter() {
        c.validate()?;
    }
    if plan.values.iter().any(|v| !v.is_finite() || *v <= 0.0)
        || plan
            .cell_boundary_outflow
            .iter()
            .any(|v| !v.is_finite() || *v < 0.0)
    {
        return Err("population transport requires positive density and outward wall flux".into());
    }
    let old_count: Vec<_> = cells
        .iter()
        .enumerate()
        .map(|(i, c)| c.electron_density_m3 * grid.volume(i))
        .collect();
    let new_count: Vec<_> = plan
        .values
        .iter()
        .enumerate()
        .map(|(i, v)| v * grid.volume(i))
        .collect();
    let mut outward = plan.cell_boundary_outflow.clone();
    let mut net_out = outward.clone();
    let mut incoming = vec![Vec::<(usize, f64)>::new(); n];
    for &(a, b, signed) in &plan.internal_outflow {
        if a >= n || b >= n || a == b || !signed.is_finite() {
            return Err("invalid population internal flux".into());
        }
        let (from, to, count) = if signed >= 0.0 {
            (a, b, signed)
        } else {
            (b, a, -signed)
        };
        outward[from] += count;
        incoming[to].push((from, count));
        net_out[from] += count;
        net_out[to] -= count;
    }
    let inventory: f64 = old_count.iter().sum();
    let boundary_sum: f64 = plan.cell_boundary_outflow.iter().sum();
    if (boundary_sum - plan.total_boundary_outflow).abs() > 1e-10 * inventory {
        return Err("inconsistent population wall inventory".into());
    }
    let tolerance = plan.inventory_relative_tolerance.unwrap_or(1e-8);
    if !tolerance.is_finite() || tolerance <= 0.0 || tolerance > 1e-8 {
        return Err("invalid population inventory tolerance".into());
    }
    let mut report = Report::default();
    for i in 0..n {
        let residual = (new_count[i] - old_count[i] + net_out[i]).abs() / old_count[i];
        if !residual.is_finite() || residual > tolerance {
            return Err("stale or inconsistent density and particle flux plan".into());
        }
        report.max_relative_residual = report.max_relative_residual.max(residual);
    }
    // Five specific quantities: electron thermal, ion total, signed angular
    // momentum, ion kinetic energy (diagnostic only), and charged H fraction.
    let old: Vec<[f64; 5]> = cells
        .iter()
        .enumerate()
        .map(|(i, c)| {
            let kinetic = 0.5 * c.ion_mass() * c.ion_azimuthal_velocity_m_s.powi(2);
            [
                1.5 * EV_J * c.electron_temperature_ev,
                1.5 * EV_J * c.ion_temperature_ev + kinetic,
                c.ion_mass() * grid.centers[i][0] * c.ion_azimuthal_velocity_m_s,
                kinetic,
                c.ion_h_fraction,
            ]
        })
        .collect();
    let mut values = old.clone();
    let scale: [f64; 5] =
        std::array::from_fn(|k| old.iter().map(|v| v[k].abs()).fold(0.0, f64::max));
    let diagonal: Vec<_> = new_count.iter().zip(&outward).map(|(a, b)| a + b).collect();
    // Material-form fraction transport uses the continuity identity
    // newN+out=oldN+incoming. The latter expression preserves constant pure
    // compositions exactly despite the density solver's reported residual.
    // No fraction clipping or energy correction is applied.
    let fraction_diagonal:Vec<_>=(0..n).map(|i|old_count[i]+incoming[i].iter().map(|(_,f)|f).sum::<f64>()).collect();
    let mut converged = false;
    for _ in 0..10000 {
        for i in 0..n {
            for k in 0..5 {
                values[i][k] = (old_count[i] * old[i][k]
                    + incoming[i]
                        .iter()
                        .map(|&(j, f)| f * values[j][k])
                        .sum::<f64>())
                    / if k==4 {fraction_diagonal[i]} else {diagonal[i]};
            }
        }
        let mut relative = 0.0_f64;
        for i in 0..n {
            for k in 0..5 {
                let residual = if k==4 {fraction_diagonal[i]} else {diagonal[i]} * values[i][k]
                    - old_count[i] * old[i][k]
                    - incoming[i]
                        .iter()
                        .map(|&(j, f)| f * values[j][k])
                        .sum::<f64>();
                let denominator = old_count[i] * scale[k];
                let error = if denominator == 0.0 {
                    residual.abs()
                } else {
                    residual.abs() / denominator
                };
                relative = relative.max(error);
            }
        }
        if !relative.is_finite() || values.iter().flatten().any(|v| !v.is_finite()) {
            return Err("nonfinite population energy transport".into());
        }
        if relative < 1e-12 {
            report.max_relative_residual = report.max_relative_residual.max(relative);
            converged = true;
            break;
        }
    }
    if !converged {
        return Err("population energy transport did not converge".into());
    }
    let energy = |state: &[Cell]| {
        state
            .iter()
            .enumerate()
            .map(|(i, c)| c.energy_j_m3() * grid.volume(i))
            .sum::<f64>()
    };
    let count = |state: &[Cell]| {
        state
            .iter()
            .enumerate()
            .map(|(i, c)| c.heavy_particles_m3() * grid.volume(i))
            .sum::<f64>()
    };
    let before_isotopes = represented_isotope_inventory(grid, cells);
    let before_energy = energy(cells);
    let before_count = count(cells);
    let mut next = cells.to_vec();
    for i in 0..n {
        let radius = grid.centers[i][0];
        let volume = grid.volume(i);
        let recycled = plan.cell_boundary_outflow[i];
        let ion_fraction=values[i][4];
        if !(0.0..=1.0).contains(&ion_fraction) {return Err("transported ion fraction outside [0,1]".into());}
        next[i].ion_h_fraction=ion_fraction;
        for s in 0..2 {
            let original = cells[i].neutrals[s];
            let old_n = original.number_density_m3;
            let added = recycled / volume * if s==0 {ion_fraction} else {1.0-ion_fraction};
            let new_n = old_n + added;
            let velocity = original.velocity_m_s.map(|v| v * old_n / new_n);
            let kinetic_old =
                0.5 * MASSES[s] * old_n * original.velocity_m_s.iter().map(|v| v * v).sum::<f64>();
            let kinetic_new = 0.5 * MASSES[s] * new_n * velocity.iter().map(|v| v * v).sum::<f64>();
            let heat = kinetic_old - kinetic_new;
            next[i].neutrals[s].number_density_m3 = new_n;
            next[i].neutrals[s].velocity_m_s = velocity;
            next[i].neutrals[s].temperature_ev =
                (1.5 * EV_J * old_n * original.temperature_ev + 1.5 * KB * 300.0 * added + heat)
                    / (1.5 * EV_J * new_n);
            report.induced_mixing_heat_j += heat * volume;
        }
        let mass = next[i].ion_mass();
        let velocity = values[i][2] / (mass * radius);
        let kinetic = 0.5 * mass * velocity * velocity;
        let ion_thermal = values[i][1] - kinetic;
        if ion_thermal <= 0.0 || values[i][0] <= 0.0 {
            return Err("population transport leaves nonpositive thermal energy".into());
        }
        next[i].electron_density_m3 = plan.values[i];
        next[i].electron_temperature_ev = values[i][0] / (1.5 * EV_J);
        next[i].ion_temperature_ev = ion_thermal / (1.5 * EV_J);
        next[i].ion_azimuthal_velocity_m_s = velocity;
        next[i].validate()?;
        report.induced_mixing_heat_j += (values[i][3] - kinetic) * new_count[i];
        report.wall_energy_out_j +=
            recycled * (values[i][0] + values[i][1] + 13.6 * EV_J - 1.5 * KB * 300.0);
        report.wall_angular_momentum_out_kg_m2_s += recycled * values[i][2];
    }
    report.wall_recycled_particles = boundary_sum;
    report.energy_change_j = energy(&next) - before_energy;
    report.energy_ledger_residual_j = report.energy_change_j + report.wall_energy_out_j;
    report.heavy_particle_relative_residual = (count(&next) - before_count) / before_count;
    let after_isotopes = represented_isotope_inventory(grid, &next);
    report.isotope_inventory_change_particles =
        std::array::from_fn(|s| after_isotopes[s] - before_isotopes[s]);
    report.mass_change_kg = report
        .isotope_inventory_change_particles
        .iter()
        .zip(MASSES)
        .map(|(dn, m)| dn * m)
        .sum();
    cells.copy_from_slice(&next);
    Ok(report)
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
    fn plan(grid: &Grid, cells: &[Cell], transfer: f64, wall: f64) -> DiffusionSolution {
        let mut values: Vec<_> = cells.iter().map(|c| c.electron_density_m3).collect();
        values[0] -= transfer / grid.volume(0);
        values[1] += (transfer - wall) / grid.volume(1);
        DiffusionSolution {
            inventory_relative_tolerance: None,
            max_inventory_relative_residual: None,
            values,
            internal_outflow: vec![(0, 1, transfer)],
            cell_boundary_outflow: vec![0.0, wall, 0.0, 0.0],
            boundary_outflow: vec![wall],
            total_boundary_outflow: wall,
            iterations: 1,
            relative_residual: 0.0,
        }
    }
    #[test]
    fn closed_heterogeneous_temperature_and_signed_rotation_conserve_energy() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        cells[0].electron_temperature_ev = 3.0;
        cells[1].electron_temperature_ev = 0.5;
        cells[0].ion_temperature_ev = 2.0;
        cells[1].ion_temperature_ev = 1.0;
        cells[0].ion_azimuthal_velocity_m_s = -2000.0;
        cells[1].ion_azimuthal_velocity_m_s = 1000.0;
        let angular = |c: &[Cell]| {
            c.iter()
                .enumerate()
                .map(|(i, c)| {
                    c.electron_density_m3
                        * g.volume(i)
                        * c.ion_mass()
                        * g.centers[i][0]
                        * c.ion_azimuthal_velocity_m_s
                })
                .sum::<f64>()
        };
        let before = angular(&cells);
        let p = plan(
            &g,
            &cells,
            0.3 * cells[0].electron_density_m3 * g.volume(0),
            0.0,
        );
        let report = advance(&g, &mut cells, &p).unwrap();
        assert!(report.energy_ledger_residual_j.abs() < 1e-13);
        assert!((angular(&cells) - before).abs() < 1e-25);
        assert!(report.heavy_particle_relative_residual.abs() < 1e-14);
        assert!(report.induced_mixing_heat_j > 0.0);
    }
    #[test]
    fn constant_temperature_survives_closed_density_transport() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        let old = cells[0];
        let p = plan(&g, &cells, 0.5 * old.electron_density_m3 * g.volume(0), 0.0);
        advance(&g, &mut cells, &p).unwrap();
        for c in cells {
            assert!((c.electron_temperature_ev / old.electron_temperature_ev - 1.0).abs() < 1e-14);
            assert!((c.ion_temperature_ev / old.ion_temperature_ev - 1.0).abs() < 1e-14);
        }
    }
    #[test]
    fn wall_recycling_conserves_particles_and_accounts_for_all_energy() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        cells[1].neutrals[0].velocity_m_s = [200.0, 100.0, 0.0];
        cells[1].ion_azimuthal_velocity_m_s = 1000.0;
        let p = plan(
            &g,
            &cells,
            0.0,
            0.2 * cells[1].electron_density_m3 * g.volume(1),
        );
        let before = cells[1].neutrals[0];
        let report = advance(&g, &mut cells, &p).unwrap();
        assert!(report.wall_energy_out_j > 0.0 && report.wall_angular_momentum_out_kg_m2_s > 0.0);
        assert!(report.energy_ledger_residual_j.abs() < 1e-13);
        assert!(report.heavy_particle_relative_residual.abs() < 1e-14);
        assert!(cells[1].neutrals[0].velocity_m_s[0] < before.velocity_m_s[0]);
        assert!(
            (cells[1].neutrals[0].number_density_m3 * cells[1].neutrals[0].velocity_m_s[0]
                / (before.number_density_m3 * before.velocity_m_s[0])
                - 1.0)
                .abs()
                < 1e-14
        );
    }
    #[test]
    fn declared_local_tolerance_is_enforced_even_below_legacy_stale_threshold() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        let before = cells.clone();
        let mut p = plan(&g, &cells, 0.0, 0.0);
        p.values[0] *= 1.0 + 5e-9;
        p.inventory_relative_tolerance = Some(1e-10);
        p.max_inventory_relative_residual = Some(0.0);
        assert!(advance(&g, &mut cells, &p).is_err());
        assert_eq!(cells, before);
    }
    #[test]
    fn stale_density_flux_plan_is_rejected_transactionally() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        let before = cells.clone();
        let mut p = plan(&g, &cells, 0.0, 0.0);
        p.values[0] *= 0.9;
        assert!(advance(&g, &mut cells, &p).is_err());
        assert_eq!(cells, before);
    }
    #[test]
    fn pure_charged_isotope_survives_consistent_density_transport() {
        let g=grid();
        for fraction in [0.0,1.0] {
            let mut cells=vec![Cell::published_cold();4];
            for (i,c) in cells.iter_mut().enumerate() {c.ion_h_fraction=fraction;c.electron_density_m3*=1.0+i as f64;}
            let density:Vec<_>=cells.iter().map(|c|c.electron_density_m3).collect();
            let k=vec![1.0;4];
            let p=crate::discharge_transport::solve_number(&g,&density,&k,&k,1e-8,&[],1e-10,1e-10).unwrap();
            advance(&g,&mut cells,&p).unwrap();
            for c in cells {assert!((c.ion_h_fraction-fraction).abs()<1e-12);}
        }
    }
    #[test]
    fn composition_gradient_conserves_explicit_ion_isotopes_and_mass() {
        let g = grid();
        let mut cells = vec![Cell::published_cold(); 4];
        let nn = cells[0].neutral_density();
        cells[0].neutrals[0].number_density_m3 = 0.8 * nn;
        cells[0].neutrals[1].number_density_m3 = 0.2 * nn;
        cells[1].neutrals[0].number_density_m3 = 0.3 * nn;
        cells[1].neutrals[1].number_density_m3 = 0.7 * nn;
        cells[0].ion_h_fraction=0.15;cells[1].ion_h_fraction=0.85;
        let transfer = 0.25 * cells[0].electron_density_m3 * g.volume(0);
        for wall in [0., 0.1 * cells[1].electron_density_m3 * g.volume(1)] {
            let p = plan(&g, &cells, transfer, wall);
            let mut next = cells.clone();
            let result = advance(&g, &mut next, &p).unwrap();
            let inventory=represented_isotope_inventory(&g,&cells);
            for s in 0..2 {assert!(result.isotope_inventory_change_particles[s].abs()<1e-13*inventory[s]);}
            assert!(result.mass_change_kg.abs()<1e-13*inventory.iter().zip(MASSES).map(|(n,m)|n*m).sum::<f64>());
            assert!(result.heavy_particle_relative_residual.abs() < 1e-14);
            assert!(result.energy_ledger_residual_j.abs() < 1e-13);
        }
    }
}
