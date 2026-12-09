//! Strict declared-seed summaries of raw H/D mode slopes, not validated transport coefficients.
//! Usage: cargo run --release --example hd_summary -- runs/CAMPAIGN
use std::{collections::BTreeMap, error::Error, fs::{self, OpenOptions}, io::Write, path::Path};

const PREFIX: &str = "kn_nominal,sigma_factor,resolution,seed,";
const LEGACY: &str = "H_early_m2_s,H_late_m2_s,D_early_m2_s,D_late_m2_s";
const CURRENT: &str = "H_early_m2_s,H_late_m2_s,D_early_m2_s,D_late_m2_s,X_early_m2_s,X_late_m2_s";
const RESOLUTIONS: [&str; 5] = ["cell128", "cell256", "cell512", "dt", "particle"];
const PRECISION_RESOLUTIONS: [&str; 5] = ["cell256", "cell512", "cell1024", "dt", "particle"];
const SEEDS: [u64; 5] = [11, 22, 33, 44, 55];
const T95: f64 = 2.776_445_105;
type Key = (usize, String, u64);
struct Data { observables: Vec<String>, rows: BTreeMap<Key, Vec<f64>>, legacy: bool, precision: bool, seeds: Vec<u64> }

fn precision_seeds(campaign: &str) -> Result<Vec<u64>, String> {
    let declarations: Vec<_> = campaign.lines().filter(|s| s.starts_with("precision=")).collect();
    if declarations != ["precision=true"] { return Err("precision campaign must declare precision=true exactly once".into()); }
    let declarations: Vec<_> = campaign.lines().filter_map(|s| s.strip_prefix("seeds=")).collect();
    if declarations.len()!=1 { return Err("precision campaign must declare seeds exactly once".into()); }
    let seeds = declarations[0].split(',').map(|s| s.parse::<u64>().map_err(|_| "invalid seed declaration".to_string())).collect::<Result<Vec<_>,_>>()?;
    if !(5..=100).contains(&seeds.len()) || seeds.iter().enumerate().any(|(i,&s)| s!=11*(i as u64+1)) {
        return Err("precision seeds must be 5..100 consecutive multiples of 11 beginning at 11".into());
    }
    Ok(seeds)
}

#[cfg(test)]
fn parse(status: &str, input: &str, precision: bool) -> Result<Data, String> {
    parse_with_seeds(status,input,precision,&SEEDS)
}
fn parse_with_seeds(status: &str, input: &str, precision: bool, seeds: &[u64]) -> Result<Data, String> {
    if status.trim() != "complete" { return Err("campaign status must be complete".into()); }
    let mut lines = input.lines();
    let header = lines.next().ok_or("missing header")?;
    let legacy = header == format!("{PREFIX}{LEGACY}");
    if !legacy && header != format!("{PREFIX}{CURRENT}") { return Err("unexpected mode-slopes.csv header".into()); }
    if precision && legacy { return Err("precision requires the HDX schema".into()); }
    let resolutions = if precision { PRECISION_RESOLUTIONS } else { RESOLUTIONS };
    let kn_count = if precision { 1 } else { 2 };
    let observables: Vec<String> = (if legacy { LEGACY } else { CURRENT }).split(',').map(str::to_owned).collect();
    let mut rows = BTreeMap::new();
    for (line, raw) in lines.enumerate() {
        let fields: Vec<_> = raw.split(',').collect();
        if fields.len() != 4 + observables.len() { return Err(format!("wrong column count at row {}", line+2)); }
        let kn = match fields[0].parse::<f64>() { Ok(0.1) => 0, Ok(1.0) => 1, _ => return Err("unexpected Kn".into()) };
        if kn >= kn_count { return Err("unexpected Kn for precision campaign".into()); }
        if fields[1].parse::<f64>() != Ok(1.0) { return Err("sigma_factor must be 1".into()); }
        if !resolutions.contains(&fields[2]) { return Err("unexpected resolution".into()); }
        let seed = fields[3].parse::<u64>().map_err(|_| "invalid seed")?;
        if !seeds.contains(&seed) { return Err("unexpected seed".into()); }
        let values = fields[4..].iter().map(|s| {
            let v = s.parse::<f64>().map_err(|_| "invalid slope")?;
            if !v.is_finite() { return Err("nonfinite slope"); }
            Ok(v)
        }).collect::<Result<Vec<_>, _>>()?;
        if rows.insert((kn, fields[2].into(), seed), values).is_some() { return Err("duplicate run key".into()); }
    }
    let expected = kn_count * resolutions.len() * seeds.len();
    if rows.len() != expected { return Err(format!("expected {expected} run keys, found {}", rows.len())); }
    for kn in 0..kn_count { for resolution in resolutions { for &seed in seeds {
        if !rows.contains_key(&(kn, resolution.into(), seed)) { return Err("missing run key".into()); }
    } } }
    Ok(Data { observables, rows, legacy, precision, seeds: seeds.to_vec() })
}

// Two-sided 95% Student-t quantiles: table through df29, then the
// Cornish-Fisher expansion through df^-4 (error below 2e-7 for df>=30).
fn t95(df: usize) -> f64 {
    const TABLE: [f64; 26] = [T95,2.5705818366,2.4469118511,2.3646242516,2.3060041352,2.2621571629,2.2281388520,2.2009851601,2.1788128297,2.1603686565,2.1447866879,2.1314495456,2.1199052992,2.1098155778,2.1009220402,2.0930240544,2.0859634473,2.0796138447,2.0738730679,2.0686576104,2.0638985616,2.0595385528,2.0555294386,2.0518305165,2.0484071418,2.0452296421];
    assert!(df>=4);
    if df<30 { return TABLE[df-4]; }
    let z: f64 = 1.959963984540054;
    let n=df as f64;
    z+(z.powi(3)+z)/(4.0*n)+(5.0*z.powi(5)+16.0*z.powi(3)+3.0*z)/(96.0*n.powi(2))
        +(3.0*z.powi(7)+19.0*z.powi(5)+17.0*z.powi(3)-15.0*z)/(384.0*n.powi(3))
        +(79.0*z.powi(9)+776.0*z.powi(7)+1482.0*z.powi(5)-1920.0*z.powi(3)-945.0*z)/(92160.0*n.powi(4))
}

fn stats(values: &[f64]) -> (f64, f64, f64) {
    let mean = values.iter().sum::<f64>() / values.len() as f64;
    let sd = (values.iter().map(|v| (v-mean).powi(2)).sum::<f64>() / (values.len()-1) as f64).sqrt();
    (mean, sd, t95(values.len()-1)*sd/(values.len() as f64).sqrt())
}

fn render(data: &Data) -> Result<String, String> {
    let mut csv = String::from("schema,quantity,kn_nominal,group,observable,n,mean,sample_sd,ci95_lower,ci95_upper\n");
    let schema = if data.legacy { "legacy_HD" } else { "HDX" };
    for kn in 0..if data.precision { 1 } else { 2 } {
        let kn_value = if kn == 0 { "0.1" } else { "1" };
        for (index, observable) in data.observables.iter().enumerate() {
            let get = |resolution: &str, seed| data.rows[&(kn, resolution.into(), seed)][index];
            let mut groups: Vec<(String, Vec<f64>)> = (if data.precision { PRECISION_RESOLUTIONS } else { RESOLUTIONS }).iter().map(|r| {
                (r.to_string(), data.seeds.iter().map(|&s| get(r,s)).collect())
            }).collect();
            for (a,b) in contrasts(data.precision) {
                groups.push((format!("{a}-{b}"),data.seeds.iter().map(|&s| get(a,s)-get(b,s)).collect()));
            }
            for (group, values) in groups {
                let (mean,sd,half) = stats(&values);
                if ![mean,sd,half,mean-half,mean+half].iter().all(|v| v.is_finite()) { return Err("nonfinite summary arithmetic".into()); }
                csv.push_str(&format!("{schema},raw_mode_log_slope_m2_s,{kn_value},{group},{observable},{},{mean},{sd},{},{}\n",values.len(),mean-half,mean+half));
            }
        }
    }
    Ok(csv)
}

fn contrasts(precision: bool) -> [(&'static str, &'static str); 4] {
    if precision { [("cell512","cell256"),("cell1024","cell512"),("dt","cell512"),("particle","cell512")] }
    else { [("cell256","cell128"),("cell512","cell256"),("dt","cell256"),("particle","cell256")] }
}

fn interval_inside(mean: f64, half: f64, tolerance: f64) -> bool {
    mean-half >= -tolerance && mean+half <= tolerance
}

fn precision_gate(data: &Data) -> Result<String, String> {
    let index = data.observables.iter().position(|x| x == "X_late_m2_s").ok_or("missing primary observable")?;
    let get = |r: &str, seed| data.rows[&(0,r.into(),seed)][index];
    let baseline = stats(&data.seeds.iter().map(|&s| get("cell512",s)).collect::<Vec<_>>()).0;
    if !baseline.is_finite() || baseline <= 0.0 { return Err("precision baseline X_late must be positive and finite".into()); }
    let tolerance = 0.1*baseline;
    let mut passed = true;
    let mut report = format!("primary=X_late_m2_s\nreference=cell512\nreference_mean={baseline}\nrelative_tolerance=0.1\nabsolute_tolerance={tolerance}\npaired_student_t_df={}\n",data.seeds.len()-1);
    for (a,b) in contrasts(true) {
        let (mean,_,half) = stats(&data.seeds.iter().map(|&s| get(a,s)-get(b,s)).collect::<Vec<_>>());
        if ![mean,half,mean-half,mean+half].iter().all(|v| v.is_finite()) { return Err("nonfinite precision arithmetic".into()); }
        passed &= interval_inside(mean,half,tolerance);
        report.push_str(&format!("{a}-{b}_ci95=[{},{}]\n",mean-half,mean+half));
    }
    report.push_str(if passed { "result=resolved_at_declared_tolerance\n" } else { "result=unresolved\n" });
    report.push_str("scope=numerical precision only; not physical validation or validated transport coefficients\n");
    Ok(report)
}

fn summarize(path: &Path, precision: bool) -> Result<(), Box<dyn Error>> {
    let seeds = if precision { precision_seeds(&fs::read_to_string(path.join("campaign.txt"))?)? } else { SEEDS.to_vec() };
    let data = parse_with_seeds(&fs::read_to_string(path.join("status.txt"))?, &fs::read_to_string(path.join("mode-slopes.csv"))?, precision, &seeds)?;
    let output = render(&data)?;
    let gate = if precision { Some(precision_gate(&data)?) } else { None };
    if gate.is_some() && path.join("precision-gate.txt").exists() { return Err("precision-gate.txt already exists".into()); }
    // Validate every source row and computed value before creating any output.
    let mut file = OpenOptions::new().write(true).create_new(true).open(path.join("ensemble.csv"))?;
    file.write_all(output.as_bytes())?;
    if let Some(gate) = gate {
        OpenOptions::new().write(true).create_new(true).open(path.join("precision-gate.txt"))?.write_all(gate.as_bytes())?;
    }
    println!("Wrote {} (schema {}; raw mode slopes, not validated transport coefficients)",path.join("ensemble.csv").display(),if data.legacy { "legacy_HD" } else { "HDX" });
    Ok(())
}

fn main() -> Result<(), Box<dyn Error>> {
    let mut precision = false;
    let mut path = None;
    for arg in std::env::args().skip(1) {
        if arg == "--precision" { precision = true; }
        else if arg.starts_with("--") || path.replace(arg).is_some() { return Err("usage: hd_summary [--precision] runs/CAMPAIGN".into()); }
    }
    summarize(Path::new(&path.ok_or("missing campaign path")?), precision)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(current: bool) -> String {
        let mut csv = format!("{PREFIX}{}\n",if current { CURRENT } else { LEGACY });
        for kn in ["0.1","1"] { for r in RESOLUTIONS { for seed in SEEDS {
            csv.push_str(&format!("{kn},1,{r},{seed},1,2,3,4{}\n",if current { ",5,6" } else { "" }));
        } } }
        csv
    }
    fn precision_fixture() -> String {
        let mut csv = format!("{PREFIX}{CURRENT}\n");
        for r in PRECISION_RESOLUTIONS { for seed in SEEDS {
            csv.push_str(&format!("0.1,1,{r},{seed},1,2,3,4,5,10\n"));
        } }
        csv
    }
    #[test]
    fn precision_seed_declarations_and_degrees_of_freedom() {
        for bad in ["precision=true", "precision=true\nseeds=11,22,33,44,55\nseeds=11,22,33,44,55", "precision=true\nseeds=11,22,33,44,x", "precision=true\nseeds=11,22,33,44,44", "precision=true\nseeds=22,33,44,55,66"] { assert!(precision_seeds(bad).is_err()); }
        let seeds: Vec<_> = (1..=20).map(|i| 11*i).collect();
        let declaration = format!("precision=true\nseeds={}",seeds.iter().map(u64::to_string).collect::<Vec<_>>().join(","));
        assert_eq!(precision_seeds(&declaration).unwrap(),seeds);
        let mut csv=format!("{PREFIX}{CURRENT}\n");
        for r in PRECISION_RESOLUTIONS { for seed in &seeds { csv.push_str(&format!("0.1,1,{r},{seed},1,2,3,4,5,10\n")); } }
        let data=parse_with_seeds("complete",&csv,true,&seeds).unwrap();
        assert_eq!(data.rows.len(),100);
        assert!(precision_gate(&data).unwrap().contains("paired_student_t_df=19"));
        assert!(render(&data).unwrap().contains(",20,"));
        assert!(parse_with_seeds("complete",&precision_fixture(),true,&seeds).is_err());
        assert!((t95(19)-2.0930240544).abs()<1e-10);
        assert!((t95(30)-2.0422724563).abs()<2e-7);
        assert!((t95(99)-1.9842169515).abs()<2e-7);
        let values: Vec<_> = (1..=20).map(|i| i as f64).collect();
        let (_,sd,half)=stats(&values);
        assert!((half-2.0930240544*sd/20_f64.sqrt()).abs()<1e-10);
    }
    #[test]
    fn precision_keys_and_primary_gate() {
        let csv = precision_fixture();
        let data = parse("complete",&csv,true).unwrap();
        assert_eq!(data.rows.len(),25);
        assert_eq!(render(&data).unwrap().lines().count(),55);
        assert!(precision_gate(&data).unwrap().contains("result=resolved_at_declared_tolerance"));
        assert!(parse("complete",&csv,false).is_err());
        assert!(parse("running",&csv,true).is_err());
        let first = csv.lines().nth(1).unwrap();
        assert!(parse("complete",&format!("{csv}{first}\n"),true).is_err());
        assert!(parse("complete",&csv.lines().take(25).collect::<Vec<_>>().join("\n"),true).is_err());
        let shifted = csv.replace(",particle,11,1,2,3,4,5,10",",particle,11,1,2,3,4,5,30");
        assert!(precision_gate(&parse("complete",&shifted,true).unwrap()).unwrap().contains("result=unresolved"));
        let negative = csv.replace(",5,10",",5,-10");
        assert!(precision_gate(&parse("complete",&negative,true).unwrap()).is_err());
    }
    #[test]
    fn gate_accepts_closed_boundaries_only() {
        assert!(interval_inside(0.,1.,1.));
        assert!(interval_inside(1.,0.,1.));
        assert!(interval_inside(-1.,0.,1.));
        assert!(!interval_inside(0.,1.000_000_1,1.));
        assert!(!interval_inside(0.5,0.6,1.));
    }
    #[test]
    fn rejects_pre_completion_and_stale_status() {
        for status in ["running", "failed", "complete\nrunning", ""] { assert!(parse(status,&fixture(true),false).is_err()); }
    }
    #[test]
    fn rejects_duplicate_and_missing_keys() {
        let csv = fixture(true);
        let first = csv.lines().nth(1).unwrap();
        assert!(parse("complete",&format!("{csv}{first}\n"),false).is_err());
        let mut lines: Vec<_> = csv.lines().collect();
        lines.pop();
        assert!(parse("complete",&lines.join("\n"),false).is_err());
        lines[1] = lines[2];
        assert!(parse("complete",&lines.join("\n"),false).is_err());
    }
    #[test]
    fn rejects_header_mismatch_and_nonfinite_values() {
        assert!(parse("complete",&fixture(true).replacen("X_late_m2_s","extra",1),false).is_err());
        for bad in ["NaN","inf","-inf","garbage"] {
            assert!(parse("complete",&fixture(true).replacen(",1,2,3,4,",&format!(",{bad},2,3,4,"),1),false).is_err());
        }
    }
    #[test]
    fn supports_explicit_legacy_and_paired_statistics() {
        let d = parse("complete\n",&fixture(false),false).unwrap();
        assert!(d.legacy);
        let out = render(&d).unwrap();
        assert_eq!(out.lines().count(),73);
        assert!(out.contains("legacy_HD,raw_mode_log_slope_m2_s,0.1,dt-cell256,H_early_m2_s,5,0,0,0,0"));
        assert_eq!(stats(&[1.,2.,3.,4.,5.]),(3.,2.5_f64.sqrt(),T95/2_f64.sqrt()));
        assert!(!parse("complete",&fixture(true),false).unwrap().legacy);
    }
    #[test]
    fn precision_requires_unique_declaration_before_output() {
        let dir = std::env::temp_dir().join(format!("hd-precision-summary-{}",std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("status.txt"),"complete").unwrap();
        fs::write(dir.join("mode-slopes.csv"),precision_fixture()).unwrap();
        for declaration in ["precision=false", "", "precision=true\nprecision=true"] {
            fs::write(dir.join("campaign.txt"),declaration).unwrap();
            assert!(summarize(&dir,true).is_err());
            assert!(!dir.join("ensemble.csv").exists());
        }
        fs::write(dir.join("campaign.txt"),"precision=true\nseeds=11,22,33,44,55").unwrap();
        summarize(&dir,true).unwrap();
        assert!(fs::read_to_string(dir.join("precision-gate.txt")).unwrap().contains("result=resolved_at_declared_tolerance"));
        assert!(summarize(&dir,true).is_err());
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn refuses_output_overwrite() {
        let dir = std::env::temp_dir().join(format!("hd-summary-{}",std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("status.txt"),"complete").unwrap();
        fs::write(dir.join("mode-slopes.csv"),fixture(true)).unwrap();
        fs::write(dir.join("ensemble.csv"),"preserve").unwrap();
        assert!(summarize(&dir,false).is_err());
        assert_eq!(fs::read_to_string(dir.join("ensemble.csv")).unwrap(),"preserve");
        fs::remove_file(dir.join("ensemble.csv")).unwrap();
        fs::write(dir.join("status.txt"),"running").unwrap();
        assert!(summarize(&dir,false).is_err());
        assert!(!dir.join("ensemble.csv").exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
