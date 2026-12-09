//! IAEA APID Vol. 8 neutral H/D source and continuous-energy transport audit.
//! Retains the original three-energy D-H check; no automatic solver admission.
use std::{f64::consts::{PI, TAU}, fs::{self, File, OpenOptions}, io::Write, path::Path};
mod scattering;
const AU_M2: f64 = 2.80028e-21;
#[derive(Clone, Copy)]
struct Fit { energy: f64, a: [f64; 6], b: [f64; 4], abc: [f64; 3], raw: [f64; 3] }
const FITS: [Fit; 3] = [
    Fit { energy: 0.1, a: [4.12182,-0.549701,-1.70561,-0.164459,0.673610,0.0694804], b: [0.00208148,-0.187847,-0.00544335,0.0692014], abc: [1.04643,0.136792,-0.271408], raw: [207.3942,88.59074,62.79030] },
    Fit { energy: 1.0, a: [3.47336,-1.00263,-0.806369,-0.0227783,0.123602,0.0102168], b: [-0.00890239,-0.103871,-0.00711459,0.00967352], abc: [1.03145,0.112944,-0.211981], raw: [181.2907,43.16967,33.68797] },
    Fit { energy: 10.0, a: [1.96915,-3.90098,0.321253,0.880980,0.231939,0.0125979], b: [-0.619193,-0.179283,0.0272299,0.0109339], abc: [0.969282,0.389679,-0.315187], raw: [132.2300,5.430030,7.529458] },
];
fn polynomial(c: &[f64], x: f64) -> f64 { c.iter().rev().fold(0.0, |p, &a| p*x+a) }
fn select(energy: f64) -> Result<Fit, &'static str> {
    FITS.iter().find(|f| f.energy == energy).copied().ok_or("only exact printed CM energies 0.1, 1, 10 eV are supported")
}
// The fitted quantity already includes 2*pi*sin(theta). Integrate it in dtheta.
fn weighted(f: Fit, theta: f64) -> Result<f64, &'static str> {
    if !theta.is_finite() || theta <= 0.0 || theta >= PI { return Err("angle must be finite and inside (0, pi)"); }
    let x=theta.ln();
    let denominator=1.0+x*polynomial(&f.b,x);
    if !denominator.is_finite() || denominator <= 0.0 { return Err("nonpositive fit denominator; rejected without fallback"); }
    let [a,b,c]=f.abc;
    let value=(a+b*2.0*(theta/2.0).sin().powi(2)+c*theta.sin().powi(2))*(polynomial(&f.a,x)/denominator).exp();
    if !value.is_finite() || value <= 0.0 { return Err("nonpositive or nonfinite differential fit"); }
    Ok(value)
}
// Midpoint quadrature in log(theta); dtheta = theta*dlog(theta).
fn moments(f: Fit, cutoff: f64, n: usize) -> Result<[f64;3], &'static str> {
    if !cutoff.is_finite() || cutoff <= 0.0 || cutoff >= PI || n == 0 { return Err("invalid quadrature domain"); }
    let lo=cutoff.ln(); let step=(PI.ln()-lo)/n as f64;
    let mut out=[0.0;3];
    for i in 0..n {
        let theta=(lo+(i as f64+0.5)*step).exp();
        let area=weighted(f,theta)?*theta*step;
        let weights=[1.0,2.0*(theta/2.0).sin().powi(2),theta.sin().powi(2)];
        for k in 0..3 { out[k]+=area*weights[k]; }
    }
    Ok(out)
}
fn new_file(dir: &Path, name: &str) -> std::io::Result<File> { OpenOptions::new().write(true).create_new(true).open(dir.join(name)) }
fn output_path(target: &Path) -> Result<std::path::PathBuf,Box<dyn std::error::Error>> {
    let root=Path::new(env!("CARGO_MANIFEST_DIR")).join("../..").canonicalize()?;
    let runs=root.join("runs"); fs::create_dir_all(&runs)?;
    let dir=if target.is_absolute() {target.to_path_buf()} else {root.join(target)};
    if dir.parent().ok_or("missing parent")?.canonicalize()? != runs.canonicalize()? {
        return Err("output must be a fresh direct child of ignored runs/".into());
    }
    Ok(dir)
}
fn audit(dir: &Path) -> Result<(),Box<dyn std::error::Error>> {
    let mut source=new_file(dir,"SOURCE.md")?;
    writeln!(source,"# Neutral D+H fixed-energy source audit\n\nIAEA Atomic and Plasma-Material Interaction Data for Fusion, Vol. 8 (1998).\nhttps://www-pub.iaea.org/MTCD/Publications/PDF/Pub23vol8_web.pdf\nPrinted pp. 450, 452-454 (PDF pages 462, 464-466); fitting discussion section 1.8.\nCoefficients transcribed from visually checked primary pages; OCR signs can be wrong.\nEnergies are CM eV; angles radians; cross sections a0^2 = {AU_M2:e} m^2.\nFit: 2pi sin(theta) dsigma/dOmega = [A+B(1-cos(theta))+C sin^2(theta)] exp(P(ln(theta))/Q(ln(theta))).\nTransport weights: total 1, momentum transfer 1-cos(theta), viscosity sin^2(theta), without 3/2 normalization.\nSection 1.8 describes smoothing angular oscillations and potentially >20% integral discrepancies away from selected energies.\nThis compares the printed smoothed fits against raw integral tables, without rescaling.\nOnly exact 0.1, 1, 10 eV D+H fits are audited; no interpolation, extrapolation, H-H isotope scaling, thermal law, or solver admission.\nCutoff and resolution sweeps establish numerical convergence only, not experimental validation.")?;
    new_file(dir,"hd_scattering.rs")?.write_all(include_bytes!("hd_scattering.rs"))?;
    let mut report=new_file(dir,"report.csv")?;
    writeln!(report,"energy_ev,theta_min_rad,intervals,moment,fit_au,raw_au,relative_error,fit_m2")?;
    let mut angular=new_file(dir,"angular.csv")?;
    writeln!(angular,"energy_ev,theta_rad,weighted_fit_au,differential_au_per_sr")?;
    for energy in [0.1,1.0,10.0] {
        let f=select(energy)?;
        for cutoff in [1e-4,1e-6,1e-8,1e-10,1e-12] { for n in [16384,32768] {
            let values=moments(f,cutoff,n)?;
            for (k,name) in ["total","momentum_transfer","viscosity"].iter().enumerate() {
                writeln!(report,"{energy},{cutoff:e},{n},{name},{:.12e},{:.12e},{:.12e},{:.12e}",values[k],f.raw[k],values[k]/f.raw[k]-1.0,values[k]*AU_M2)?;
            }
        }}
        for i in 0..256 {
            let theta=(1e-12_f64.ln()+(PI.ln()-1e-12_f64.ln())*(i as f64+0.5)/256.0).exp();
            let value=weighted(f,theta)?;
            writeln!(angular,"{energy},{theta:.12e},{value:.12e},{:.12e}",value/(TAU*theta.sin()))?;
        }
    }
    Ok(())
}
fn main() -> Result<(),Box<dyn std::error::Error>> {
    let args:Vec<_>=std::env::args().skip(1).collect();
    if args.len()!=1 {return Err("usage: hd_scattering runs/NEW_DIRECTORY".into());}
    let dir=output_path(Path::new(&args[0]))?;
    fs::create_dir(&dir)?; // Refuse to overwrite any previous evidence.
    fs::write(dir.join("status.txt"),"incomplete\n")?;
    audit(&dir)?;
    scattering::audit(&dir)?;
    fs::write(dir.join("status.txt"),"complete\n")?;
    println!("Wrote neutral H/D scattering and transport audit to {}",dir.display());
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn output_stays_under_ignored_runs() {
        assert!(output_path(Path::new("scientific/untracked-evidence")).is_err());
        assert!(output_path(Path::new("runs/source-audit")).unwrap().ends_with("runs/source-audit"));
    }
    #[test]
    fn transcription_and_domain() {
        assert_eq!(select(0.1).unwrap().a[1],-0.549701);
        assert_eq!(select(1.0).unwrap().a[1],-1.00263);
        assert_eq!(select(10.0).unwrap().a[1],-3.90098);
        for e in [f64::NAN,0.0,0.2,2.0] { assert!(select(e).is_err()); }
        for t in [0.0,PI,-1.0,f64::NAN] { assert!(weighted(FITS[0],t).is_err()); }
        let mut pole=FITS[0]; pole.b=[-2.0,0.0,0.0,0.0];
        assert!(weighted(pole,2.0).is_err());
    }
    #[test]
    fn jacobian_moments_and_forward_convergence() {
        for f in FITS {
            let fine=moments(f,1e-12,65536).unwrap();
            let coarse=moments(f,1e-10,32768).unwrap();
            for k in 0..3 {
                assert!((fine[k]/coarse[k]-1.0).abs()<1e-5);
                assert!((fine[k]/f.raw[k]-1.0).abs()<0.2,"E={} moment={} fit={} raw={}",f.energy,k,fine[k],f.raw[k]);
            }
        }
    }
}
