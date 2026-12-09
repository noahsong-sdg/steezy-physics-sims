//! Bounded neutral H-H KN1D moment audit; no isotope transfer or stitching.
use super::{Integral, polynomial};
use std::{error::Error, f64::consts::PI, fs, path::Path};

const SOURCE: &str = "https://github.com/fsciortino/kn1d/blob/4e1117e33ce75d86c63ab9ba726dd3c0b55c19eb/sigma_el_h_h.pro";
const MT: [f64;5] = [-33.30843,-0.5738374,-0.1028610,-0.003920980,0.0005964135];
const VIS: [f64;5] = [-33.44860,-0.4238982,-0.07477873,-0.007915053,-0.0002686129];

// Source energy is projectile LAB eV with equal-mass H target at rest:
// E_lab=2*E_CM. Polynomial areas are cm²; source's m^-2 comment is a typo.
fn moments(cm_ev: f64) -> Result<[f64;2], &'static str> {
    if !cm_ev.is_finite() || !(0.015..=5000.0).contains(&cm_ev) { return Err("H-H CM energy outside KN1D stated range; no clamping"); }
    let x = (2.0*cm_ev).ln();
    Ok([polynomial(&MT,x).exp()*1e-4,polynomial(&VIS,x).exp()*1e-4])
}
fn below(cm_ev: f64, kt_ev: f64, panels: usize) -> f64 {
    assert!(panels>0 && panels%2==0);
    let step = (cm_ev/kt_ev).sqrt()/panels as f64;
    let f = |y: f64| 4.0/PI.sqrt()*y*y*(-y*y).exp();
    let mut sum = f(0.0)+f(step*panels as f64);
    for i in 1..panels { sum += if i%2==0 {2.0*f(step*i as f64)} else {4.0*f(step*i as f64)}; }
    sum*step/3.0
}

pub(super) fn audit(dir: &Path, rows: &[Integral]) -> Result<(),Box<dyn Error>> {
    let mut curve = String::from("pair,energy_cm_ev,energy_lab_ev,kn1d_momentum_m2,kn1d_viscosity_m2\n");
    for i in 0..=64 {
        let e = if i==0 {0.015} else if i==64 {0.1} else {0.015*(0.1_f64/0.015).powf(i as f64/64.0)};
        let m = moments(e)?;
        curve.push_str(&format!("H-H,{e:.12e},{:.12e},{:.12e},{:.12e}\n",2.0*e,m[0],m[1]));
    }
    let mut overlap = String::from("energy_cm_ev,kn1d_viscosity_m2,iaea_viscosity_m2,relative_difference,momentum_comparison\n");
    for r in rows.iter().filter(|r| r.pair=="H-H") {
        let vis = moments(r.energy)?[1];
        let reference = r.moments[2]*2.80028e-21;
        overlap.push_str(&format!("{},{vis:.12e},{reference:.12e},{:.12e},unresolved_identical_particle_convention\n",r.energy,vis/reference-1.0));
    }
    let mut coverage = String::from("kT_eV,lower_energy_cm_ev,panels,pair_probability_below\n");
    for kt in [300.0*8.617333262145e-5,1.0,1.4] { for cutoff in [0.015,0.1] { for panels in [8192,16384] {
        coverage.push_str(&format!("{kt},{cutoff},{panels},{:.12e}\n",below(cutoff,kt,panels)));
    }}}
    fs::write(dir.join("cold-hh.csv"),curve)?;
    fs::write(dir.join("cold-hh-overlap.csv"),overlap)?;
    fs::write(dir.join("cold-energy-coverage.csv"),coverage)?;
    fs::write(dir.join("cold.rs"),include_bytes!("cold.rs"))?;
    fs::write(dir.join("COLD-SCOPE.md"),format!("# Cold neutral H-H candidate source\n\n{SOURCE}\nMIT KN1D manual Appendix A: https://library.psfc.mit.edu/catalog/reports/2000/01rr/01rr003/01rr003_full.pdf\nFormula exp(sum_i a_i(ln E_lab)^i) in cm², converted to m². Source states0.03–10000eV laboratory projectile energy with stationary H target; E_CM=E_lab/2. Original implementation clamps outside range (and uses10100eV upper code bound); this audit rejects outside the narrower documented0.015–5000eV CM range.\nNo total cross section or differential angular distribution is supplied. No H-D or D-D scaling is applied. Identical-particle momentum convention is unresolved against the IAEA exchange convention; it is not scored as a drag error. Viscosity overlap discrepancies are exported, not normalized away. No candidate data are stitched to the IAEA table or admitted to DSMC.\nPair-energy coverage is for equal-temperature drift-free Maxwellians; it does not bound missing collision rates. Numerical refinement tests this integration only.\n"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn laboratory_energy_area_units_and_unclamped_domain() {
        let m = moments(0.5).unwrap(); // E_lab=1: only a0 survives.
        assert_eq!(m[0],(-33.30843_f64).exp()*1e-4);
        assert_eq!(m[1],(-33.44860_f64).exp()*1e-4);
        let cold = moments(0.015).unwrap();
        assert!((cold[0]/9.365171450681684e-19-1.0).abs()<1e-12);
        assert!((cold[1]/7.083597676144428e-19-1.0).abs()<1e-12);
        for e in [f64::NAN,0.0,0.0149,5000.1] { assert!(moments(e).is_err()); }
    }
    #[test]
    fn maxwell_pair_coverage_converges() {
        assert!((below(0.1,1.0,16384)-0.0224107022383506).abs()<1e-12);
        for kt in [300.0*8.617333262145e-5,1.0,1.4] { for e in [0.015,0.1] {
            let a = below(e,kt,8192); let b = below(e,kt,16384);
            assert!((a-b).abs()<1e-10);
            assert!((0.0..=1.0).contains(&b));
        }}
    }
}
