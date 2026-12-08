//! Local perpendicular closure study; imposed field and frozen collision rates.
//! This does not solve spatial transport or replace the driven discharge pilot.
#[path = "support/discharge_profile.rs"]
pub mod discharge_profile;
use discharge_profile::read_profile;
use plasma_kinetic::{
    discharge::{Electrical, Geometry, Grid},
    discharge_dynamic::Response,
    discharge_electrons::ElasticTable,
    discharge_lookup::Lookup,
    discharge_state::{Cell, EV_J, KB},
    discharge_transient,
};
use std::{error::Error, path::Path};

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    if !(2..=3).contains(&args.len()) {
        return Err("usage: hd_dynamic PRIVATE_MORGAN [CHECKPOINT_CSV]".into());
    }
    let table = ElasticTable::read(Path::new(&args[1]))?;
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let mut cases = Vec::new();
    let mut slip = Cell::published_cold();
    slip.ion_azimuthal_velocity_m_s = 1000.;
    cases.push(("zero_field_slip".to_string(), 0., 0., 0., slip));
    if let Some(path) = args.get(2) {
        let grid = Grid::new(Geometry::PUBLISHED, 72, 34)?;
        let (time, cells) = read_profile(Path::new(path), &grid)?;
        let coefficients = cells
            .iter()
            .map(|c| lookup.evaluate(c.coefficients_state(0.5), &table))
            .collect::<Result<Vec<_>, _>>()?;
        let field = Electrical::assemble_full(
            grid.clone(),
            &coefficients,
            &cells
                .iter()
                .map(|c| c.gas_velocity()[0])
                .collect::<Vec<_>>(),
            &cells
                .iter()
                .map(|c| c.gas_velocity()[1])
                .collect::<Vec<_>>(),
            0.5,
            discharge_transient::pulse(time, 960.)?,
        )?
        .solve(1e-10, 100000)?;
        for target in [0.02, 0.08, 0.12, 0.17] {
            let r = (1..grid.nr - 1)
                .min_by(|a, b| {
                    (((*a as f64 + 0.5) * grid.dr - target).abs())
                        .total_cmp(&((*b as f64 + 0.5) * grid.dr - target).abs())
                })
                .ok_or("no interior radial sample")?;
            let z = grid.nz - 1;
            let i = grid.index(r, z).ok_or("sample in electrode")?;
            let left = grid.index(r - 1, z).ok_or("gradient crosses electrode")?;
            let right = grid.index(r + 1, z).ok_or("gradient crosses electrode")?;
            let er = (field.potential_v[left] - field.potential_v[right]) / (2. * grid.dr);
            cases.push((
                format!("snapshot_r_{target:.2}"),
                grid.centers[i][0],
                0.5,
                er,
                cells[i],
            ));
        }
        eprintln!(
            "snapshot_time_s={time:.17e}; Er is a centered cell potential-gradient diagnostic, held fixed locally; the new currents are not a spatial current-continuity solution"
        );
    }
    eprintln!(
        "LOCAL CLOSURE: fixed density, field and collision rates; no reactions, spatial transport, H-D drag or axial evolution. Physical pair heat and BE damping are distinct."
    );
    println!(
        "case,r_m,B_T,Er_V_m,dt_s,steps,electrical_J_m3,physical_heat_J_m3,BE_damping_J_m3,energy_change_J_m3,balance_J_m3,max_step_residual_J_m3,H_r,H_theta,D_r,D_theta,ion_theta,Te_eV,Ti_eV,TH_eV,TD_eV"
    );
    for (name, r, b, er, initial) in cases {
        let coefficients = lookup.evaluate(initial.coefficients_state(b), &table)?;
        for steps in [
            40, 80, 160, 320, 640, 1280, 2560, 5120, 10240, 20480, 40960, 81920, 163840,
        ] {
            let dt = 1e-5 / steps as f64;
            let mut cell = initial;
            let mut work = 0.;
            let mut heat = 0.;
            let mut damping = 0.;
            let mut residual: f64 = 0.;
            for _ in 0..steps {
                let response = Response::new(&cell, &coefficients, dt)?;
                let step = response.evaluate(er)?;
                work += dt * er * step.current_a_m2[0];
                heat += step.physical_heat_j_m3.iter().sum::<f64>();
                damping += step.numerical_damping_j_m3;
                residual = residual.max(step.energy_residual_j_m3.abs());
                step.apply(&mut cell)?;
            }
            let change = cell.energy_j_m3() - initial.energy_j_m3();
            let balance = change + damping - work;
            println!(
                "{name},{r:.17e},{b:.17e},{er:.17e},{dt:.17e},{steps},{work:.17e},{heat:.17e},{damping:.17e},{change:.17e},{balance:.17e},{residual:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                cell.neutrals[0].velocity_m_s[0],
                cell.neutrals[0].velocity_m_s[1],
                cell.neutrals[1].velocity_m_s[0],
                cell.neutrals[1].velocity_m_s[1],
                cell.ion_azimuthal_velocity_m_s,
                cell.electron_temperature_ev,
                cell.ion_temperature_ev,
                cell.neutrals[0].temperature_ev,
                cell.neutrals[1].temperature_ev
            );
        }
    }
    Ok(())
}
