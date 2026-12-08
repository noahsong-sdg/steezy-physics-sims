use plasma_kinetic::{
    discharge::Grid,
    discharge_state::{Cell, Neutral},
};
use std::{error::Error, io::Write, path::Path};

const LEGACY_HEADER: &str = "time_s,r_m,z_m,ne_m3,Te_eV,Ti_eV,ui_theta_m_s,nH_m3,TH_eV,uH_r,uH_theta,uH_z,nD_m3,TD_eV,uD_r,uD_theta,uD_z";
const HEADER: &str = "time_s,r_m,z_m,ne_m3,Te_eV,Ti_eV,ui_theta_m_s,nH_m3,TH_eV,uH_r,uH_theta,uH_z,nD_m3,TD_eV,uD_r,uD_theta,uD_z,ion_H_fraction";
#[derive(Clone, Copy)]
pub enum LegacyIonComposition {
    LocalNeutralFraction,
    Uniform(f64),
}
pub fn read_profile(path: &Path, grid: &Grid) -> Result<(f64, Vec<Cell>), Box<dyn Error>> {
    read_impl(path, grid, None)
}
/// Explicit conversion only: the old format does not contain charged composition.
pub fn read_legacy_profile(
    path: &Path,
    grid: &Grid,
    composition: LegacyIonComposition,
) -> Result<(f64, Vec<Cell>), Box<dyn Error>> {
    read_impl(path, grid, Some(composition))
}
fn read_impl(
    path: &Path,
    grid: &Grid,
    legacy: Option<LegacyIonComposition>,
) -> Result<(f64, Vec<Cell>), Box<dyn Error>> {
    let text = std::fs::read_to_string(path)?;
    let mut lines = text.lines();
    let expected = if legacy.is_some() {
        LEGACY_HEADER
    } else {
        HEADER
    };
    if lines.next() != Some(expected) {
        return Err("unsupported checkpoint schema: explicit legacy ion-composition conversion required for old checkpoints".into());
    }
    let mut cells = Vec::new();
    let mut time = None;
    for line in lines {
        let a = line
            .split(',')
            .map(str::parse::<f64>)
            .collect::<Result<Vec<_>, _>>()?;
        if a.len() != if legacy.is_some() { 17 } else { 18 } || a.iter().any(|x| !x.is_finite()) {
            return Err("invalid checkpoint row".into());
        }
        let p = grid
            .centers
            .get(cells.len())
            .ok_or("excess checkpoint cells")?;
        if (p[0] - a[1]).abs() > 1e-13
            || (p[1] - a[2]).abs() > 1e-13
            || time.is_some_and(|t| t != a[0])
            || a[0] < 0.
        {
            return Err("checkpoint grid/time mismatch".into());
        }
        time = Some(a[0]);
        let cell = Cell {
            electron_density_m3: a[3],
            ion_h_fraction: match legacy {
                None => a[17],
                Some(LegacyIonComposition::Uniform(f)) => f,
                Some(LegacyIonComposition::LocalNeutralFraction) => a[7] / (a[7] + a[12]),
            },
            electron_temperature_ev: a[4],
            ion_temperature_ev: a[5],
            ion_azimuthal_velocity_m_s: a[6],
            neutrals: [
                Neutral {
                    number_density_m3: a[7],
                    temperature_ev: a[8],
                    velocity_m_s: [a[9], a[10], a[11]],
                },
                Neutral {
                    number_density_m3: a[12],
                    temperature_ev: a[13],
                    velocity_m_s: [a[14], a[15], a[16]],
                },
            ],
        };
        cell.validate()?;
        cells.push(cell);
    }
    if cells.len() != grid.centers.len() {
        return Err("incomplete checkpoint".into());
    }
    Ok((time.ok_or("empty checkpoint")?, cells))
}

pub fn write_profile(
    path: &Path,
    g: &Grid,
    cells: &[Cell],
    time: f64,
) -> Result<(), Box<dyn Error>> {
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)?;
    writeln!(file, "{HEADER}")?;
    for (i, c) in cells.iter().enumerate() {
        write!(
            file,
            "{time:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
            g.centers[i][0],
            g.centers[i][1],
            c.electron_density_m3,
            c.electron_temperature_ev,
            c.ion_temperature_ev,
            c.ion_azimuthal_velocity_m_s
        )?;
        for s in c.neutrals {
            write!(
                file,
                ",{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                s.number_density_m3,
                s.temperature_ev,
                s.velocity_m_s[0],
                s.velocity_m_s[1],
                s.velocity_m_s[2]
            )?;
        }
        writeln!(file, ",{:.17e}", c.ion_h_fraction)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn charged_fraction_roundtrip_and_stale_checkpoint_requires_explicit_conversion() {
        let g = Grid::new(
            plasma_kinetic::discharge::Geometry {
                radius: 0.02,
                length: 0.04,
                cathode_radius: 0.0,
                cathode_length: 0.0,
            },
            2,
            2,
        )
        .unwrap();
        let mut cells = vec![Cell::published_cold(); g.centers.len()];
        cells[0].ion_h_fraction = 0.17;
        let path = std::env::temp_dir().join(format!("ion-profile-{}.csv", std::process::id()));
        write_profile(&path, &g, &cells, 1.0).unwrap();
        let (_, read) = read_profile(&path, &g).unwrap();
        assert_eq!(read, cells);
        let current = std::fs::read_to_string(&path).unwrap();
        let legacy = current
            .lines()
            .map(|line| line.rsplit_once(',').unwrap().0)
            .collect::<Vec<_>>()
            .join("\n");
        std::fs::write(&path, legacy).unwrap();
        assert!(read_profile(&path, &g).is_err());
        let (_, converted) =
            read_legacy_profile(&path, &g, LegacyIonComposition::Uniform(0.3)).unwrap();
        assert!(converted.iter().all(|c| c.ion_h_fraction == 0.3));
        let (_, historical) =
            read_legacy_profile(&path, &g, LegacyIonComposition::LocalNeutralFraction).unwrap();
        assert!(historical.iter().all(|c| c.ion_h_fraction == 0.5));
        assert!(read_legacy_profile(&path, &g, LegacyIonComposition::Uniform(1.1)).is_err());
        std::fs::remove_file(path).unwrap();
    }
}
