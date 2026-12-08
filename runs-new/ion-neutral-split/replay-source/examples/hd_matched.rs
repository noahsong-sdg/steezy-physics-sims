//! Shared-particle cross-code transport case; optional fixed-1-eV Maxwell/VSS surrogate.
use plasma_kinetic::{Config,Particle,Rng,Simulation,Species};
use std::{fs,io::{BufWriter,Write}};
fn main()->Result<(),Box<dyn std::error::Error>> {
 run(&std::env::args().collect::<Vec<_>>())
}
fn run(a: &[String])->Result<(),Box<dyn std::error::Error>> {
 if !(10..=11).contains(&a.len()) {return Err("initial output cells dt steps stride seed massH massD [hard-sphere|maxwell]".into());}
 let maxwell=match a.get(10).map(String::as_str).unwrap_or("hard-sphere") {"hard-sphere"=>false,"maxwell"=>true,_=>return Err("unknown collision law; expected hard-sphere or maxwell".into())};
 let text=fs::read_to_string(&a[1])?;
 let particles:Vec<Particle>=text.lines().skip(9).map(|s|->Result<Particle,Box<dyn std::error::Error>> {
  let f:Vec<_>=s.split_whitespace().collect();
  if f.len()!=8 {return Err("expected shared SPARTA particle schema".into());}
  Ok(Particle{x:f[2].parse()?,species:f[1].parse::<usize>()?-1,v:[f[5].parse()?,f[6].parse()?,f[7].parse()?]})
 }).collect::<Result<_,_>>()?;
 let length=std::f64::consts::TAU*0.01;
 let config=Config{length,cells:a[3].parse()?,dt:a[4].parse()?,weight:1.414213562373095e21*length/particles.len() as f64,species:vec![Species{mass:a[8].parse()?,charge:0.0},Species{mass:a[9].parse()?,charge:0.0}],cross_sections:vec![vec![1e-19;2];2],self_consistent_field:false,external_e:[0.0;3],external_b:[0.0;3]};
 let seed=a[7].parse()?;
 let mut sim=Simulation::new(particles,config,seed)?;
 let law=if maxwell {Some(plasma_kinetic::hydrogen::Maxwell::new(1.602176634e-19/1.380649e-23,sim.config().species.iter().map(|s|s.mass).collect::<Vec<_>>())?)} else {None};
 let mut atomic=sim.particles().to_vec();let mut rng=Rng::new(seed);let mut time=0.0;
 let steps:usize=a[5].parse()?;let stride:usize=a[6].parse()?;
 if stride==0 {return Err("stride must be positive".into());}
 let mut out=BufWriter::new(fs::OpenOptions::new().write(true).create_new(true).open(&a[2])?);
 writeln!(out,"step,time,mode,energy,px,py,pz,H,D,total_density_mode")?;
 for step in 0..=steps {
  if step%stride==0 {
   let ps=if maxwell {atomic.as_slice()} else {sim.particles()};
   let c=sim.config();
   let energy=if maxwell {ps.iter().map(|p|0.5*c.weight*c.species[p.species].mass*p.v.iter().map(|v|v*v).sum::<f64>()).sum::<f64>()} else {sim.kinetic_energy()};
   let p:[f64;3]=if maxwell {std::array::from_fn(|d|ps.iter().map(|p|c.weight*c.species[p.species].mass*p.v[d]).sum::<f64>())} else {sim.momentum()};
   let mode=2.0/ps.len() as f64*ps.iter().map(|p|if p.species==0 {(p.x/0.01).cos()} else {-(p.x/0.01).cos()}).sum::<f64>();
   let density_mode=2.0/ps.len() as f64*ps.iter().map(|p|(p.x/0.01).cos()).sum::<f64>();
   let h=ps.iter().filter(|p|p.species==0).count();
   writeln!(out,"{step},{},{mode},{},{},{},{},{h},{},{density_mode}",if maxwell {time} else {sim.time()},energy,p[0],p[1],p[2],ps.len()-h)?;out.flush()?;
  }
  if step<steps {
   if let Some(law)=&law {
    let c=sim.config();
    law.collide(&mut atomic,c.length,c.cells,c.weight,0.5*c.dt,&mut rng)?;
    for p in &mut atomic {p.x=(p.x+c.dt*p.v[0]).rem_euclid(c.length);}
    law.collide(&mut atomic,c.length,c.cells,c.weight,0.5*c.dt,&mut rng)?;time+=c.dt;
   } else {sim.step()?;}
  }
 }
 Ok(())
}

#[cfg(test)]
mod tests {
 use super::*;
 #[test]
 fn matched_laws_preserve_defaults_and_conservation() {
  let dir=std::env::temp_dir().join(format!("hd-matched-{}",std::process::id()));fs::create_dir(&dir).unwrap();
  let initial=dir.join("initial");
  let mut text="header\n".repeat(9);let mut rng=Rng::new(82);
  for i in 0..512 {text+=&format!("{} {} {} 0 0 {} {} {}\n",i+1,i%2+1,rng.uniform()*std::f64::consts::TAU*0.01,1e4*rng.normal(),1e4*rng.normal(),1e4*rng.normal());}
  fs::write(&initial,text).unwrap();
  let mut a:Vec<String>=vec!["hd_matched".into(),initial.display().to_string(),dir.join("default").display().to_string(),"4".into(),"1e-10".into(),"100".into(),"10".into(),"7".into(),"1.6735575e-27".into(),"3.347115e-27".into()];
  run(&a).unwrap();a[2]=dir.join("hard").display().to_string();a.push("hard-sphere".into());run(&a).unwrap();
  assert_eq!(fs::read(dir.join("default")).unwrap(),fs::read(dir.join("hard")).unwrap());
  a[2]=dir.join("maxwell").display().to_string();a[10]="maxwell".into();run(&a).unwrap();
  let csv=fs::read_to_string(&a[2]).unwrap();let rows:Vec<Vec<f64>>=csv.lines().skip(1).map(|l|l.split(',').map(|v|v.parse().unwrap()).collect()).collect();
  assert_eq!(csv.lines().next().unwrap(),"step,time,mode,energy,px,py,pz,H,D,total_density_mode");
  let total_mass=1.414213562373095e21*std::f64::consts::TAU*0.01*(1.6735575e-27+3.347115e-27)/2.0;
  let momentum_scale=(2.0*total_mass*rows[0][3]).sqrt();
  for row in &rows {
   assert!((row[3]/rows[0][3]-1.0).abs()<1e-12);
   let delta_p=(4..7).map(|d|(row[d]-rows[0][d]).powi(2)).sum::<f64>().sqrt();
   assert!(delta_p/momentum_scale<1e-12);assert_eq!(&row[7..9],&[256.0,256.0]);
  }
  assert_ne!(rows[0][2],rows.last().unwrap()[2]);
  a[2]=dir.join("invalid").display().to_string();a[10]="invalid".into();a[1]="missing-input".into();
  assert!(run(&a).unwrap_err().to_string().contains("unknown collision law"));assert!(!dir.join("invalid").exists());
  fs::remove_dir_all(dir).unwrap();
 }
}
