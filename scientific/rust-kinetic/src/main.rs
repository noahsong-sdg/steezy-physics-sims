use plasma_kinetic::{pic,studies};
use std::{env,fs::{self,File},io::{BufWriter,Write},path::Path,time::Instant};
mod vessel_runner;

fn source_fingerprint()->u64 {
    [include_str!("lib.rs"),include_str!("hydrogen.rs"),include_str!("pic.rs"),include_str!("dsmc.rs"),include_str!("studies.rs"),include_str!("analysis.rs"),include_str!("magnetic.rs"),include_str!("cylinder.rs"),include_str!("finite.rs"),include_str!("vessel_runner.rs"),include_str!("main.rs"),include_str!("../Cargo.toml")]
        .iter().flat_map(|s|s.bytes()).fold(0xcbf29ce484222325,|hash,byte|(hash^byte as u64).wrapping_mul(0x100000001b3))
}

fn run(case:&str,out:&Path,steps:usize,dt:f64,cells:usize,count:usize,seed:u64)->Result<(),Box<dyn std::error::Error>> {
    // An existing directory may contain unique results: never overwrite it.
    let mut sim=studies::reference(case,count,cells,dt,seed)?;
    if let Some(parent)=out.parent().filter(|p|!p.as_os_str().is_empty()) {fs::create_dir_all(parent)?;}
    fs::create_dir(out)?;
    let mut manifest=File::create(out.join("manifest.txt"))?;
    writeln!(manifest,"status=running\ncase={case}\nseed={seed}\nsteps={steps}\ndt={dt}\ncells={cells}\nparticles_per_species={count}\nunits=normalized; epsilon0=kB=1; unit transverse area\nconfig={:?}",sim.config())?;
    writeln!(manifest,"source_fnv1a64={:016x}",source_fingerprint())?;
    let start=Instant::now();
    let mut history=BufWriter::new(File::create(out.join("history.csv"))?);
    writeln!(history,"step,time,kinetic,field,total,px,py,pz,collisions,species0_vy,species1_vy,species2_vy,mode1_e,mode2_e,mode3_e,mode4_e,species0_temperature,species1_temperature,species2_temperature,external_work,external_px,external_py,external_pz")?;
    let mut collisions=0;
    for step in 0..=steps {
        if step>0 { match sim.step() { Ok(n)=>collisions+=n,Err(e)=>{
            history.flush()?; writeln!(manifest,"status=failed\nerror={e}")?; return Err(e.into());
        }}}
        let c=sim.config();
        let field=pic::field(sim.particles(),&c.species,c.length,c.cells,c.weight)?;
        let kinetic=sim.kinetic_energy(); let p=sim.momentum();
        let means:Vec<_>=(0..c.species.len()).map(|s| studies::moments(&sim,s).0[1]).collect();
        write!(history,"{step},{:.17e},{kinetic:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{collisions},{:.17e},{:.17e},{:.17e}",sim.time(),field.energy,kinetic+field.energy,p[0],p[1],p[2],means[0],means[1],means.get(2).unwrap_or(&f64::NAN))?;
        for mode in 1..=4 { let (mut re,mut im)=(0.0,0.0);
            for (i,e) in field.electric.iter().enumerate() { let phase=std::f64::consts::TAU*mode as f64*i as f64/c.cells as f64; re+=e*phase.cos();im+=e*phase.sin(); }
            write!(history,",{:.17e}",2.0*re.hypot(im)/c.cells as f64)?;
        }
        for s in 0..3 {write!(history,",{:.17e}",if s<c.species.len(){studies::moments(&sim,s).1}else{f64::NAN})?;}
        write!(history,",{:.17e}",sim.external_work())?;
        for impulse in sim.external_impulse() {write!(history,",{impulse:.17e}")?;}
        writeln!(history)?;
    }
    history.flush()?;
    let mut snapshot=BufWriter::new(File::create(out.join("particles.csv"))?);
    writeln!(snapshot,"species,x,vx,vy,vz")?;
    for p in sim.particles() { writeln!(snapshot,"{},{:.17e},{:.17e},{:.17e},{:.17e}",p.species,p.x,p.v[0],p.v[1],p.v[2])?; }
    snapshot.flush()?;
    writeln!(manifest,"status=complete\nelapsed_seconds={}\nparticle_storage_bytes={}",start.elapsed().as_secs_f64(),sim.particles().len()*std::mem::size_of::<plasma_kinetic::Particle>())?;
    println!("{}: {} steps, {} collisions -> {}",case,steps,collisions,out.display());
    Ok(())
}

fn main()->Result<(),Box<dyn std::error::Error>> {
    let args:Vec<_>=env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("run") if args.len()==8 => run(&args[1],Path::new(&args[2]),args[3].parse()?,args[4].parse()?,args[5].parse()?,args[6].parse()?,args[7].parse()?),
        Some("study") if args.len()==2 => {
            let root=Path::new(&args[1]);
            if let Some(parent)=root.parent().filter(|p|!p.as_os_str().is_empty()) {fs::create_dir_all(parent)?;}
            fs::create_dir(root)?;
            for case in ["relaxation","oscillation","two-stream","coupled","magnetized"] {
                // Same physical horizon; refine one numerical direction at a time.
                for (label,steps,dt,cells,count) in [("base",1000,0.02,32,2048),("dt",2000,0.01,32,2048),("grid",1000,0.02,64,2048),("particles",1000,0.02,32,4096)] {
                    for seed in [11,29,47] { run(case,&root.join(format!("{case}-{label}-{seed}")),steps,dt,cells,count,seed)?; }
                }
            }
            Ok(())
        },
        Some("summarize") if args.len()==2 => {
            print!("{}",plasma_kinetic::analysis::summarize(Path::new(&args[1]),&format!("{:016x}",source_fingerprint()))?);Ok(())
        },
        Some("vessel") if args.len()==11 => vessel_runner::run(Path::new(&args[1]),args[2].parse()?,args[3].parse()?,
            [args[4].parse()?,args[5].parse()?,args[6].parse()?],args[7].parse()?,args[8].parse()?,args[9].parse()?,args[10].parse()?,&format!("{:016x}",source_fingerprint())),
        Some("vessel-study") if args.len()==2 => vessel_runner::study(Path::new(&args[1]),&format!("{:016x}",source_fingerprint())),
        Some("vessel-summary") if args.len()==2 => {print!("{}",vessel_runner::summarize(Path::new(&args[1]),&format!("{:016x}",source_fingerprint()))?);Ok(())},
        _=>Err("Usage: plasma-kinetic run CASE OUT STEPS DT CELLS PARTICLES_PER_SPECIES SEED | study OUT | summarize OUT | vessel OUT STEPS DT NR NTH NZ RATE OMEGA SIGMA SEED | vessel-study OUT | vessel-summary OUT".into())
    }
}
