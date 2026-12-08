//! Usage: cargo run --example hd_collection -- CASE.txt NEW_OUTPUT_DIRECTORY
//! A case is an explicit sampling hypothesis, not a discharge acceptance flag.
#[path = "support/discharge_profile.rs"]
mod discharge_profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_collection::{AuxiliaryEnergy, EnergyWindow, collect},
    discharge_state::Cell,
};
use std::{collections::BTreeMap, error::Error, fs, io::Write, path::Path};
const KEYS: [&str; 10] = [
    "schema",
    "nr",
    "nz",
    "initial_profile",
    "end_profile",
    "source_ledger",
    "auxiliary_j",
    "ion_composition",
    "evidence_status",
    "core_radii_m",
];
fn case(text: &str) -> Result<BTreeMap<String, String>, Box<dyn Error>> {
    let mut out: BTreeMap<String, String> = BTreeMap::new();
    for line in text.lines() {
        let (k, v) = line.split_once('=').ok_or("case requires key=value rows")?;
        if !KEYS.contains(&k) || v.is_empty() || out.insert(k.into(), v.into()).is_some() {
            return Err("unknown, empty or duplicate case field".into());
        }
    }
    if out.len() != KEYS.len() || out["schema"] != "hd-batch-collection-1" {
        return Err("stale or incomplete collection case".into());
    }
    if ![
        "conditional-current",
        "conditional-legacy",
        "conditional-legacy-partial",
    ]
    .contains(&out["evidence_status"].as_str())
    {
        return Err("unsupported evidence status; collection cannot validate a trajectory".into());
    }
    if out["evidence_status"].starts_with("conditional-legacy")
        == (out["ion_composition"] == "explicit")
    {
        return Err("legacy status and explicit conversion must agree".into());
    }
    Ok(out)
}
fn read(path: &str, g: &Grid, mode: &str) -> Result<(f64, Vec<Cell>), Box<dyn Error>> {
    if path == "published-cold" {
        if !["explicit", "legacy-uniform:0.5", "legacy-neutral"].contains(&mode) {
            return Err(
                "published cold seed has H ion fraction 0.5; conversion must preserve it".into(),
            );
        }
        return Ok((0., vec![Cell::published_cold(); g.centers.len()]));
    }
    if mode == "explicit" {
        discharge_profile::read_profile(Path::new(path), g)
    } else {
        use discharge_profile::LegacyIonComposition;
        let composition = if mode == "legacy-neutral" {
            LegacyIonComposition::LocalNeutralFraction
        } else {
            LegacyIonComposition::Uniform(
                mode.strip_prefix("legacy-uniform:")
                    .ok_or("unsupported ion composition conversion")?
                    .parse()?,
            )
        };
        discharge_profile::read_legacy_profile(Path::new(path), g, composition)
    }
}
/// Ledger boundary_J is cumulative within this continuation, never a power
/// multiplied by an unrelated duration or a reset from an earlier pulse.
fn source_energy(text: &str, start: f64, end: f64) -> Result<f64, Box<dyn Error>> {
    let mut lines = text.lines();
    let fields: Vec<_> = lines.next().ok_or("empty ledger")?.split(',').collect();
    if fields.first() != Some(&"accepted_steps") {
        return Err("unsupported accepted-state ledger schema".into());
    }
    let column = |name| {
        fields
            .iter()
            .position(|x| *x == name)
            .ok_or("missing accepted ledger column")
    };
    let ti = column("time_s")?;
    let di = column("dt_s")?;
    let ei = column("boundary_J")?;
    let mut previous = start;
    let mut energy = None;
    let mut count = 0;
    for line in lines {
        let row = line
            .split(',')
            .map(str::parse::<f64>)
            .collect::<Result<Vec<_>, _>>()?;
        if row.len() != fields.len() || row.iter().any(|x| !x.is_finite()) {
            return Err("invalid accepted ledger row".into());
        }
        count += 1;
        if row[0] != count as f64
            || row[ti] <= previous
            || row[di] <= 0.
            || (row[ti] - row[di] - previous).abs() > 1e-12 * (end - start).max(1e-12)
            || row[ei] < 0.
            || energy.is_some_and(|e| row[ei] < e)
        {
            return Err("ledger does not cover declared common window".into());
        }
        previous = row[ti];
        energy = Some(row[ei]);
    }
    if (previous - end).abs() > 1e-12 * end.abs().max(1e-12) {
        return Err("profile endpoint and energy window differ".into());
    }
    energy.ok_or("empty accepted-state ledger".into())
}
fn value(v: Option<f64>) -> String {
    v.map(|x| format!("{x:.17e}"))
        .unwrap_or_else(|| "unknown".into())
}
fn run(config: &Path, out: &Path) -> Result<(), Box<dyn Error>> {
    let text = fs::read_to_string(config)?;
    let c = case(&text)?;
    let g = Grid::new(Geometry::PUBLISHED, c["nr"].parse()?, c["nz"].parse()?)?;
    let (start, initial) = read(&c["initial_profile"], &g, &c["ion_composition"])?;
    let (end, final_cells) = read(&c["end_profile"], &g, &c["ion_composition"])?;
    let ledger = fs::read_to_string(&c["source_ledger"])?;
    let source = source_energy(&ledger, start, end)?;
    let auxiliary = if c["auxiliary_j"] == "unknown" {
        AuxiliaryEnergy::Unbounded
    } else {
        AuxiliaryEnergy::DeclaredJ(c["auxiliary_j"].parse()?)
    };
    let window = EnergyWindow {
        start_s: start,
        end_s: end,
        source_electrical_j: source,
        auxiliary,
    };
    let cuts = c["core_radii_m"]
        .split(',')
        .map(str::parse::<f64>)
        .collect::<Result<Vec<_>, _>>()?;
    if cuts.is_empty() || cuts.windows(2).any(|x| x[1] <= x[0]) {
        return Err("core cuts must be strictly increasing".into());
    }
    let results = cuts
        .iter()
        .map(|r| collect(&g, &initial, &final_cells, *r, window))
        .collect::<Result<Vec<_>, _>>()?;
    fs::create_dir(out)?;
    fs::write(out.join("status.txt"), "incomplete\n")?;
    fs::write(out.join("case.txt"), text)?;
    discharge_profile::write_profile(
        &out.join("converted-initial-profile.csv"),
        &g,
        &initial,
        start,
    )?;
    discharge_profile::write_profile(
        &out.join("converted-end-profile.csv"),
        &g,
        &final_cells,
        end,
    )?;
    fs::write(
        out.join("source-collection.rs"),
        include_bytes!("../src/discharge_collection.rs"),
    )?;
    fs::write(
        out.join("source-case.rs"),
        include_bytes!("hd_collection.rs"),
    )?;
    fs::write(
        out.join("source-profile-reader.rs"),
        include_bytes!("support/discharge_profile.rs"),
    )?;
    fs::copy(&c["end_profile"], out.join("end-profile.csv"))?;
    if c["initial_profile"] != "published-cold" {
        fs::copy(&c["initial_profile"], out.join("initial-profile.csv"))?;
    }
    fs::write(out.join("source-ledger.csv"), ledger)?;
    let mut f = fs::File::create(out.join("batch.csv"))?;
    writeln!(
        f,
        "core_radius_m,start_s,end_s,source_electrical_J,auxiliary_J,product_volume_m3,tails_volume_m3,product_neutral_H,product_neutral_D,product_ion_H,product_ion_D,tails_neutral_H,tails_neutral_D,tails_ion_H,tails_ion_D,product_H_atom_fraction,tails_H_atom_fraction,H_recovery,batch_yield,product_kg,H_product_kg,average_batch_kg_s,electrical_J_per_H_kg,declared_supplied_J_per_H_kg,H_inventory_change,D_inventory_change,H_partition_relative_error,D_partition_relative_error"
    )?;
    for (r, b) in cuts.iter().zip(&results) {
        let aux = match auxiliary {
            AuxiliaryEnergy::DeclaredJ(j) => Some(j),
            AuxiliaryEnergy::Unbounded => None,
        };
        let row = vec![*r, start, end, source]
            .into_iter()
            .map(|x| format!("{x:.17e}"))
            .chain(std::iter::once(value(aux)))
            .chain([b.product_volume_m3, b.tails_volume_m3].map(|x| format!("{x:.17e}")))
            .chain(
                b.product
                    .neutral
                    .into_iter()
                    .chain(b.product.ion)
                    .chain(b.tails.neutral)
                    .chain(b.tails.ion)
                    .map(|x| format!("{x:.17e}")),
            )
            .chain(
                [
                    b.product.h_atom_fraction(),
                    b.tails.h_atom_fraction(),
                    b.h_recovery,
                    Some(b.batch_yield),
                    Some(b.product_mass_kg),
                    Some(b.h_product_mass_kg),
                    Some(b.average_batch_mass_kg_s),
                    b.source_energy_per_h_kg,
                    b.declared_energy_per_h_kg,
                ]
                .map(value),
            )
            .chain(
                b.isotope_inventory_change
                    .into_iter()
                    .chain(b.partition_relative_error)
                    .map(|x| format!("{x:.17e}")),
            )
            .collect::<Vec<_>>();
        writeln!(f, "{}", row.join(","))?;
    }
    let mut inventory = fs::File::create(out.join("inventories.csv"))?;
    writeln!(
        inventory,
        "core_radius_m,compartment,neutral_H,neutral_D,ion_H,ion_D,mass_kg"
    )?;
    let mut control = fs::File::create(out.join("uniform-control.csv"))?;
    writeln!(
        control,
        "core_radius_m,product_H_fraction,initial_H_fraction,recovery,batch_yield,volume_fraction"
    )?;
    for (r, b) in cuts.iter().zip(&results) {
        for (name, n) in [
            ("initial", b.initial_inventory),
            ("final", b.final_inventory),
            ("product", b.product),
            ("tails", b.tails),
        ] {
            writeln!(
                inventory,
                "{r:.17e},{name},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                n.neutral[0],
                n.neutral[1],
                n.ion[0],
                n.ion[1],
                n.mass_kg()
            )?;
        }
        let uniform = vec![Cell::published_cold(); g.centers.len()];
        let u = collect(
            &g,
            &uniform,
            &uniform,
            *r,
            EnergyWindow {
                source_electrical_j: 0.,
                auxiliary: AuxiliaryEnergy::Unbounded,
                ..window
            },
        )?;
        writeln!(
            control,
            "{r:.17e},{},{},{},{:.17e},{:.17e}",
            value(u.product.h_atom_fraction()),
            value(u.initial_inventory.h_atom_fraction()),
            value(u.h_recovery),
            u.batch_yield,
            u.product_volume_m3 / (u.product_volume_m3 + u.tails_volume_m3)
        )?;
    }
    fs::write(
        out.join("scope.txt"),
        format!(
            "schema=hd-batch-collection-1\nevidence_status={}\nion_composition={}\nwindow=[{start:.17e},{end:.17e}] seconds; energy ledger and initial/end profiles matched\npartition=instantaneous full-axial core r<cut; outer annulus tails; electrode excluded; same volume fractions for neutrals and ions\nrecovery=product H nuclei / initial H nuclei; final-initial isotope defect reported separately\nrate=collected batch mass / this continuation duration, not continuous throughput\nenergy=source electrical plus explicitly declared auxiliary only; unknown auxiliary means no total; facility loads and extraction work unresolved\nlegacy=converted ion split is a declared reconstruction, not isotope-resolved accepted current-model evidence\nqualification=conditional collection calculation; no full-pulse convergence or experimental discharge validation\n",
            c["evidence_status"], c["ion_composition"]
        ),
    )?;
    fs::write(out.join("status.txt"), "complete\n")?;
    println!("Wrote {} cuts to {}", results.len(), out.display());
    Ok(())
}
fn main() -> Result<(), Box<dyn Error>> {
    let a = std::env::args().skip(1).collect::<Vec<_>>();
    if a.len() != 2 {
        return Err("usage: hd_collection CASE.txt NEW_OUTPUT_DIRECTORY".into());
    }
    run(Path::new(&a[0]), Path::new(&a[1]))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn complete_uniform_case_with_explicit_auxiliary_and_fresh_output() {
        let id = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root = std::env::temp_dir().join(format!("hd-collection-{}-{id}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let g = Grid::new(Geometry::PUBLISHED, 72, 17).unwrap();
        let profile = root.join("profile.csv");
        let ledger = root.join("ledger.csv");
        let config = root.join("case.txt");
        let output = root.join("result");
        discharge_profile::write_profile(
            &profile,
            &g,
            &vec![Cell::published_cold(); g.centers.len()],
            1.,
        )
        .unwrap();
        fs::write(&ledger, "accepted_steps,time_s,dt_s,boundary_J\n1,1,1,4\n").unwrap();
        fs::write(&config,format!("schema=hd-batch-collection-1\nnr=72\nnz=17\ninitial_profile=published-cold\nend_profile={}\nsource_ledger={}\nauxiliary_j=2\nion_composition=explicit\nevidence_status=conditional-current\ncore_radii_m=0.02,0.04,0.08\n",profile.display(),ledger.display())).unwrap();
        run(&config, &output).unwrap();
        let csv = fs::read_to_string(output.join("batch.csv")).unwrap();
        let mut lines = csv.lines();
        let fields = lines.next().unwrap().split(',').collect::<Vec<_>>();
        let index = |name| fields.iter().position(|x| *x == name).unwrap();
        let rows = lines.collect::<Vec<_>>();
        assert_eq!(rows.len(), 3);
        for line in rows {
            let values = line.split(',').collect::<Vec<_>>();
            assert_eq!(values.len(), fields.len());
            let number = |name| values[index(name)].parse::<f64>().unwrap();
            assert!((number("product_H_atom_fraction") - 0.5).abs() < 1e-14);
            assert!(
                (number("declared_supplied_J_per_H_kg") * number("H_product_kg") - 6.).abs()
                    < 1e-13
            );
        }
        assert!(run(&config, &output).is_err());
        fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn stale_and_incomplete_cases_rejected() {
        assert!(case("schema=old\n").is_err());
        assert!(case("schema=hd-batch-collection-1\nschema=hd-batch-collection-1").is_err());
    }
    #[test]
    fn ledger_window_and_stale_data_rejected() {
        let s = "accepted_steps,time_s,dt_s,boundary_J\n1,1,1,4\n2,2,1,7\n";
        assert_eq!(source_energy(s, 0., 2.).unwrap(), 7.);
        assert!(source_energy(s, 1., 2.).is_err());
        assert!(source_energy(s, 0., 3.).is_err());
        assert!(source_energy("time_s,supply_J\n2,7", 0., 2.).is_err());
        assert!(source_energy(&s.replace("2,2,1,7", "1,2,1,7"), 0., 2.).is_err());
    }
}
