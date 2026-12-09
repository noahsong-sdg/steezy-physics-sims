//! Bounded source interpolation: mix angular measures, never rational coefficients.
use std::{error::Error, f64::consts::PI, fs, path::Path};
mod tails;
mod cold;

const COEFFICIENTS: &str = include_str!("../../data/neutral-differential.csv");
const INTEGRALS: &str = include_str!("../../data/neutral-scattering.csv");
const PAIRS: [&str; 3] = ["H-H", "D-D", "D-H"];
const ENERGY_GRID: [f64;31] = [0.1,0.1259,0.1585,0.1995,0.2512,0.3162,0.3981,0.5012,0.631,0.7943,
    1.0,1.259,1.585,1.995,2.512,3.162,3.981,5.012,6.31,7.943,10.0,12.59,15.85,19.95,
    25.12,31.62,39.81,50.12,63.1,79.43,100.0];

#[derive(Clone, Debug)]
struct Node { pair: String, energy: f64, a: Vec<f64>, b: Vec<f64>, abc: [f64; 3] }
fn polynomial(c: &[f64], x: f64) -> f64 { c.iter().rev().fold(0.0, |v, a| v*x+a) }
fn number(s: &str) -> Result<f64, Box<dyn Error>> {
    let v: f64 = s.parse()?;
    if !v.is_finite() { return Err("nonfinite source value".into()); }
    Ok(v)
}
fn nodes() -> Result<Vec<Node>, Box<dyn Error>> { parse_nodes(COEFFICIENTS) }
fn parse_nodes(csv: &str) -> Result<Vec<Node>, Box<dyn Error>> {
    let mut out = Vec::new();
    if csv.lines().next() != Some("pair,energy_ev,a0,a1,a2,a3,a4,a5,a6,b1,b2,b3,b4,b5,b6,A,B,C,source_page") { return Err("unexpected differential schema".into()); }
    for line in csv.lines().skip(1) {
        let f: Vec<_> = line.split(',').collect();
        if f.len() != 19 { return Err("unexpected differential schema".into()); }
        let values: Vec<_> = f[1..18].iter().map(|s| number(s)).collect::<Result<_,_>>()?;
        out.push(Node { pair: f[0].into(), energy: values[0], a: values[1..8].to_vec(),
            b: values[8..14].to_vec(), abc: [values[14],values[15],values[16]] });
    }
    for pair in PAIRS {
        let energies: Vec<_> = out.iter().filter(|n| n.pair == pair).map(|n| n.energy).collect();
        if energies != ENERGY_GRID { return Err("expected complete ordered 31-node source for each pair".into()); }
    }
    if out.len() != 93 { return Err("unexpected differential pair".into()); }
    Ok(out)
}
#[derive(Clone, Debug)]
struct Integral { pair: String, energy: f64, moments: [f64;3] }
fn integrals(csv: &str) -> Result<Vec<Integral>,Box<dyn Error>> {
    let mut lines = csv.lines();
    if lines.next() != Some("pair,energy_ev,total_au,momentum_transfer_au,viscosity_au,source_page") { return Err("unexpected integral schema".into()); }
    let mut out = Vec::new();
    for line in lines {
        let f: Vec<_> = line.split(',').collect();
        if f.len() != 6 || !PAIRS.contains(&f[0]) { return Err("invalid integral row".into()); }
        let energy = number(f[1])?;
        let moments = [number(f[2])?,number(f[3])?,number(f[4])?];
        let [total,mt,visc] = moments;
        if total <= 0.0 || mt <= 0.0 || visc <= 0.0 || mt > 2.0*total || visc > total || visc > 2.0*mt
            || (f[0] != "D-H" && mt != total) { return Err("nonphysical source moments".into()); }
        out.push(Integral { pair: f[0].into(),energy,moments });
    }
    for pair in PAIRS {
        let energies: Vec<_> = out.iter().filter(|r| r.pair == pair).map(|r| r.energy).collect();
        if energies != [0.1,0.1995,0.5012,1.0,1.995,5.012,10.0,19.95,50.12,100.0] { return Err("incomplete or unordered source grid".into()); }
    }
    Ok(out)
}
fn interpolate(rows: &[Integral], pair: &str, energy: f64) -> Result<[f64;3],Box<dyn Error>> {
    if !energy.is_finite() || !(0.1..=100.0).contains(&energy) { return Err("CM energy outside integral support [0.1,100] eV".into()); }
    let p: Vec<_> = rows.iter().filter(|r| r.pair == pair).collect();
    if let Some(r) = p.iter().find(|r| r.energy == energy) { return Ok(r.moments); }
    let bracket = p.windows(2).find(|r| r[0].energy < energy && energy < r[1].energy).ok_or("missing energy bracket")?;
    let w = (energy/bracket[0].energy).ln()/(bracket[1].energy/bracket[0].energy).ln();
    Ok(std::array::from_fn(|k| (1.0-w)*bracket[0].moments[k]+w*bracket[1].moments[k]))
}
// Supported-window <sigma*g>, not a complete thermal collision rate. The same
// Maxwell weighting is applied to each energy-resolved angular moment.
fn partial_rates(rows: &[Integral], pair: &str, kt_ev: f64, panels: usize) -> Result<[f64;3],Box<dyn Error>> {
    let (mh,md) = (1.6735575e-27,3.3444947e-27);
    let mu = match pair { "H-H" => mh/2.0, "D-D" => md/2.0, "D-H" => mh*md/(mh+md), _ => return Err("unknown pair".into()) };
    if !kt_ev.is_finite() || kt_ev <= 0.0 || panels == 0 { return Err("invalid thermal quadrature".into()); }
    let p: Vec<_> = rows.iter().filter(|r| r.pair == pair).collect();
    let mut integral = [0.0;3];
    for segment in p.windows(2) {
        let lo = segment[0].energy.ln();
        let step = (segment[1].energy.ln()-lo)/panels as f64;
        for i in 0..panels {
            let e = (lo+(i as f64+0.5)*step).exp();
            let m = interpolate(rows,pair,e)?;
            for k in 0..3 { integral[k] += m[k]*e*e*(-e/kt_ev).exp()*step; }
        }
    }
    let factor = (8.0*1.602176634e-19/(PI*mu)).sqrt()/kt_ev.powf(1.5)*2.80028e-21;
    Ok(integral.map(|v| v*factor))
}
// Chapman–Enskog reduced moments, comparing the source and the frozen-T VSS
// surrogate on exactly the same energy interval. Identical-species Q11 retains
// the source convention and cannot be scored as classical tagged drag.
fn partial_transport(rows: &[Integral], pair: &str, kt_ev: f64, panels: usize) -> Result<[f64;4],Box<dyn Error>> {
    let law = plasma_kinetic::hydrogen::Maxwell::new(kt_ev/8.617333262145e-5,[1.6735575e-27,3.3444947e-27])?;
    if panels == 0 { return Err("empty thermal grid".into()); }
    let p: Vec<_> = rows.iter().filter(|r| r.pair == pair).collect();
    if p.len() < 2 { return Err("unknown neutral pair".into()); }
    let gamma = 3.0*PI.sqrt()/4.0;
    let mut out = [0.0;4];
    for segment in p.windows(2) {
        let lo = segment[0].energy.ln();
        let step = (segment[1].energy.ln()-lo)/panels as f64;
        for i in 0..panels {
            let e = (lo+(i as f64+0.5)*step).exp();
            let x = e/kt_ev;
            let m = interpolate(rows,pair,e)?;
            let vss_mt = 2.0*law.transport.q11/(gamma*x.sqrt());
            let vss_vis = 4.0*law.alpha()/(law.alpha()+2.0)*law.transport.q11/(gamma*x.sqrt());
            out[0] += 0.5*x.powi(3)*(-x).exp()*m[1]*2.80028e-21*step;
            out[1] += 0.25*x.powi(4)*(-x).exp()*m[2]*2.80028e-21*step;
            out[2] += 0.5*x.powi(3)*(-x).exp()*vss_mt*step;
            out[3] += 0.25*x.powi(4)*(-x).exp()*vss_vis*step;
        }
    }
    Ok(out)
}
impl Node {
    fn weighted(&self, theta: f64) -> Result<f64, Box<dyn Error>> {
        let x = theta.ln();
        let denominator = 1.0+x*polynomial(&self.b,x);
        let [a,b,c] = self.abc;
        let factor = a+b*2.0*(theta/2.0).sin().powi(2)+c*theta.sin().powi(2);
        let value = factor*(polynomial(&self.a,x)/denominator).exp();
        if denominator <= 0.0 || !value.is_finite() || value < 0.0 {
            return Err(format!("invalid {} fit at {} eV, theta={theta}",self.pair,self.energy).into());
        }
        Ok(value)
    }
}
fn bracket<'a>(nodes: &'a [Node], pair: &str, energy: f64) -> Result<(&'a Node,&'a Node,f64),Box<dyn Error>> {
    if !energy.is_finite() { return Err("nonfinite CM energy".into()); }
    let p: Vec<_> = nodes.iter().filter(|n| n.pair == pair).collect();
    if p.len() < 2 { return Err("unknown neutral pair".into()); }
    if energy < p[0].energy || energy > p[p.len()-1].energy { return Err("CM energy outside differential support".into()); }
    if let Some(&node) = p.iter().find(|n| n.energy == energy) { return Ok((node,node,0.0)); }
    let adjacent = p.windows(2).find(|n| n[0].energy < energy && energy < n[1].energy).ok_or("missing angular energy bracket")?;
    let (lo,hi) = (adjacent[0],adjacent[1]);
    let w = (energy/lo.energy).ln()/(hi.energy/lo.energy).ln();
    Ok((lo,hi,w))
}

// Log-tan quadrature resolves both forward and backward peaks. For identical
// nuclei, symmetrization preserves total/viscosity and removes artificial labels.
fn distribution(nodes: &[Node], pair: &str, energy: f64, cutoff: f64, n: usize) -> Result<Distribution,Box<dyn Error>> {
    if n == 0 || !cutoff.is_finite() || !(0.0..PI/2.0).contains(&cutoff) || cutoff == 0.0 { return Err("invalid angular grid".into()); }
    let (lo,hi,w) = bracket(nodes,pair,energy)?;
    let lower = (cutoff/2.0).tan().ln();
    let step = -2.0*lower/n as f64;
    let mut angles = Vec::with_capacity(n);
    let mut cumulative = Vec::with_capacity(n);
    let mut moments = [0.0;3];
    for i in 0..n {
        let theta = 2.0*(lower+(i as f64+0.5)*step).exp().atan();
        let measure = |t| -> Result<f64,Box<dyn Error>> {
            if w == 0.0 { return lo.weighted(t); }
            if w == 1.0 { return hi.weighted(t); }
            Ok((1.0-w)*lo.weighted(t)?+w*hi.weighted(t)?)
        };
        let value = if pair == "D-H" { measure(theta)? } else { (measure(theta)?+measure(PI-theta)?)/2.0 };
        let area = value*theta.sin()*step;
        let weights = [1.0,2.0*(theta/2.0).sin().powi(2),theta.sin().powi(2)];
        for k in 0..3 { moments[k] += area*weights[k]; }
        angles.push(theta);
        cumulative.push(moments[0]);
    }
    if moments[0] <= 0.0 { return Err("empty angular distribution".into()); }
    Ok(Distribution { angles, cumulative, moments })
}
struct Distribution { angles: Vec<f64>, cumulative: Vec<f64>, moments: [f64;3] }
impl Distribution {
    fn sample(&self, u: f64) -> Result<f64, &'static str> {
        if !u.is_finite() || !(0.0..1.0).contains(&u) { return Err("quantile requires 0 <= u < 1"); }
        let i = self.cumulative.partition_point(|&v| v <= u*self.moments[0]);
        Ok(self.angles[i])
    }
}

pub fn audit(dir: &Path) -> Result<(),Box<dyn Error>> {
    let nodes = nodes()?;
    let rows = integrals(INTEGRALS)?;
    tails::audit(dir,&nodes,&rows)?;
    cold::audit(dir,&rows)?;
    let mut transport = String::from("pair,energy_ev,total_m2,momentum_transfer_m2,viscosity_m2\n");
    let mut sensitivity = String::from("pair,energy_ev,moment,leave_one_out_relative_error\n");
    let mut thermal_sensitivity = String::from("pair,removed_energy_ev,kT_eV,Q11_relative_change,Q22_relative_change,Q11_comparison\n");
    let mut thermal = String::from("pair,kT_eV,panels_per_source_interval,total_partial_rate_m3_s,momentum_partial_rate_m3_s,viscosity_partial_rate_m3_s\n");
    let mut closure = String::from("pair,kT_eV,panels_per_source_interval,source_partial_Q11_m2,source_partial_Q22_m2,surrogate_partial_Q11_m2,surrogate_partial_Q22_m2,Q11_comparison\n");
    for pair in PAIRS {
        for kt in [300.0*8.617333262145e-5,1.0,1.4] { for panels in [64,256,1024] {
            let m = partial_rates(&rows,pair,kt,panels)?;
            thermal.push_str(&format!("{pair},{kt},{panels},{:.12e},{:.12e},{:.12e}\n",m[0],m[1],m[2]));
            let q = partial_transport(&rows,pair,kt,panels)?;
            closure.push_str(&format!("{pair},{kt},{panels},{:.12e},{:.12e},{:.12e},{:.12e},{}\n",q[0],q[1],q[2],q[3],if pair=="D-H" {"unlike_species"} else {"different_conventions"}));
        }}
        for i in 0..=96 {
            let e = if i == 0 {0.1} else if i == 96 {100.0} else {10_f64.powf(-1.0+i as f64/32.0)};
            let m = interpolate(&rows,pair,e)?;
            transport.push_str(&format!("{pair},{e:.12e},{:.12e},{:.12e},{:.12e}\n",m[0]*2.80028e-21,m[1]*2.80028e-21,m[2]*2.80028e-21));
        }
        for r in rows.iter().filter(|r| r.pair == pair && r.energy > 0.1 && r.energy < 100.0) {
            let reduced: Vec<_> = rows.iter().filter(|s| !(s.pair == pair && s.energy == r.energy)).cloned().collect();
            let m = interpolate(&reduced,pair,r.energy)?;
            for k in 0..3 { sensitivity.push_str(&format!("{pair},{},{k},{:.12e}\n",r.energy,m[k]/r.moments[k]-1.0)); }
            for kt in [300.0*8.617333262145e-5,1.0,1.4] {
                let full = partial_transport(&rows,pair,kt,256)?;
                let omitted = partial_transport(&reduced,pair,kt,256)?;
                thermal_sensitivity.push_str(&format!("{pair},{},{kt},{:.12e},{:.12e},{}\n",r.energy,
                    omitted[0]/full[0]-1.0,omitted[1]/full[1]-1.0,if pair=="D-H" {"unlike_species"} else {"different_conventions"}));
            }
        }
    }
    let mut report = String::from("pair,energy_ev,cutoff_rad,intervals,total_au,momentum_transfer_au,viscosity_au\n");
    let mut failures = String::from("pair,energy_ev,cutoff_rad,intervals,error\n");
    let mut quantiles = String::from("pair,energy_ev,cutoff_rad,probability,theta_rad\n");
    let mut energies = ENERGY_GRID.to_vec();
    energies.extend(ENERGY_GRID.windows(2).map(|p| (p[0]*p[1]).sqrt()));
    energies.sort_by(f64::total_cmp);
    for pair in PAIRS { for &energy in &energies {
        for cutoff in [1e-4,1e-6,1e-8,1e-10,1e-12] { for n in [4096,16384] {
            let d = match distribution(&nodes,pair,energy,cutoff,n) {
                Ok(d) => d,
                Err(e) => { failures.push_str(&format!("{pair},{energy},{cutoff},{n},\"{e}\"\n")); continue; }
            };
            report.push_str(&format!("{pair},{energy:.12e},{cutoff},{n},{:.12e},{:.12e},{:.12e}\n",d.moments[0],d.moments[1],d.moments[2]));
            if cutoff == 1e-12 && n == 16384 { for u in [0.001,0.01,0.1,0.5,0.9,0.99,0.999] {
                quantiles.push_str(&format!("{pair},{energy:.12e},{cutoff},{u},{:.12e}\n",d.sample(u)?));
            }}
        }}
    }}
    let mut comparisons = String::from("pair,energy_ev,moment,interpolated_au,raw_au,relative_error\n");
    let coarse_nodes: Vec<_> = nodes.iter().filter(|n| [0.1,1.0,10.0].contains(&n.energy)).cloned().collect();
    let mut refinement = String::from("pair,energy_ev,moment,coarse_relative_error,dense_relative_error,coarse_status,dense_status\n");
    for line in INTEGRALS.lines().skip(1) {
        let f: Vec<_> = line.split(',').collect();
        let energy = number(f[1])?;
        
        let dense = distribution(&nodes,f[0],energy,1e-12,16384);
        let coarse = distribution(&coarse_nodes,f[0],energy,1e-12,16384);
        for (k,name) in ["total","momentum_transfer","viscosity"].iter().enumerate() {
            let raw = number(f[k+2])?;
            let error = |d: &Result<Distribution,Box<dyn Error>>| match d {
                Ok(d) => format!("{:.12e}",d.moments[k]/raw-1.0), Err(_) => String::new()
            };
            let status = |d: &Result<Distribution,Box<dyn Error>>| if d.is_ok() {"evaluated"} else {"rejected"};
            refinement.push_str(&format!("{},{energy},{name},{},{},{},{}\n",f[0],error(&coarse),error(&dense),status(&coarse),status(&dense)));
            if let Ok(d) = &dense {
                comparisons.push_str(&format!("{},{energy},{name},{:.12e},{raw:.12e},{:.12e}\n",f[0],d.moments[k],d.moments[k]/raw-1.0));
            }
        }
    }
    fs::write(dir.join("continuous.csv"),report)?;
    fs::write(dir.join("angular-failures.csv"),failures)?;
    fs::write(dir.join("transport.csv"),transport)?;
    fs::write(dir.join("energy-grid-sensitivity.csv"),sensitivity)?;
    fs::write(dir.join("thermal-energy-grid-sensitivity.csv"),thermal_sensitivity)?;
    fs::write(dir.join("partial-thermal-rates.csv"),thermal)?;
    fs::write(dir.join("transport-closure-comparison.csv"),closure)?;
    fs::write(dir.join("quantiles.csv"),quantiles)?;
    fs::write(dir.join("interpolation-errors.csv"),comparisons)?;
    fs::write(dir.join("angular-energy-refinement.csv"),refinement)?;
    fs::write(dir.join("neutral-differential.csv"),COEFFICIENTS)?;
    fs::write(dir.join("neutral-scattering.csv"),INTEGRALS)?;
    fs::write(dir.join("continuous.rs"),include_bytes!("mod.rs"))?;
    fs::write(dir.join("CONTINUOUS-SCOPE.md"),"# Continuous-energy source audit\n\nIAEA APID Vol8 (1998), sections4.1,4.2,4.4. Integral tables printed414,426,450; differential fits416–419,428–431,452–455.\nRaw integral vectors use a common convex interpolation weight in log CM energy, within0.1–100eV only. No extrapolation.\nAngular audit mixes positive node measures in log energy within0.1–100eV; it does not interpolate rational coefficients.\nIdentical-isotope angular measures are symmetrized; total and viscosity are preserved over the symmetric truncated domain. The source already includes the factor-two correction. Its identical-particle momentum-transfer convention is not classical tagged-particle drag.\nAngular failures are exported explicitly, with no clipping, fallback or solver admission. Successful finite-grid evaluations do not prove absence of every rational pole.\nQuantiles are quadrature-discrete audit samples, not an admitted DSMC collision operator.\nRaw-table comparisons include sparse angular interpolation error; leave-one-out integral errors measure source-grid sensitivity, not statistical uncertainty or an error bound.\nPartial thermal rates integrate only0.1–100eV for equal-temperature drift-free Maxwellians. Unmodeled tails prevent complete collision rates; the momentum column for identical species must not be interpreted as tagged drag.\nThermal transport comparison uses Q11=1/2 integral x^2 exp(-x) sigma_mt dx and Q22=1/4 integral x^3 exp(-x) sigma_vis dx, x=E/kT. Both raw source and the frozen-temperature Maxwell/VSS surrogate are integrated over the same0.1–100eV window. Identical-species Q11 columns have different conventions and are not a scored error. These remain partial moments; no missing-tail bounds are inferred.\nNo discharge profiles, charge exchange or molecular channels are supplied. Completion means audit execution, not physical validation.\n")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounded_positive_measure_and_exchange_symmetry() {
        let nodes = nodes().unwrap();
        for e in [f64::NAN,0.0,0.099,100.01] { assert!(bracket(&nodes,"D-H",e).is_err()); }
        assert!(bracket(&nodes,"H+H",1.0).is_err());
        for pair in PAIRS { for energy in [0.1,1.0,10.0] {
            let d = distribution(&nodes,pair,energy,1e-4,4096).unwrap();
            assert!(d.moments.iter().all(|v| v.is_finite() && *v > 0.0));
            assert!(d.moments[2] <= d.moments[0]);
            if pair != "D-H" { assert!((d.moments[1]/d.moments[0]-1.0).abs()<1e-10); }
        }}
    }
    #[test]
    fn sampler_moments_and_angular_convergence() {
        let nodes = nodes().unwrap();
        for pair in ["D-H","D-D"] { for energy in [0.1,1.0,10.0] {
            let coarse = distribution(&nodes,pair,energy,1e-10,4096).unwrap();
            let fine = distribution(&nodes,pair,energy,1e-12,16384).unwrap();
            for k in 0..3 { assert!((coarse.moments[k]/fine.moments[k]-1.0).abs()<1e-4,"{pair} {energy} {k}"); }
            let mut q = [0.0;2];
            for i in 0..65536 {
                let t = fine.sample((i as f64+0.5)/65536.0).unwrap();
                q[0] += 2.0*(t/2.0).sin().powi(2)/65536.0;
                q[1] += t.sin().powi(2)/65536.0;
            }
            for k in 0..2 { assert!((q[k]-fine.moments[k+1]/fine.moments[0]).abs()<2e-4); }
            for u in [-0.1,1.0,f64::NAN] { assert!(fine.sample(u).is_err()); }
        }}
    }
    #[test]
    fn convex_energy_interpolation_preserves_moments() {
        let nodes: Vec<_> = nodes().unwrap().into_iter().filter(|n| [0.1,1.0,10.0].contains(&n.energy)).collect();
        for pair in ["D-H","D-D"] {
            let lo = distribution(&nodes,pair,0.1,1e-10,4096).unwrap();
            let hi = distribution(&nodes,pair,1.0,1e-10,4096).unwrap();
            let mid = distribution(&nodes,pair,0.1_f64.sqrt(),1e-10,4096).unwrap();
            for k in 0..3 { assert!((mid.moments[k]/((lo.moments[k]+hi.moments[k])/2.0)-1.0).abs()<1e-12); }
        }
    }
    #[test]
    fn reject_identical_fit_tail_instead_of_clipping() {
        let nodes = nodes().unwrap();
        assert!(distribution(&nodes,"H-H",0.1,1e-10,4096).is_err());
    }
    #[test]
    fn complete_source_grid_and_sixth_order_terms_are_preserved() {
        let nodes = nodes().unwrap();
        assert_eq!(nodes.len(),93);
        assert_eq!(nodes.iter().find(|n| n.pair=="D-D" && n.energy==79.43).unwrap().b[5],-0.000068863);
        assert_eq!(nodes.iter().find(|n| n.pair=="D-D" && n.energy==100.0).unwrap().b[5],-0.0000271503);
        for bad in [COEFFICIENTS.replacen(",b6,",",legacy,",1),
            COEFFICIENTS.lines().take(93).collect::<Vec<_>>().join("\n"),
            format!("{COEFFICIENTS}{}\n",COEFFICIENTS.lines().nth(1).unwrap())] {
            assert!(parse_nodes(&bad).is_err());
        }
        let old_schema = COEFFICIENTS.lines().map(|line| {
            let mut fields: Vec<_> = line.split(',').collect();
            fields.remove(14); // Previous persisted schema omitted b6.
            fields.join(",")
        }).collect::<Vec<_>>().join("\n");
        assert!(parse_nodes(&old_schema).is_err());
        for pair in PAIRS { for &energy in &ENERGY_GRID {
            let (lo,hi,w) = bracket(&nodes,pair,energy).unwrap();
            assert_eq!(lo.energy,energy); assert_eq!(hi.energy,energy); assert_eq!(w,0.0);
        }}
    }
    #[test]
    fn exact_energy_does_not_evaluate_zero_weight_neighbor() {
        let mut nodes = nodes().unwrap();
        let expected = distribution(&nodes,"D-H",1.0,1e-10,4096).unwrap().moments;
        for n in nodes.iter_mut().filter(|n| n.pair == "D-H" && [0.7943,1.259].contains(&n.energy)) { n.a[0] = f64::NAN; }
        assert_eq!(distribution(&nodes,"D-H",1.0,1e-10,4096).unwrap().moments,expected);
        for e in [0.9,1.1] { assert!(distribution(&nodes,"D-H",e,1e-10,4096).is_err()); }
    }
    #[test]
    fn integral_node_recovery_domain_and_stale_schema() {
        let rows = integrals(INTEGRALS).unwrap();
        for r in &rows { assert_eq!(interpolate(&rows,&r.pair,r.energy).unwrap(),r.moments); }
        for e in [f64::NAN,0.099,100.1] { assert!(interpolate(&rows,"D-H",e).is_err()); }
        assert!(interpolate(&rows,"proton-H",1.0).is_err());
        for bad in [INTEGRALS.replacen("total_au","total_m2",1),INTEGRALS.replacen("1.941380E+02","NaN",1),
            INTEGRALS.lines().take(30).collect::<Vec<_>>().join("\n"),format!("{INTEGRALS}{}\n",INTEGRALS.lines().nth(1).unwrap())] {
            assert!(integrals(&bad).is_err());
        }
        for pair in PAIRS { for i in 0..=96 {
            let e = 0.1*(1000_f64).powf(i as f64/96.0);
            let [total,mt,visc] = interpolate(&rows,pair,e.min(100.0)).unwrap();
            assert!(total>0.0 && mt>0.0 && visc>0.0 && visc<=total && mt<=2.0*total && visc<=2.0*mt);
            if pair != "D-H" { assert_eq!(total,mt); }
        }}
    }
    #[test]
    fn thermal_rate_quadrature_converges_without_extrapolation() {
        let rows = integrals(INTEGRALS).unwrap();
        for pair in PAIRS { for kt in [300.0*8.617333262145e-5,1.0,1.4] {
            let coarse = partial_rates(&rows,pair,kt,256).unwrap();
            let fine = partial_rates(&rows,pair,kt,1024).unwrap();
            for k in 0..3 { assert!((coarse[k]/fine[k]-1.0).abs()<1e-5); }
        }}
    }
    #[test]
    fn supported_constant_cross_section_has_analytic_rate() {
        let mut rows = integrals(INTEGRALS).unwrap();
        for r in &mut rows { r.moments = [2.0,2.0,1.0]; }
        let (mh,md) = (1.6735575e-27,3.3444947e-27);
        for (pair,mu) in [("H-H",mh/2.0),("D-D",md/2.0),("D-H",mh*md/(mh+md))] {
            let kt = 1.0;
            let window = (1.0+0.1/kt)*(-0.1_f64/kt).exp()-(1.0+100.0/kt)*(-100.0_f64/kt).exp();
            let speed = (8.0*1.602176634e-19*kt/(PI*mu)).sqrt();
            let actual = partial_rates(&rows,pair,kt,1024).unwrap();
            for k in 0..3 {
                let expected = [2.0,2.0,1.0][k]*2.80028e-21*speed*window;
                assert!((actual[k]/expected-1.0).abs()<1e-7);
            }
        }
    }
    #[test]
    fn thermal_transport_normalization_and_refinement() {
        let rows = integrals(INTEGRALS).unwrap();
        for pair in PAIRS { for kt in [300.0*8.617333262145e-5,1.0,1.4] {
            let coarse = partial_transport(&rows,pair,kt,256).unwrap();
            let fine = partial_transport(&rows,pair,kt,1024).unwrap();
            for k in 0..4 { assert!((coarse[k]/fine[k]-1.0).abs()<1e-5); }
        }}
        let mut constant = rows;
        for r in &mut constant { r.moments = [1.0,1.0,2.0/3.0]; }
        let q = partial_transport(&constant,"D-H",1.0,1024).unwrap();
        let survival = |x: f64, order: usize| {
            let (mut sum,mut term) = (1.0,1.0);
            for n in 1..order { term *= x/n as f64; sum += term; }
            (-x).exp()*sum
        };
        assert!((q[0]/(2.80028e-21*(survival(0.1,3)-survival(100.0,3)))-1.0).abs()<1e-7);
        assert!((q[1]/(2.80028e-21*(survival(0.1,4)-survival(100.0,4)))-1.0).abs()<1e-7);
        // Independent lower-incomplete-gamma power series at the lower bound.
        // The upper E/kT=100 remainder is negligible at this tolerance.
        let lower_gamma = |s: f64| {
            let (mut sum,mut coefficient) = (0.0,1.0);
            for n in 0..32 { sum += coefficient*0.1_f64.powf(s+n as f64)/(s+n as f64); coefficient *= -1.0/(n+1) as f64; }
            sum
        };
        let t = plasma_kinetic::hydrogen::Transport::at_temperature(1.0/8.617333262145e-5).unwrap();
        let gamma = 3.0*PI.sqrt()/4.0;
        assert!((q[2]/(t.q11*(1.0-lower_gamma(2.5)/gamma))-1.0).abs()<1e-7);
        assert!((q[3]/(t.q22*(1.0-lower_gamma(3.5)/(2.5*gamma)))-1.0).abs()<1e-7);
    }
}
