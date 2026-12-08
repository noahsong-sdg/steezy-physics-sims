//! Fixed-checkpoint numerical admission diagnostic; no physical validation.
use plasma_kinetic::{
    discharge, discharge_coupled, discharge_electrons, discharge_lookup,
    discharge_state::{Cell, EV_J, KB, MASSES},
};
use std::{error::Error, path::Path, time::Instant};
#[path = "support/discharge_profile.rs"]
mod profile;
const NAMES: [&str; 16] = [
    "Te_K", "Ti_K", "TH_K", "TD_K", "ne", "niH", "niD", "nH", "nD", "ui", "uHr", "uHt", "uHz",
    "uDr", "uDt", "uDz",
];
fn fields(c: &Cell) -> [f64; 16] {
    [
        c.electron_temperature_ev * EV_J / KB,
        c.ion_temperature_ev * EV_J / KB,
        c.neutrals[0].temperature_ev * EV_J / KB,
        c.neutrals[1].temperature_ev * EV_J / KB,
        c.electron_density_m3,
        c.ion_densities()[0],
        c.ion_densities()[1],
        c.neutrals[0].number_density_m3,
        c.neutrals[1].number_density_m3,
        c.ion_azimuthal_velocity_m_s,
        c.neutrals[0].velocity_m_s[0],
        c.neutrals[0].velocity_m_s[1],
        c.neutrals[0].velocity_m_s[2],
        c.neutrals[1].velocity_m_s[0],
        c.neutrals[1].velocity_m_s[1],
        c.neutrals[1].velocity_m_s[2],
    ]
}
// Relative conservative defects use old positive internal-energy and acoustic
// momentum scales; these diagnostics do not change the adaptive acceptance norm.
fn conservative_error(a:&Cell,b:&Cell,old:&Cell,r:f64)->[f64;10] {
    let mut result=[0.;10];
    for s in 0..2 {
        let values=|c:&Cell| { let n=c.neutrals[s]; let rho=MASSES[s]*n.number_density_m3;
            let u=n.velocity_m_s;
            [rho,rho*u[0],rho*r*u[1],rho*u[2],1.5*n.number_density_m3*EV_J*n.temperature_ev+0.5*rho*u.iter().map(|v|v*v).sum::<f64>()] };
        let o=old.neutrals[s]; let rho=MASSES[s]*o.number_density_m3;
        let cs=(5./3.*EV_J*o.temperature_ev/MASSES[s]).sqrt();
        let scale=[rho,rho*cs,rho*r*cs,rho*cs,1.5*o.number_density_m3*EV_J*o.temperature_ev];
        for (j,(x,y)) in values(a).into_iter().zip(values(b)).enumerate() {result[5*s+j]=(x-y)/scale[j];}
    }
    result
}
fn main() -> Result<(), Box<dyn Error>> {
    let mut args: Vec<_> = std::env::args().collect();
    // Current-schema custom input: checkpoint PATH NR NZ MODEL DT...
    let custom = if args.get(1).map(String::as_str) == Some("checkpoint") {
        if args.len() < 7 {
            return Err(
                "usage: hd_step_compare checkpoint PATH NR NZ coupled|spatial dt_s...".into(),
            );
        }
        let value = (
            args[2].clone(),
            args[3].parse::<usize>()?,
            args[4].parse::<usize>()?,
        );
        args.drain(2..5);
        Some(value)
    } else {
        None
    };
    let case = args
        .get(1)
        .ok_or("usage: hd_step_compare cold|heated coupled|spatial dt_s...")?;
    let spatial = match args.get(2).map(String::as_str) {
        Some("spatial") => true,
        Some("coupled") => false,
        _ => return Err("invalid model".into()),
    };
    let (nz, path) = match case.as_str() {
        "cold" => (
            17,
            "runs/discharge-coupled/diagnostic-replay/cold-profile.csv",
        ),
        "heated" => (
            34,
            "runs/discharge-coupled/diagnostic-replay/heated-initial.csv",
        ),
        "checkpoint" => (
            custom.as_ref().unwrap().2,
            custom.as_ref().unwrap().0.as_str(),
        ),
        _ => return Err("invalid case".into()),
    };
    let grid = discharge::Grid::new(
        discharge::Geometry::PUBLISHED,
        custom.as_ref().map_or(72, |v| v.1),
        nz,
    )?;
    let composition_name = if custom.is_some() {
        "stored-current-schema".into()
    } else {
        std::env::var("LEGACY_ION_COMPOSITION").unwrap_or_else(|_| "uniform-half".into())
    };
    let composition = match composition_name.as_str() {
        "uniform-half" | "stored-current-schema" => profile::LegacyIonComposition::Uniform(0.5),
        "local-neutral" => profile::LegacyIonComposition::LocalNeutralFraction,
        _ => return Err("invalid explicit legacy ion composition".into()),
    };
    let (time, old) = if custom.is_some() {
        profile::read_profile(Path::new(path), &grid)?
    } else {
        profile::read_legacy_profile(Path::new(path), &grid, composition)?
    };
    let table = discharge_electrons::ElasticTable::read(Path::new(
        "runs/discharge-atomic-data/morgan-H-elastic-current.txt",
    ))?;
    let lookup =
        discharge_lookup::Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let pulse = |t: f64| 960. * t / 0.003 * (1. - t / 0.003).exp();
    println!(
        "case={case},model={},profile={path},time_s={time:.17e},legacy_ion_composition={composition_name},rtol=0.001,T_abs_K=0.05,n_abs_m3=1e12,u_abs_m_s=0.01,B_T=0.5,slip=false",
        args[2]
    );
    for arg in &args[3..] {
        let dt: f64 = arg.parse()?;
        if !dt.is_finite() || dt <= 0. {
            return Err("invalid dt".into());
        }
        let start = Instant::now();
        let mut whole = old.clone();
        let mut fine = old.clone();
        let mut iterations = Vec::new();
        let mut failed = false;
        let mut snapshots: Vec<Vec<(&str, Vec<Cell>)>> = Vec::new();
        for leg in 0..3 {
            let (stage,t,h) = match leg {
                0 => ("full",time+dt/2.,dt),
                1 => ("half1",time+dt/4.,dt/2.),
                _ => ("half2",time+3.*dt/4.,dt/2.),
            };
            let state=if leg==0 { &mut whole } else { &mut fine };
            let eval=|c:&Cell| lookup.evaluate(c.coefficients_state(0.5),&table);
            let mut stages=Vec::new();
            let result=discharge_coupled::advance_observed(&grid,state,pulse(t),0.5,h,false,spatial,eval,
                |name,cells,r| {
                    if name=="common" {
                        println!("SOURCE,dt_s={dt:.9e},leg={stage},voltage_V={:.12e},torque_Nm={:.12e},heat_J={:?}",
                            r.source.boundary_energy_j/(h*pulse(t)),r.source.torque_nm,r.source.heat_j);
                    }
                    stages.push((name,cells.to_vec()));
                });
            snapshots.push(stages);
            match result {
                Ok(r)=>iterations.push(r.nonlinear_iterations),
                Err(e)=> { println!("FAIL,dt_s={dt:.9e},stage={stage},seconds={:.6},error={e:?}",start.elapsed().as_secs_f64()); failed=true; break; }
            }
        }
        if failed { continue; }
        let mut worst = (0., 0, 0, 0., 0.);
        for (i, (a, b)) in whole.iter().zip(&fine).enumerate() {
            for (k, (x, y)) in fields(a).into_iter().zip(fields(b)).enumerate() {
                let abs = if k < 4 {
                    0.05
                } else if k < 9 {
                    1e12
                } else {
                    0.01
                };
                let e = (x - y).abs() / (abs + 0.001 * x.abs().max(y.abs()));
                if !e.is_finite() {
                    return Err("nonfinite norm".into());
                }
                if e > worst.0 {
                    worst = (e, i, k, x, y);
                }
            }
        }
        let (e, i, k, a, b) = worst;
        for ((name,full),(_,half)) in snapshots[0].iter().zip(&snapshots[2]) {
            let mut stage_worst=(0.,0,0);
            for (j,(x,y)) in full.iter().zip(half).enumerate() {
                for (field,(a,b)) in fields(x).into_iter().zip(fields(y)).enumerate() {
                    let atol=if field<4 {0.05} else if field<9 {1e12} else {0.01};
                    let error=(a-b).abs()/(atol+0.001*a.abs().max(b.abs()));
                    if error>stage_worst.0 {stage_worst=(error,j,field);}
                }
            }
            let j=stage_worst.1;
            println!("STAGE,dt_s={dt:.9e},stage={name},error={:.12e},cell={j},field={},limiter_full={:.12e},limiter_fine={:.12e},conservative_at_stage_limiter={:?},conservative_at_final_limiter={:?}",
                stage_worst.0,NAMES[stage_worst.2],fields(&full[i])[k],fields(&half[i])[k],
                conservative_error(&full[j],&half[j],&old[j],grid.centers[j][0]),
                conservative_error(&full[i],&half[i],&old[i],grid.centers[i][0]));
        }

        println!(
            "RESULT,dt_s={dt:.9e},error={e:.12e},cell={i},r_m={},z_m={},field={},old={:.12e},full={a:.12e},fine={b:.12e},seconds={:.6},iterations={iterations:?}",
            grid.centers[i][0],
            grid.centers[i][1],
            NAMES[k],
            fields(&old[i])[k],
            start.elapsed().as_secs_f64()
        );
    }
    Ok(())
}
