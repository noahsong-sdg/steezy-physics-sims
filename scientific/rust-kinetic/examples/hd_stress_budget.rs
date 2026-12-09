//! Frozen internal angular transport diagnostic; no time integration.
#[allow(dead_code)]
#[path = "support/discharge_profile.rs"]
mod profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_coupled_momentum::angular_stress_budget,
    discharge_neutral_diffusion as gas,
    discharge_state::{EV_J, MASSES},
    discharge_transport::{WallKind, wall_faces},
};
use std::{
    error::Error,
    fs::{self, File},
    io::{BufWriter, Write},
    path::Path,
};

fn main() -> Result<(), Box<dyn Error>> {
    let a: Vec<_> = std::env::args().collect();
    if a.len() != 5 {
        return Err("usage: hd_stress_budget PROFILE NR NZ NEW_OUTPUT_DIR".into());
    }
    let g = Grid::new(Geometry::PUBLISHED, a[2].parse()?, a[3].parse()?)?;
    let (_, cells) = profile::read_profile(Path::new(&a[1]), &g)?;
    // Evaluate both policies before creating output; conductances come only from operator().
    let budgets = [
        angular_stress_budget(&g, &cells, false)?,
        angular_stress_budget(&g, &cells, true)?,
    ];
    let q = cells
        .iter()
        .map(gas::coefficients)
        .collect::<Result<Vec<_>, _>>()?;
    let out = Path::new(&a[4]);
    fs::create_dir(out)?;
    let mut c = BufWriter::new(File::create(out.join("cells.csv"))?);
    writeln!(
        c,
        "cell,r_m,z_m,nH_m3,nD_m3,TH_eV,TD_eV,uHr_m_s,uHt_m_s,uHz_m_s,uDr_m_s,uDt_m_s,uDz_m_s,muH_Pa_s,muD_Pa_s,lambda_mix_m,rhoH_kg_m3,rhoD_kg_m3,rho_kg_m3,inertiaH_kg_m2,inertiaD_kg_m2,thermal_speedH_m_s,thermal_speedD_m_s,muH_slip_Pa_s,muD_slip_Pa_s"
    )?;
    for (i, cell) in cells.iter().enumerate() {
        let [h, d] = cell.neutrals;
        let [r, z] = g.centers[i];
        let rho = [
            h.number_density_m3 * MASSES[0],
            d.number_density_m3 * MASSES[1],
        ];
        let inertia = rho.map(|v| v * g.volume(i) * r * r);
        // Mean Maxwell speed at each species temperature, sqrt(8 kT / pi m).
        let speed = std::array::from_fn::<_, 2, _>(|s| {
            (8. * cell.neutrals[s].temperature_ev * EV_J / (std::f64::consts::PI * MASSES[s]))
                .sqrt()
        });
        let mu = q[i].viscosity_pa_s;
        let lambda = q[i].mixture_mean_free_path_m;
        let effective = mu.map(|v| v / (1. + lambda / g.geometry.radius));
        let values = [
            r,
            z,
            h.number_density_m3,
            d.number_density_m3,
            h.temperature_ev,
            d.temperature_ev,
            h.velocity_m_s[0],
            h.velocity_m_s[1],
            h.velocity_m_s[2],
            d.velocity_m_s[0],
            d.velocity_m_s[1],
            d.velocity_m_s[2],
            mu[0],
            mu[1],
            lambda,
            rho[0],
            rho[1],
            rho.iter().sum(),
            inertia[0],
            inertia[1],
            speed[0],
            speed[1],
            effective[0],
            effective[1],
        ];
        write!(c, "{i}")?;
        for v in values {
            write!(c, ",{v:.17e}")?;
        }
        writeln!(c)?;
    }
    c.flush()?;
    let mut f = BufWriter::new(File::create(out.join("faces.csv"))?);
    writeln!(
        f,
        "slip,kind,species,left,right,axis,spacing_m,radius_m,conductance_kg_m2_s,omega_left_s_inv,omega_right_s_inv,torque_left_to_right_Nm,dissipation_W,gas_heat_fraction,gas_heat_W,wall_energy_out_W"
    )?;
    let mut summary = BufWriter::new(File::create(out.join("summary.txt"))?);
    writeln!(
        summary,
        "Frozen internal transport, not boundary drive. No solver step.\nFace conductances are exact operator edge values. Cell endpoints join by cell ID.\nH=0 D=1; hd right endpoint is D in the same cell; wall right endpoint is stationary.\nInternal spacing is center-to-center; wall spacing is half-width.\nThermal speeds are mean Maxwell speeds at species temperatures.\nInertia is species rho * cell volume * center radius squared.\nSlip policy includes the operator's mixture Bosanquet viscosity correction and stationary walls.\nRegional cuts partition by cell centers (left r < cut <= right r); reported face radii locate the discrete surface."
    )?;
    let walls = wall_faces(&g);
    for (slip, b) in [false, true].into_iter().zip(&budgets) {
        let omega = |i: usize, s: usize| cells[i].neutrals[s].velocity_m_s[1] / g.centers[i][0];
        let mut torques = vec![[0.; 2]; cells.len()];
        for (kind, ports) in [("internal", &b.internal), ("hd", &b.hd), ("wall", &b.walls)] {
            for (k, p) in ports.iter().enumerate() {
                let i = p.left;
                let (axis, spacing, radius) = if kind == "internal" {
                    let j = p.right.unwrap();
                    let radial = g.centers[i][0] != g.centers[j][0];
                    if radial {
                        ("r", g.dr, 0.5 * (g.centers[i][0] + g.centers[j][0]))
                    } else {
                        ("z", g.dz, g.centers[i][0])
                    }
                } else if kind == "wall" {
                    let w = &walls[k / 2];
                    let (axis, r) = match w.kind {
                        WallKind::Sidewall => ("r", g.geometry.radius),
                        WallKind::CathodeSide => ("r", g.geometry.cathode_radius),
                        _ => ("z", g.centers[i][0]),
                    };
                    (axis, w.half_width_m, r)
                } else {
                    ("pair", 0., g.centers[i][0])
                };
                let right = p.right.map(|j| j.to_string()).unwrap_or_default();
                let wr = p
                    .right
                    .map_or(0., |j| omega(j, if kind == "hd" { 1 } else { p.species }));
                writeln!(
                    f,
                    "{slip},{kind},{},{i},{right},{axis},{spacing:.17e},{radius:.17e},{:.17e},{:.17e},{wr:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                    p.species,
                    p.conductance,
                    omega(i, p.species),
                    p.torque,
                    p.dissipation,
                    p.gas_heat_fraction,
                    p.gas_heat_fraction * p.dissipation,
                    (1. - p.gas_heat_fraction) * p.dissipation
                )?;
                if kind == "internal" {
                    torques[i][p.species] -= p.torque;
                    torques[p.right.unwrap()][p.species] += p.torque;
                }
            }
        }
        let diss = b.internal.iter().map(|p| p.dissipation).sum::<f64>();
        let net = torques.iter().flatten().sum::<f64>();
        let work = torques
            .iter()
            .enumerate()
            .map(|(i, t)| (0..2).map(|s| omega(i, s) * t[s]).sum::<f64>())
            .sum::<f64>();
        let hd = b.hd.iter().map(|p| p.dissipation).sum::<f64>();
        let wall = b.walls.iter().map(|p| p.dissipation).sum::<f64>();
        let wall_gas_heat = b.walls.iter().map(|p| p.gas_heat_fraction * p.dissipation).sum::<f64>();
        let wall_out = b.walls.iter().map(|p| (1. - p.gas_heat_fraction) * p.dissipation).sum::<f64>();
        writeln!(
            summary,
            "slip={slip}\ninternal_dissipation_W={diss:.17e}\ninternal_net_cell_torque_Nm={net:.17e}\ninternal_mechanical_work_W={work:.17e}\ninternal_work_plus_dissipation_W={:.17e}\nhd_angular_friction_dissipation_W={hd:.17e}\nwall_rotational_work_removed_W={wall:.17e}\nwall_gas_heating_W={wall_gas_heat:.17e}\nwall_energy_out_W={wall_out:.17e}",
            work + diss
        )?;
        for cut in [0.01, 0.02, 0.04, 0.08] {
            for s in 0..2 {
                let torque = b
                    .internal
                    .iter()
                    .filter(|p| {
                        p.species == s
                            && g.centers[p.left][0] < cut
                            && cut <= g.centers[p.right.unwrap()][0]
                    })
                    .map(|p| p.torque)
                    .sum::<f64>();
                writeln!(
                    summary,
                    "regional_cut_m={cut:.17e},species={s},frozen_internal_torque_outward_Nm={torque:.17e}"
                )?;
            }
        }
    }
    f.flush()?;
    summary.flush()?;
    println!("Wrote frozen stress budget to {}", out.display());
    Ok(())
}
