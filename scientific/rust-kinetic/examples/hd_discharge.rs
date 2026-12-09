//! Public Table 3 bridge, prescribed candidate current, and Maxwell pair-energy audit.
//! No interpolated discharge profiles or measured waveform are supplied.
//! cargo run --example hd_discharge -- runs/hd-discharge
use plasma_kinetic::hydrogen::Maxwell;
use std::{collections::BTreeSet, error::Error, fs, path::Path};

const SOURCE: &str = "https://arxiv.org/html/2611.37058v1#S7.T3";
const CSV: &str = include_str!("../reference/hd-discharge-reference.csv");
const HEADER: &str = "time_s,current_A,radius_m,lambda_m,kn_density,kn_composition,composition_bound";
const CURRENTS: [u32; 5] = [760, 960, 1250, 1370, 1550];
const RADII: [f64; 5] = [0.02, 0.04, 0.08, 0.12, 0.17];
const SEPARATION: &str = include_str!("../reference/hd-separation-reference.csv");

// Figure 6 is already an atomic factor: never apply sqrt a second time.
fn separation_comparison(csv: &str) -> Result<String,String> {
    let mut lines = csv.lines();
    if lines.next()!=Some(concat!("nominal_peak_current_A,digitized_experiment_current_A,atomic_separation_factor,",
        "digitization_absolute_uncertainty,paper_relative_experimental_uncertainty,paper_absolute_experimental_uncertainty,",
        "plotted_errorbar_lower,plotted_errorbar_upper,published_model_mean,published_model_window_min,published_model_window_max")) {
        return Err("unexpected atomic separation schema".into());
    }
    let mut seen = BTreeSet::new();
    let mut out = String::from("nominal_peak_current_A,digitized_atomic_experiment,digitized_published_model_mean,published_model_relative_difference,experimental_accuracy_absolute,digitization_absolute_uncertainty\n");
    for line in lines {
        let f: Vec<_> = line.split(',').collect();
        if f.len()!=11 { return Err("expected eleven separation columns".into()); }
        let current: u32 = f[0].parse().map_err(|_| "invalid nominal current")?;
        if !CURRENTS.contains(&current) || !seen.insert(current) { return Err("unexpected or duplicate separation current".into()); }
        let n: Vec<f64> = f[1..].iter().map(|s| {
            let v: f64 = s.parse().map_err(|_| "invalid reference number")?;
            if !v.is_finite() || v<=0.0 { return Err("expected finite positive reference value"); }
            Ok(v)
        }).collect::<Result<_,_>>()?;
        let (alpha,digitization,relative,absolute,lower,upper,mean,min,max) = (n[1],n[2],n[3],n[4],n[5],n[6],n[7],n[8],n[9]);
        if relative!=0.15 || (absolute-relative*alpha).abs()>1e-6
            || (lower-(1.0-relative)*alpha).abs()>1e-6 || (upper-(1.0+relative)*alpha).abs()>1e-6
            || !(min..=max).contains(&mean) { return Err("inconsistent digitized uncertainty or model range".into()); }
        out.push_str(&format!("{current},{alpha},{mean},{:.12e},{absolute},{digitization}\n",mean/alpha-1.0));
    }
    if seen.len()!=5 { return Err("expected five separation targets".into()); }
    Ok(out)
}

// Published inputs are kept separate from derived inventory and Table 3 diagnostics.
const PAPER: &str = "https://arxiv.org/html/2611.37058v1";
const RADIUS_M: f64 = 0.18;
const FULL_LENGTH_M: f64 = 0.85;
const CATHODE_RADIUS_M: f64 = 0.0275;
const CATHODE_LENGTH_M: f64 = 0.15;
const FILL_TORR: f64 = 0.3;
const INITIAL_K: f64 = 300.0;
const TORR_PA: f64 = 101325.0 / 760.0;
const BOLTZMANN: f64 = 1.380649e-23;

fn molecular_density() -> f64 { FILL_TORR * TORR_PA / (BOLTZMANN * INITIAL_K) }
fn atomic_density() -> f64 { 2.0 * molecular_density() }
fn gas_volume_half() -> f64 {
    std::f64::consts::PI * (RADIUS_M.powi(2) * FULL_LENGTH_M / 2.0
        - CATHODE_RADIUS_M.powi(2) * CATHODE_LENGTH_M)
}

fn case_inputs_csv() -> String {
    let mut out = String::from("quantity,value,unit,status,section,provenance\n");
    let rows = [
        ("vessel_radius", RADIUS_M, "m", "published_model", "II.3"),
        ("vessel_full_length", FULL_LENGTH_M, "m", "published_experiment", "II.2"),
        ("domain_half_length", FULL_LENGTH_M / 2.0, "m", "published_model", "II.3"),
        ("cathode_radius", CATHODE_RADIUS_M, "m", "published_model", "II.3"),
        ("cathode_protrusion", CATHODE_LENGTH_M, "m", "published_model", "II.3"),
        ("fill_pressure", FILL_TORR, "Torr", "published_experiment", "II.2"),
        ("fill_pressure_SI", FILL_TORR * TORR_PA, "Pa", "unit_conversion", "II.2"),
        ("initial_gas_and_wall_temperature", INITIAL_K, "K", "published_model", "II.3"),
        ("molecular_H2_number_fraction", 0.5, "1", "published_experiment", "II.2"),
        ("molecular_D2_number_fraction", 0.5, "1", "published_experiment", "II.2"),
        ("axial_magnetic_field", 0.5, "T", "published_experiment", "II.2"),
        ("seed_electron_density", 1e18, "m^-3", "published_model", "II.3"),
        ("seed_electron_temperature", 0.25, "eV", "published_model", "II.3"),
        ("current_peak_time", 0.003, "s", "published_candidate", "II.3"),
        ("capacitor_bank", 0.001575, "F", "published_experiment", "II.2"),
        ("stop_time", 0.0035, "s", "published_model", "II.3"),
        ("molecular_fill_number_density", molecular_density(), "m^-3", "ideal_gas_derived", "II.3"),
        ("atomic_total_number_density", atomic_density(), "m^-3", "mass_preserving_conversion", "II.3"),
        ("atomic_H_number_density", atomic_density() / 2.0, "m^-3", "mass_preserving_conversion", "II.3"),
        ("atomic_D_number_density", atomic_density() / 2.0, "m^-3", "mass_preserving_conversion", "II.3"),
        ("half_domain_gas_volume", gas_volume_half(), "m^3", "flat_cylinder_geometry_derived", "II.3"),
        ("half_domain_initial_atom_inventory", gas_volume_half() * atomic_density(), "1", "ideal_gas_derived", "II.3"),
    ];
    for (name, value, unit, status, section) in rows {
        out.push_str(&format!("{name},{value:.15e},{unit},{status},{section},{PAPER}#S2\n"));
    }
    out
}

fn sampling_csv() -> String {
    let mut out = String::from("diagnostic,peak_current_A,radius_m,z_m,time_s,window_end_s,provenance\n");
    for peak in CURRENTS {
        for radius in [0.08, 0.17] {
            out.push_str(&format!("experimental_nominal_sample,{peak},{radius},0.425,0.0025,,{PAPER}#S2.SS2\n"));
            out.push_str(&format!("published_model_separation_window,{peak},{radius},0.425,0.0025,0.0035,{PAPER}#S6.SS3\n"));
        }
        for radius in RADII {
            out.push_str(&format!("simulated_Table3,{peak},{radius},0.425,0.003,,{SOURCE}\n"));
        }
    }
    out
}

#[derive(Debug)]
struct Sample { current: u32, radius: f64, lambda: f64, kn_n: f64, kn_x: f64, bound: bool }
impl Sample {
    fn lengths(&self) -> (f64, f64) { (self.lambda / self.kn_n, self.lambda / self.kn_x) }
}

fn parse(csv: &str) -> Result<Vec<Sample>, String> {
    let mut lines = csv.lines();
    if lines.next() != Some(HEADER) { return Err("unexpected reference schema".into()); }
    let mut seen = BTreeSet::new();
    let mut samples = Vec::new();
    for line in lines {
        let f: Vec<_> = line.split(',').collect();
        if f.len() != 7 { return Err("expected seven columns".into()); }
        let number = |i: usize| -> Result<f64, String> {
            let v: f64 = f[i].parse().map_err(|_| "invalid number")?;
            if !v.is_finite() || v <= 0.0 { return Err("expected finite positive number".into()); }
            Ok(v)
        };
        if number(0)? != 0.003 { return Err("Table 3 requires t=0.003 s".into()); }
        let current = f[1].parse().map_err(|_| "invalid current")?;
        if !CURRENTS.contains(&current) { return Err("unexpected current".into()); }
        let radius = number(2)?;
        let ri = RADII.iter().position(|&r| r == radius).ok_or("unexpected radius")?;
        if !seen.insert((current, ri)) { return Err("duplicate current/radius".into()); }
        let lambda = number(3)?;
        let kn_n = number(4)?;
        let kn_x = number(5)?;
        let bound = ri == 4;
        if f[6] != if bound { "upper_exclusive" } else { "exact_rounded" }
            || (bound && kn_x != 0.001) { return Err("invalid composition bound".into()); }
        samples.push(Sample { current, radius, lambda, kn_n, kn_x, bound });
    }
    if seen.len() != 25 { return Err("expected all 25 Table 3 samples".into()); }
    Ok(samples)
}

fn render(samples: &[Sample]) -> String {
    let mut out = String::from("current_A,radius_m,lambda_viscosity_m,kn_density,kn_composition,composition_bound,Ln_m,Lx_m,Lx_relation\n");
    for s in samples {
        let (ln, lx) = s.lengths();
        out.push_str(&format!("{},{},{},{},{},{},{:.12},{:.12},{}\n", s.current, s.radius,
            s.lambda, s.kn_n, s.kn_x, if s.bound { "upper_exclusive" } else { "exact_rounded" },
            ln, lx, if s.bound { "greater_than" } else { "rounded_estimate" }));
    }
    out
}

// Paper Eq. (1), section II.3: a prescribed candidate, not a measured waveform.
fn candidate_current(peak_a: f64, time_s: f64) -> f64 {
    let x = time_s / 0.003;
    peak_a * x * (1.0 - x).exp()
}

fn waveform_csv() -> String {
    let mut out = String::from("peak_current_A,time_s,candidate_current_A\n");
    for peak in CURRENTS {
        for time in [0.0, 0.0005, 0.001, 0.002, 0.0025, 0.003, 0.0035, 0.012, 0.015] {
            out.push_str(&format!("{peak},{time},{:.12}\n", candidate_current(peak as f64, time)));
        }
    }
    out
}

// Equal-temperature, zero-relative-drift Maxwellians give E_rel = mu*g^2/2
// with density 2/sqrt(pi)*sqrt(E)/(kT)^(3/2)*exp(-E/kT), independent of masses.
// In y=sqrt(E/kT), the density is smooth: 4/sqrt(pi)*y^2*exp(-y^2).
fn maxwell_interval(a: f64, b: f64, panels: usize) -> f64 {
    assert!(panels > 0 && panels % 2 == 0);
    let h = (b - a) / panels as f64;
    let density = |y: f64| 4.0 / std::f64::consts::PI.sqrt() * y * y * (-y * y).exp();
    let mut sum = density(a) + density(b);
    for i in 1..panels {
        sum += (if i % 2 == 0 { 2.0 } else { 4.0 }) * density(a + i as f64 * h);
    }
    sum * h / 3.0
}

fn energy_probabilities(kt_ev: f64, panels: usize) -> [f64; 3] {
    let lower = (0.1 / kt_ev).sqrt();
    let upper = (10.0 / kt_ev).sqrt();
    let below = maxwell_interval(0.0, lower, panels);
    // Integrate the survival tail directly to avoid cancellation for cold gas.
    // Beyond upper+12 the omitted probability is < 1e-70 for these temperatures.
    let above = maxwell_interval(upper, upper + 12.0, panels);
    [below, 1.0 - below - above, above]
}

fn energy_csv() -> String {
    let mut out = String::from("temperature,kT_eV,pair_probability_below_0.1eV,pair_probability_0.1_to_10eV,pair_probability_above_10eV\n");
    for (label, kt_ev) in [("300K", 300.0 * 8.617333262145e-5), ("1eV", 1.0), ("1.4eV", 1.4)] {
        let p = energy_probabilities(kt_ev, 16384);
        out.push_str(&format!("{label},{kt_ev},{:.12e},{:.12e},{:.12e}\n", p[0], p[1], p[2]));
    }
    out
}

// Conditional local bridge: same transport model, no fitted discharge profile.
const LOCAL_KT: f64 = 1.602176634e-19;
const LOCAL_MH: f64 = 1.6735575e-27;
const LOCAL_MD: f64 = 3.3435838e-27;
const LOCAL_N: f64 = 1.414213562373095e21;
const LOCAL_K: f64 = 100.0;
fn mixture_viscosity(n: f64) -> (f64, f64) {
    let q = Maxwell::new(LOCAL_KT/BOLTZMANN,[LOCAL_MH,LOCAL_MD]).unwrap();
    let a=q.alpha();
    let d=2.0/(a+1.0);
    let e=6.0*a/((a+1.0)*(a+2.0));
    let fa=LOCAL_MH/(LOCAL_MH+LOCAL_MD);
    let fb=1.0-fa;
    let cross=n/2.0*q.pair_kernel(0,1);
    let hh=cross*(2.0*fa*fb*d+fb*fb*e)+n/2.0*q.pair_kernel(0,0)*e/2.0;
    let hd=cross*fb*fb*(e-2.0*d);
    let dd=cross*(2.0*fa*fb*d+fa*fa*e)+n/2.0*q.pair_kernel(1,1)*e/2.0;
    let dh=cross*fa*fa*(e-2.0*d);
    let det=hh*dd-hd*dh;
    let ch=LOCAL_KT/LOCAL_MH;
    let cd=LOCAL_KT/LOCAL_MD;
    let vh=(dd*ch-hd*cd)/det;
    let vd=(hh*cd-dh*ch)/det;
    let mu=n/2.0*(LOCAL_MH*vh+LOCAL_MD*vd);
    let lambda=mu/(n*LOCAL_KT)*(std::f64::consts::PI*LOCAL_KT/(LOCAL_MH+LOCAL_MD)).sqrt();
    (mu,lambda)
}
fn local_closure_csv(samples: &[Sample]) -> String {
    let sample=samples.iter().find(|s| s.current==960 && s.radius==0.08).unwrap();
    let (ln,lx)=sample.lengths();
    let (mu,lambda)=mixture_viscosity(LOCAL_N);
    let conditional_n=LOCAL_N*lambda/sample.lambda;
    let en=1.0/(LOCAL_K*ln);
    let ex=1.0/(LOCAL_K*lx);
    let mut out=String::from("quantity,value,unit,status,provenance\n");
    for (key,value,unit,status) in [
        ("peak_current",960.0,"A","published_Table3"),
        ("radius",0.08,"m","published_Table3"),
        ("time",0.003,"s","published_Table3"),
        ("lambda_viscosity",sample.lambda,"m","published_Table3"),
        ("Ln",ln,"m","derived_rounded_Table3"),("Lx",lx,"m","derived_rounded_Table3"),
        ("kT",1.0,"eV","conditional"),("H_mean_fraction",0.5,"1","conditional"),
        ("D_mean_fraction",0.5,"1","conditional"),("wavenumber",LOCAL_K,"m^-1","conditional"),
        ("reference_density",LOCAL_N,"m^-3","conditional"),
        ("mixture_viscosity",mu,"Pa_s","Maxwell_mixture_derived"),
        ("reference_lambda_viscosity",lambda,"m","Maxwell_mixture_derived"),
        ("matched_total_density",conditional_n,"m^-3","conditional_lambda_match"),
        ("epsilon_density",en,"1","local_gradient_match"),("epsilon_composition",ex,"1","local_gradient_match"),
        ("a_H",en-ex,"1","conditional_joint_cosine"),("a_D",en+ex,"1","conditional_joint_cosine")
    ] {
        let provenance=match status {
            "conditional" => "declared_local_scenario".to_string(),
            "Maxwell_mixture_derived" => "https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario".to_string(),
            "conditional_lambda_match" => format!("{SOURCE};https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario"),
            "conditional_joint_cosine" => format!("declared_local_scenario;{SOURCE} gradient_lengths"),
            _ => SOURCE.to_string(),
        };
        out.push_str(&format!("{key},{value:.15e},{unit},{status},{provenance}\n"));
    }
    out
}

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() != 1 { return Err("usage: hd_discharge runs/NEW_DIRECTORY".into()); }
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..").canonicalize()?;
    let runs = root.join("runs");
    fs::create_dir_all(&runs)?;
    let requested = Path::new(&args[0]);
    let output = if requested.is_absolute() { requested.to_path_buf() } else { root.join(requested) };
    let parent = output.parent().ok_or("missing output parent")?.canonicalize()?;
    if parent != runs.canonicalize()? { return Err("output must be a fresh direct child of ignored runs/".into()); }
    let samples = parse(CSV)?;
    let comparison = separation_comparison(SEPARATION)?;
    fs::create_dir(&output)?;
    fs::write(output.join("status.txt"), "incomplete\n")?;
    fs::write(output.join("reference.csv"), CSV)?;
    fs::write(output.join("separation-targets.csv"), SEPARATION)?;
    fs::write(output.join("published-model-comparison.csv"), comparison)?;
    fs::write(output.join("SEPARATION-SCOPE.md"), "# Figure 6 separation targets\n\nCao and Acciarri arXiv2611.37058v1, PDF page15 Figure6. Vector marker centers/errorbars and model mean/window range were extracted with PyMuPDF and visually crosschecked against the PDF render.\nValues already represent atomic sqrt(alpha_mol); do not take another square root. Nominal current labels and plotted experimental current coordinates are separate. Plotted x extraction accuracy is estimated at1A; nominal-label differences up to6A remain unexplained and are not experimental current error bars.\nConservative digitization allowance is0.01 in alpha, separate from the plotted15% experimental accuracy. Extra decimal digits are reconstruction precision. Model band is range over saved states2.5–3.5ms, not a confidence interval. The original experimental uncertainty basis was not independently recovered.\nPublished-model comparison reproduces the figure comparison, not a fresh simulation or validation of this project.\n")?;
    fs::write(output.join("case-inputs.csv"), case_inputs_csv())?;
    fs::write(output.join("sampling-contract.csv"), sampling_csv())?;
    fs::write(output.join("local-closure-contract.csv"),local_closure_csv(&samples))?;
    fs::write(output.join("local-closure-scope.txt"), "Conditional 1 eV equal-fraction neutral H/D Maxwell mixture; not an observed density or temperature and not a discharge rerun. Table3 960 A radius0.08 m supplies lambda=2.4 mm and gradient lengths. Viscosity solves the two-species offdiagonal second-moment relaxation matrix; lambda=mu/(n kT)*sqrt(pi kT/(2 mbar)). Density is chosen only to match that lambda.\nLocal recipe: n_H=n0/2*(1+(epsilon_n-epsilon_x)*cos(kx)); n_D=n0/2*(1+(epsilon_n+epsilon_x)*cos(kx)). The global species means are equal. At cos(kx)=0 gradient magnitudes are |d ln n/dx|=k epsilon_n and |d ln x_D/dx|=k epsilon_x. x_D=(1+(epsilon_n+epsilon_x)*cos(kx))/(2*(1+epsilon_n*cos(kx))) is rational, not a pure cosine. Signs depend on which zero crossing is chosen. No kinetic trajectory is computed by this export.\n")?;
    fs::write(output.join("case-scope.txt"), "Geometry: half device with end plate z=0 and symmetry midplane z=0.425 m; flat cylindrical cathode occupies r<0.0275 m and z<0.15 m. Experimental tips are hemispherical; the published model uses flat tips.\nFill: ideal-gas molecular number density p/(kB*T); convert to atomic H/D by doubling total particle density at equal fractions. Atomic pressure at unchanged 300 K is twice molecular fill pressure. No seed-ion subtraction is specified here.\nBoundary contract: central cathode; grounded vessel anode; insulating end wall. Published model assumes each cathode receives the quoted current; experimental polarity is unspecified. Current distribution requires the coupled conductivity solve; total current alone does not supply a spatial forcing field.\nObservable: alpha=(n_D/n_H at 0.17 m)/(n_D/n_H at 0.08 m) on the midplane. Experiment reports sqrt of molecular separation, with stated +/-15 percent accuracy; nominal time 2.5 ms and valve duration 1 to 1.5 ms. Published model compares a 2.5 to 3.5 ms window mean and range. Table 3 is a separate 3 ms simulated diagnostic.\nFigure 6 contains the per-current experimental separation points graphically; exact numerical values are not provided in the inspected HTML text. Digitized atomic separation targets are exported separately; no reconstructed discharge profiles are exported.\nThis executable exports a matched input and observable contract; it does not evolve the coupled discharge or validate experimental separation.\n")?;
    fs::write(output.join("hd_discharge.rs"), include_bytes!("hd_discharge.rs"))?;
    fs::write(output.join("gradient-lengths.csv"), render(&samples))?;
    fs::write(output.join("candidate-current.csv"), waveform_csv())?;
    fs::write(output.join("neutral-pair-energy.csv"), energy_csv())?;
    fs::write(output.join("audit-scope.txt"), "Current: paper section II.3 Eq. (1), tau=3 ms; prescribed candidate, not measured.\nThe measured current waveform is unpublished. Samples include the 2.5 ms measurement time and 3 ms current peak.\nEnergy: independent equal-temperature neutral Maxwellians with zero relative mean drift; E_rel=mu*g^2/2.\nThe three bins are number-pair probabilities, not collision-weighted fractions.\nCollision-weighted fractions require cross-section times relative-speed weighting and species-specific data.\nComposite Simpson quadrature uses y=sqrt(E_rel/kT), 16384 even panels per interval.\nThe survival tail is integrated directly to sqrt(10/kT)+12; truncation is below 1e-70 for these cases.\nThese illustrative thermal distributions are not reconstructed discharge temperatures.\nEnergy-window probabilities alone do not validate cross-sections, collision rates, or extrapolation beyond a data window.\n")?;
    fs::write(output.join("source.txt"), format!(
        "{SOURCE}\nCao and Acciarri, Table 3, arXiv:2611.37058v1 (27 Nov 2026).\n\
        Source: simulated midplane at current peak t=0.003 s; experimental sampling t=0.0025 s.\n\
        lambda is the source viscosity-based mean free path, not a DSMC mean flight.\n\
        Ln=lambda/Kn_n; Lx=lambda/Kn_x. Outer Kn_x<0.001 gives Lx>lambda/0.001.\n\
        Rounded source numbers imply rounded gradient-length estimates.\n\
        No density, temperature, velocity or composition profiles are reconstructed.\n\
        Local conditional bridge: local-closure-contract.csv and local-closure-scope.txt; hd_discharge.rs freezes its algebraic source.\n\
        Protocol: compare same current, radius, time and midplane; compute identical gradient diagnostics\n\
        using the same viscosity closure. Keep kinetic mean-flight diagnostics separate.\n\
        Full profiles require author data: n_H,n_D,T_H,T_D,u_H,u_D and plasma forcing versus r,z,t,\n\
        plus transport closure, masks, initial/boundary data and units. No profile interpolation is used.\n\
        Status means source-table conversion complete, not a discharge simulation or experimental validation.\n"))?;
    fs::write(output.join("status.txt"), "complete\n")?;
    println!("{}", output.display());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conditional_mixture_viscosity_and_density_scaling() {
        let (mu,lambda)=mixture_viscosity(LOCAL_N);
        assert!((mu/1.31582737836e-4-1.0).abs()<1e-10);
        assert!((lambda/0.00581668431053-1.0).abs()<1e-10);
        let (mu2,lambda2)=mixture_viscosity(2.0*LOCAL_N);
        assert!((mu2/mu-1.0).abs()<1e-14);
        assert!((lambda2/lambda-0.5).abs()<1e-14);
        let n=LOCAL_N*lambda/0.0024;
        assert!((n/3.4275141e21-1.0).abs()<1e-7);
        assert!((mixture_viscosity(n).1/0.0024-1.0).abs()<1e-14);
    }
    #[test]
    fn joint_cosine_is_positive_and_matches_local_gradients() {
        let samples=parse(CSV).unwrap();
        let s=samples.iter().find(|s|s.current==960 && s.radius==0.08).unwrap();
        assert_eq!(s.lambda,0.0024);
        assert_eq!(s.kn_n,0.089);
        assert_eq!(s.kn_x,0.045);
        let (ln,lx)=s.lengths();
        let en=1.0/(LOCAL_K*ln);
        let ex=1.0/(LOCAL_K*lx);
        let ah=en-ex;
        let ad=en+ex;
        assert!(ah.abs()<1.0 && ad.abs()<1.0);
        assert!((en-0.37083333333333335).abs()<1e-14);
        assert!((ex-0.1875).abs()<1e-14);
        // At cos=0, each species density is n0/2; choose the crossing with -sin=1.
        let h=0.5; let d=0.5;
        let hp=0.5*LOCAL_K*ah; let dp=0.5*LOCAL_K*ad;
        let grad_n=(hp+dp)/(h+d);
        let grad_x=dp/d-(hp+dp)/(h+d);
        assert!((grad_n*ln-1.0).abs()<1e-14);
        assert!((grad_x*lx-1.0).abs()<1e-14);
        assert_eq!(local_closure_csv(&samples).lines().count(),19);
        for row in local_closure_csv(&samples).lines().skip(1) {
            let fields: Vec<_>=row.split(',').collect();
            let (status,origin)=(fields[3],fields[4]);
            if status=="conditional" {
                assert_eq!(origin,"declared_local_scenario");
            }
            if status=="Maxwell_mixture_derived" {
                assert!(origin.contains("10.1063/1.3495980"));
                assert!(!origin.contains(SOURCE));
            }
            if status=="conditional_lambda_match" {
                assert!(origin.contains(SOURCE) && origin.contains("declared_local_scenario"));
            }
        }
    }
    #[test]
    fn digitized_atomic_targets_and_stale_molecular_schema() {
        let comparison = separation_comparison(SEPARATION).unwrap();
        let first: Vec<_> = comparison.lines().nth(1).unwrap().split(',').collect();
        assert_eq!(first[1].parse::<f64>().unwrap(),1.717557);
        let relative = first[3].parse::<f64>().unwrap();
        assert!((relative-(2.166770/1.717557-1.0)).abs()<1e-12);
        for bad in [SEPARATION.replacen("atomic_separation_factor","molecular_separation_factor",1),
            SEPARATION.replacen("1.717557","NaN",1),
            SEPARATION.lines().take(5).collect::<Vec<_>>().join("\n"),
            format!("{SEPARATION}{}\n",SEPARATION.lines().nth(1).unwrap()),
            SEPARATION.replacen("0.15,","0.075,",1)] {
            assert!(separation_comparison(&bad).is_err());
        }
    }
    #[test]
    fn atomic_conversion_preserves_molecular_mass() {
        // Independent SI ideal-gas result, at 0.3 Torr and 300 K.
        assert!((molecular_density() / 9.656499836022958e21 - 1.0).abs() < 1e-12);
        let h_mass = 1.0078 * 1.66053906660e-27;
        let d_mass = 2.0141 * 1.66053906660e-27;
        let molecular_mass = molecular_density() * (0.5 * 2.0 * h_mass + 0.5 * 2.0 * d_mass);
        let atomic_mass = atomic_density() * (0.5 * h_mass + 0.5 * d_mass);
        assert!((atomic_mass / molecular_mass - 1.0).abs() < 1e-15);
        assert!((atomic_density() * BOLTZMANN * INITIAL_K / (FILL_TORR * TORR_PA) - 2.0).abs() < 1e-15);
    }
    #[test]
    fn geometry_inventory_and_distinct_sampling_contracts() {
        // Full cylinder minus two flat cathodes, then divide by symmetry.
        let full = std::f64::consts::PI / 4.0 * (0.36_f64.powi(2) * 0.85
            - 2.0 * 0.055_f64.powi(2) * 0.15);
        assert!((2.0 * gas_volume_half() / full - 1.0).abs() < 1e-15);
        let atoms = gas_volume_half() * atomic_density();
        assert!((atoms * BOLTZMANN * INITIAL_K / (2.0 * FILL_TORR * TORR_PA * gas_volume_half()) - 1.0).abs() < 1e-15);
        assert_eq!(case_inputs_csv().lines().count(), 23);
        let sampling = sampling_csv();
        assert_eq!(sampling.lines().count(), 46);
        assert_eq!(sampling.lines().filter(|s| s.starts_with("experimental_nominal_sample,")).count(), 10);
        assert_eq!(sampling.lines().filter(|s| s.starts_with("simulated_Table3,")).count(), 25);
        assert!(sampling.contains("experimental_nominal_sample,760,0.08,0.425,0.0025,,"));
        assert!(sampling.contains("simulated_Table3,760,0.08,0.425,0.003,,"));
    }
    #[test]
    fn prescribed_waveform_peak_and_sampling() {
        for peak in CURRENTS {
            let peak = peak as f64;
            assert_eq!(candidate_current(peak, 0.0), 0.0);
            assert_eq!(candidate_current(peak, 0.003), peak);
            assert!(candidate_current(peak, 0.0025) < peak);
            assert!(candidate_current(peak, 0.0035) < peak);
            assert!((candidate_current(peak, 0.0025) / peak - 0.9844670107213715).abs() < 1e-14);
        }
        assert_eq!(waveform_csv().lines().count(), 46);
    }
    #[test]
    fn maxwell_energy_quadrature_converges_and_normalizes() {
        // Independent Gamma(3/2) reference values at E/kT=0.1 and 10.
        let reference = energy_probabilities(1.0, 16384);
        assert!((reference[0] - 0.0224107022383506).abs() < 1e-12);
        assert!((reference[2] - 0.000169742435552826).abs() < 1e-12);
        for kt in [300.0 * 8.617333262145e-5, 1.0, 1.4] {
            let coarse = energy_probabilities(kt, 16384);
            let fine = energy_probabilities(kt, 32768);
            for (a, b) in coarse.into_iter().zip(fine) {
                assert!(a >= 0.0 && a <= 1.0);
                assert!((a - b).abs() <= 1e-8 * b + 1e-180);
            }
            assert!((coarse.iter().sum::<f64>() - 1.0).abs() < 1e-15);
        }
    }
    #[test]
    fn hand_computed_gradient_lengths() {
        let samples = parse(CSV).unwrap();
        let s = samples.iter().find(|s| s.current == 960 && s.radius == 0.08).unwrap();
        let (ln, lx) = s.lengths();
        assert!((ln - 0.02696629213483146).abs() < 1e-14);
        assert!((lx - 0.05333333333333333).abs() < 1e-14);
        let outer = samples.iter().find(|s| s.current == 960 && s.radius == 0.17).unwrap();
        assert!(outer.bound);
        assert!((outer.lengths().1 - 0.35).abs() < 1e-14);
        assert!(render(&samples).contains("greater_than"));
    }
    #[test]
    fn strict_schema_and_complete_sampling() {
        for bad in [CSV.replacen(HEADER, "legacy_schema", 1),
            CSV.replacen(".003", ".0025", 1), CSV.replacen("0.01890", "NaN", 1),
            CSV.replacen("0.01890", "0", 1), CSV.replacen("upper_exclusive", "exact_rounded", 1),
            CSV.replacen("0.001,upper_exclusive", "0.002,upper_exclusive", 1),
            CSV.lines().take(25).collect::<Vec<_>>().join("\n"),
            format!("{CSV}{}\n", CSV.lines().nth(1).unwrap())] {
            assert!(parse(&bad).is_err(), "accepted malformed reference");
        }
        assert_eq!(parse(CSV).unwrap().len(), 25);
    }
}
