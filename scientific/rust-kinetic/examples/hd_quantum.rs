//! Born–Oppenheimer isotope candidate: numerical verification precedes admission.
use plasma_kinetic::{potential,quantum::{self,Grid,Pair}};
use std::{error::Error,fs,io::Write,path::Path};
const EV_HARTREE: f64=27.211386245988;
const ELECTRON_KG: f64=9.1093837139e-31;
// NIST isotope masses; conventional electron atomic units, approximate BO model.
const ATOMIC_KG: f64=1.66053906892e-27;
const MH: f64=1.00782503223*ATOMIC_KG/ELECTRON_KG;
const MD: f64=2.01410177812*ATOMIC_KG/ELECTRON_KG;
const REFERENCE: &str=include_str!("../data/neutral-scattering.csv");

fn run(dir: &Path,pilot: bool)->Result<(),Box<dyn Error>> {
    let energies: &[f64]=if pilot {&[0.1]} else {&[0.001,0.003,0.01,0.015,0.025851999786435,0.04,0.075,0.1,0.1995,0.5012,1.0]};
    let mut out=fs::File::create(dir.join("moments.csv"))?;
    writeln!(out,"pair,energy_cm_ev,case,inner_bohr,outer_bohr,max_l,step_bohr,total_au,momentum_transfer_au,viscosity_au")?;
    let mut phases=fs::File::create(dir.join("phases.csv"))?;
    writeln!(phases,"pair,energy_cm_ev,case,l,singlet_rad,triplet_rad")?;
    let mut refinement=fs::File::create(dir.join("refinement.csv"))?;
    writeln!(refinement,"pair,energy_cm_ev,case,total_relative,momentum_relative,viscosity_relative")?;
    let mut overlap=fs::File::create(dir.join("overlap.csv"))?;
    writeln!(overlap,"pair,energy_cm_ev,total_relative,momentum_relative,viscosity_relative")?;
    for (name,pair,mass) in [("H-H",Pair::Hydrogen,MH/2.0),("D-D",Pair::Deuterium,MD/2.0),("D-H",Pair::Unlike,MH*MD/(MH+MD))] {
        for &energy in energies {
            let e=energy/EV_HARTREE;
            let k=(2.0*mass*e).sqrt();
            let max_l=(8.0*k).ceil() as usize+20;
            let outer=80_f64.max((max_l as f64+24.0)/k);
            let grid=Grid{inner:0.1,outer,step:0.002,max_l:max_l+2};
            let mut baseline=[0.0;3];
            for (case,g,linear) in [
                ("base",grid,false),
                ("radial",Grid{step:0.001,..grid},false),
                ("outer",Grid{outer:outer*1.5,..grid},false),
                ("partial_wave",Grid{max_l:grid.max_l+20,outer:outer.max((grid.max_l as f64+34.0)/k),..grid},false),
                ("inner",Grid{inner:0.15,..grid},false),
                ("linear_potential",grid,true),
                ("spline_potential",grid,false),
                ("spline_radial",Grid{step:0.001,..grid},false),
            ] {
                let singlet=if linear {potential::singlet_linear} else if case.starts_with("spline") {potential::singlet_spline} else {potential::singlet};
                let s=quantum::phases(singlet,e,mass,g)?;
                let t=quantum::phases(potential::triplet,e,mass,g)?;
                let m=quantum::moments(&s,&t,k,g.max_l-2,pair)?;
                if case=="base" {
                    baseline=m;
                    for line in REFERENCE.lines().skip(1) {
                        let fields:Vec<_>=line.split(',').collect();
                        if fields[0]==name && (fields[1].parse::<f64>()?-energy).abs()<1e-12 {
                            let reference=[fields[2].parse::<f64>()?,fields[3].parse::<f64>()?,fields[4].parse::<f64>()?];
                            writeln!(overlap,"{name},{energy},{:.12e},{:.12e},{:.12e}",m[0]/reference[0]-1.0,m[1]/reference[1]-1.0,m[2]/reference[2]-1.0)?;
                        }
                    }
                } else {
                    writeln!(refinement,"{name},{energy},{case},{:.12e},{:.12e},{:.12e}",m[0]/baseline[0]-1.0,m[1]/baseline[1]-1.0,m[2]/baseline[2]-1.0)?;
                }
                writeln!(out,"{name},{energy},{case},{},{},{},{},{:.12e},{:.12e},{:.12e}",g.inner,g.outer,g.max_l-2,g.step,m[0],m[1],m[2])?;
                for l in 0..s.len() {writeln!(phases,"{name},{energy},{case},{l},{:.12e},{:.12e}",s[l],t[l])?;}
                out.flush()?; phases.flush()?;
                println!("{name} {energy}eV {case}: total={:.6} mt={:.6} vis={:.6} a0²",m[0],m[1],m[2]);
            }
        }
    }
    fs::write(dir.join("neutral-scattering.csv"),REFERENCE)?;
    fs::write(dir.join("hd_quantum.rs"),include_bytes!("hd_quantum.rs"))?;
    fs::write(dir.join("quantum.rs"),include_bytes!("../src/quantum.rs"))?;
    fs::write(dir.join("potential.rs"),include_bytes!("../src/potential.rs"))?;
    fs::write(dir.join("singlet-potential.csv"),include_bytes!("../data/singlet-potential.csv"))?;
    fs::write(dir.join("SCOPE.md"),"# Low-energy neutral isotope candidate\n\nPachucki2010 singlet BO table and Cline2014 ordinary-hydrogen scalar potentials. Radius in bohr, energy in hartree, neutral atomic masses in electron-mass units, zero at separated H+H. NIST isotope masses H=1.00782503223u, D=2.01410177812u; u=1.66053906892e-27kg. Cline rounded joins retained. Conventional electron atomic units differ from Cline reduced-electron units; this is not exact Cline replication. PCHIP versus linear and natural-cubic singlet interpolation are sensitivity checks, not radial numerical refinement or physical uncertainty bounds. The spline removes and restores the analytic nuclear 1/r term (Pachucki Eq.2); natural endpoint curvature applies to the electronic part of the full 0.1..20 bohr table. IAEA used different privately communicated Jamieson/Kolos-Wolniewicz fits (Vol8 section1.5 p25); overlap is not an exact potential replication.\nNumerov regular repulsive-core approximation uses a finite Dirichlet inner radius. Inner radius, step, outer match, and partial-wave cutoff are varied separately. Two extra phases support the viscosity difference.\nIAEA1998 collision-counted nuclear spin weights: HH singlet even/odd1/16,3/16; triplet9/16,3/16. DD singlet1/6,1/12; triplet1/4,1/2. Distinguishable HD singlet1/4 triplet3/4. Raw sin²theta viscosity without3/2.\nThis is a Born-Oppenheimer candidate, omitting hyperfine, nonadiabatic and isotope-dependent potential corrections. Finite phases produce full-angle amplitudes rather than extrapolated rational DCS. No new data are admitted to the live app or DSMC without convergence and overlap checks.\n")?;
    Ok(())
}
fn main()->Result<(),Box<dyn Error>> {
    let args:Vec<_>=std::env::args().skip(1).collect();
    if !(args.len()==1 || (args.len()==2 && args[1]=="--pilot")) {return Err("usage: hd_quantum runs/NEW_DIRECTORY [--pilot]".into());}
    let root=Path::new(env!("CARGO_MANIFEST_DIR")).join("../..").canonicalize()?;
    let runs=root.join("runs");fs::create_dir_all(&runs)?;
    let requested=Path::new(&args[0]); let dir=if requested.is_absolute(){requested.to_path_buf()} else {root.join(requested)};
    if dir.parent().ok_or("missing output parent")?.canonicalize()?!=runs.canonicalize()? {return Err("output must be a fresh direct child of ignored runs/".into());}
    fs::create_dir(&dir)?; fs::write(dir.join("status.txt"),"incomplete\n")?;
    run(&dir,args.len()==2)?;
    fs::write(dir.join("status.txt"),"complete\n")?;
    Ok(())
}
