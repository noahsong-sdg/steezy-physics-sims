//! Native finite-cylinder exports. Counts are macro particles; rates include weight.
use plasma_kinetic::{cylinder::Cylinder,finite::{Config,Vessel}};
use std::{error::Error,fs::{self,File},io::{BufWriter,Write},path::Path};
type Result<T> = std::result::Result<T,Box<dyn Error>>;

fn ratio(n:f64,d:f64)->f64 {if d>0.0 {n/d} else {f64::NAN}}
fn metrics(v:&Vessel)->[f64;6] {
    let l=v.ledger();let weight=v.config().weight;
    [ratio(l.product.counts[0] as f64,l.product.count() as f64),
        ratio(l.product.counts[0] as f64,l.feed.counts[0] as f64),
        ratio(weight*l.product.count() as f64,v.time()),
        ratio(l.product.count() as f64,l.feed.count() as f64),
        ratio(v.config().geometry.omega*l.wall_angular,v.time()),l.collision_angular_defect]
}
fn directory(out:&Path)->Result<()> {
    if let Some(parent)=out.parent().filter(|p|!p.as_os_str().is_empty()) {fs::create_dir_all(parent)?;}
    fs::create_dir(out)?;Ok(())
}
fn history_row(w:&mut impl Write,step:usize,v:&Vessel)->Result<()> {
    let l=v.ledger();let inventory=v.inventory();let (number,energy,angular)=v.residuals();
    write!(w,"{step},{:.17e}",v.time())?;
    for value in metrics(v) {write!(w,",{value:.17e}")?;}
    for tally in [&l.feed,&l.product,&l.waste,&l.backflow] {
        write!(w,",{:.17e}",ratio(tally.count() as f64*v.config().weight,v.time()))?;
    }
    write!(w,",{},{}",inventory.counts[0],inventory.counts[1])?;
    for tally in [&l.feed,&l.product,&l.waste,&l.backflow] {
        write!(w,",{},{}",tally.counts[0],tally.counts[1])?;
    }
    write!(w,",{:.17e},{:.17e},{:.17e},{:.17e},{},{},{:.17e},{:.17e},{},{}",
        l.wall_energy,v.config().geometry.omega*l.wall_angular,l.wall_heat,l.wall_angular,
        number[0],number[1],energy,angular,l.collisions,l.wall_hits)?;
    let (occupied,mean,singletons)=v.collision_population();
    writeln!(w,",{occupied},{mean:.17e},{singletons:.17e}")?;Ok(())
}

pub fn run(out:&Path,steps:usize,dt:f64,cells:[usize;3],rate:f64,omega:f64,sigma:f64,seed:u64,source:&str)->Result<()> {
    if steps==0 {return Err("Vessel runs require positive steps".into());}
    let mut vessel=Vessel::new(Config {
        geometry:Cylinder{radius:1.0,length:2.0,product_radius:0.4,temperature:1.0,omega,accommodation:1.0},
        masses:vec![6.0,7.0],cross_sections:vec![vec![sigma;2];2],feed_fractions:vec![0.5,0.5],
        feed_temperature:1.0,arrival_rate:rate,weight:1.0/rate,dt,cells,
    },seed)?;
    directory(out)?;
    let mut manifest=File::create(out.join("manifest.txt"))?;
    writeln!(manifest,"status=running\ncase=vessel\nseed={seed}\nsteps={steps}\nsource_fnv1a64={source}\nunits=normalized; kB=1\nconfig={:?}",vessel.config())?;
    writeln!(manifest,"dt={dt}\nnr={}\nnt={}\nnz={}\nrate={rate}\nomega={omega}\nsigma={sigma}",cells[0],cells[1],cells[2])?;
    let result=(||->Result<()> {
        let mut history=BufWriter::new(File::create(out.join("history.csv"))?);
        writeln!(history,"step,time,product_light_purity,light_recovery,product_throughput,product_yield,wall_power,collision_angular_defect,feed_rate,product_rate,waste_rate,backflow_rate,inventory0,inventory1,feed0,feed1,product0,product1,waste0,waste1,backflow0,backflow1,wall_energy,wall_work,wall_heat,wall_angular,number_residual0,number_residual1,energy_residual,angular_residual,collisions,wall_hits,occupied_cells,particles_per_occupied_cell,singleton_fraction")?;
        history_row(&mut history,0,&vessel)?;
        for step in 1..=steps {
            if let Err(error)=vessel.step() {history.flush()?;return Err(error.into());}
            history_row(&mut history,step,&vessel)?;
        }
        history.flush()?;
        let mut particles=BufWriter::new(File::create(out.join("particles.csv"))?);
        writeln!(particles,"species,x,y,z,vx,vy,vz,born")?;
        for resident in vessel.particles() {
            let p=&resident.molecule;
            writeln!(particles,"{},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",p.species,
                p.position[0],p.position[1],p.position[2],p.velocity[0],p.velocity[1],p.velocity[2],resident.born)?;
        }
        particles.flush()?;Ok(())
    })();
    match result {
        Ok(())=>{writeln!(manifest,"status=complete\naccepted_time={:.17e}",vessel.time())?;Ok(())},
        Err(error)=>{writeln!(manifest,"status=failed\nerror={error}\naccepted_state=false")?;Err(error)}
    }
}

pub fn study(out:&Path,source:&str)->Result<()> {
    directory(out)?;
    let mut manifest=File::create(out.join("manifest.txt"))?;
    writeln!(manifest,"status=running\ncase=vessel-study\nsource_fnv1a64={source}\nexpected_runs=54")?;
    let result=(||->Result<()> {
        let mut summary=BufWriter::new(File::create(out.join("summary.csv"))?);
        writeln!(summary,"omega,refinement,seed,steps,dt,nr,nt,nz,rate,sigma,product_light_purity,light_recovery,product_throughput,wall_power,collision_angular_defect,energy_residual")?;
        for omega in [0.0,1.0,2.0] {
            for (label,steps,dt,cells,rate) in [("base",2000,0.01,[4,8,8],256.0),
                ("dt",4000,0.005,[4,8,8],256.0),("grid",2000,0.01,[8,16,16],256.0),
                ("particles",2000,0.01,[4,8,8],512.0),("gridfine",20000,0.001,[16,32,32],256.0),("joint",20000,0.001,[16,32,32],1024.0)] {
                for seed in [11,29,47] {
                    let path=out.join(format!("omega{omega}-{label}-{seed}"));
                    run(&path,steps,dt,cells,rate,omega,0.2,seed,source)?;
                    let history=Table::read(&path.join("history.csv"))?;
                    let row=history.rows.last().ok_or("Missing vessel history")?;
                    write!(summary,"{omega},{label},{seed},{steps},{dt},{},{},{},{rate},0.2",cells[0],cells[1],cells[2])?;
                    for key in ["product_light_purity","light_recovery","product_throughput","wall_power","collision_angular_defect","energy_residual"] {
                        write!(summary,",{}",history.value(row,key)?)?;
                    }
                    writeln!(summary)?;
                    summary.flush()?;
                }
            }
        }
        Ok(())
    })();
    match result {
        Ok(())=>{writeln!(manifest,"status=complete")?;Ok(())},
        Err(error)=>{writeln!(manifest,"status=failed\nerror={error}")?;Err(error)}
    }
}

fn manifest(path:&Path,source:&str)->Result<std::collections::BTreeMap<String,String>> {
    let text=fs::read_to_string(path.join("manifest.txt"))?;
    let values:std::collections::BTreeMap<_,_>=text.lines().filter_map(|l|l.split_once('='))
        .map(|(k,v)|(k.to_owned(),v.to_owned())).collect();
    if values.get("status").map(String::as_str)!=Some("complete")
        || values.get("source_fnv1a64").map(String::as_str)!=Some(source) {
        return Err(format!("Incomplete or stale vessel artifact: {}",path.display()).into());
    }
    Ok(values)
}
struct Table {header:Vec<String>,rows:Vec<Vec<String>>}
impl Table {
    fn read(path:&Path)->Result<Self> {
        let text=fs::read_to_string(path)?;let mut lines=text.lines();
        let header:Vec<_>=lines.next().ok_or("Missing CSV header")?.split(',').map(str::to_owned).collect();
        let rows:Vec<Vec<String>>=lines.map(|l|l.split(',').map(str::to_owned).collect()).collect();
        let unique:std::collections::BTreeSet<_>=header.iter().collect();
        if unique.len()!=header.len() || rows.iter().any(|r|r.len()!=header.len()) {return Err("Malformed vessel CSV".into());}
        Ok(Self{header,rows})
    }
    fn value<'a>(&self,row:&'a [String],key:&str)->Result<&'a str> {
        Ok(&row[self.header.iter().position(|h|h==key).ok_or_else(||format!("Missing column {key}"))?])
    }
    fn number(&self,row:&[String],key:&str)->Result<f64> {Ok(self.value(row,key)?.parse()?)}
}
fn settings(label:&str)->Result<(usize,f64,[usize;3],f64)> {
    Ok(match label {
        "base"=>(2000,0.01,[4,8,8],256.0),"dt"=>(4000,0.005,[4,8,8],256.0),
        "grid"=>(2000,0.01,[8,16,16],256.0),"gridfine"=>(20000,0.001,[16,32,32],256.0),
        "particles"=>(2000,0.01,[4,8,8],512.0),"joint"=>(20000,0.001,[16,32,32],1024.0),_=>return Err("Unknown vessel refinement".into()),
    })
}
/// Finest meshes also refine dt to respect the near-axis collision-rate bound;
/// they are coupled grid/time checks, not isolated spatial convergence tests.
/// Three independent seeds per setting; Student-t 95% intervals use df=2.
/// Late diagnostics use cumulative-count differences over physical time [15,20].
pub fn summarize(out:&Path,source:&str)->Result<String> {
    let root=manifest(out,source)?;
    if root.get("case").map(String::as_str)!=Some("vessel-study") || root.get("expected_runs").map(String::as_str)!=Some("54") {return Err("Not a complete 54-run vessel study".into());}
    let summary=Table::read(&out.join("summary.csv"))?;
    let expected="omega,refinement,seed,steps,dt,nr,nt,nz,rate,sigma,product_light_purity,light_recovery,product_throughput,wall_power,collision_angular_defect,energy_residual";
    if summary.header.join(",")!=expected || summary.rows.len()!=54 {return Err("Unexpected vessel study table".into());}
    let mut seen=std::collections::BTreeSet::new();
    let mut groups:std::collections::BTreeMap<(u32,String),Vec<[f64;13]>>=std::collections::BTreeMap::new();
    for row in &summary.rows {
        let omega=summary.number(row,"omega")?;
        let seed=summary.number(row,"seed")?;
        let label=summary.value(row,"refinement")?;
        if ![0.0,1.0,2.0].contains(&omega) || ![11.0,29.0,47.0].contains(&seed)
            || !seen.insert((omega as u32,label.to_owned(),seed as u64)) {return Err("Invalid or duplicate vessel setting".into());}
        let (steps,dt,cells,rate)=settings(label)?;
        let path=out.join(format!("omega{omega}-{label}-{seed}"));let child=manifest(&path,source)?;
        if child.get("case").map(String::as_str)!=Some("vessel") {return Err("Unexpected child case".into());}
        for (key,want) in [("omega",omega),("seed",seed),("steps",steps as f64),("dt",dt),("nr",cells[0] as f64),
            ("nt",cells[1] as f64),("nz",cells[2] as f64),("rate",rate),("sigma",0.2)] {
            if summary.number(row,key)?!=want || child.get(key).ok_or("Missing manifest setting")?.parse::<f64>()?!=want {return Err(format!("Mismatched vessel setting: {key}").into());}
        }
        let history=Table::read(&path.join("history.csv"))?;
        if history.rows.len()!=steps+1 {return Err("Incomplete vessel history".into());}
        for (step,r) in history.rows.iter().enumerate() {
            if history.number(r,"step")?!=step as f64 || !history.number(r,"time")?.is_finite() || (history.number(r,"time")?-step as f64*dt).abs()>1e-9 {return Err("Invalid vessel history time".into());}
        }
        let mut prior=[0.0;8];
        for r in &history.rows {
            for (key,text) in history.header.iter().zip(r) {
                let value=text.parse::<f64>()?;
                let undefined=["product_light_purity","light_recovery","product_throughput","product_yield","wall_power","feed_rate","product_rate","waste_rate","backflow_rate"].contains(&key.as_str());
                if value.is_infinite() || value.is_nan() && !undefined {return Err("Nonfinite vessel history".into());}
            }
            for (i,key) in ["feed0","feed1","product0","product1","waste0","waste1","backflow0","backflow1","inventory0","inventory1"].iter().enumerate() {
                let count=history.number(r,key)?;
                if count<0.0 || count.fract()!=0.0 || i<8 && count<prior[i] {return Err("Invalid or decreasing vessel particle count".into());}
                if i<8 {prior[i]=count;}
            }
            let time=history.number(r,"time")?;
            let feed=prior[0]+prior[1];let product=prior[2]+prior[3];
            let mut derived=vec![("product_light_purity",ratio(prior[2],product)),("light_recovery",ratio(prior[2],prior[0])),
                ("product_yield",ratio(product,feed)),("product_throughput",ratio(product/rate,time)),
                ("wall_power",ratio(omega*history.number(r,"wall_angular")?,time))];
            for (i,key) in ["feed_rate","product_rate","waste_rate","backflow_rate"].iter().enumerate() {
                derived.push((key,ratio((prior[2*i]+prior[2*i+1])/rate,time)));
            }
            for (key,want) in derived {
                let actual=history.number(r,key)?;
                if !(actual.is_nan() && want.is_nan() || actual.is_finite() && want.is_finite()
                    && (actual-want).abs()<=1e-12*want.abs().max(1.0)) {return Err(format!("Inconsistent vessel diagnostic: {key}").into());}
            }
        }
        let last=history.rows.last().ok_or("Empty vessel history")?;
        for key in ["product_light_purity","light_recovery","product_throughput","wall_power","collision_angular_defect","energy_residual"] {
            let a=summary.number(row,key)?;let b=history.number(last,key)?;
            if !(a==b || a.is_nan() && b.is_nan()) {return Err("Summary disagrees with terminal history".into());}
        }
        let late=&history.rows[(15.0/dt).round() as usize];
        let n=|r:&[String],k:&str|history.number(r,k);
        let light=n(last,"product0")?-n(late,"product0")?;
        let total=light+n(last,"product1")?-n(late,"product1")?;
        let inventory=(n(last,"inventory0")?+n(last,"inventory1")?-n(late,"inventory0")?-n(late,"inventory1")?)/rate;
        let values=[n(last,"product_light_purity")?,n(last,"light_recovery")?,n(last,"product_throughput")?,n(last,"wall_power")?,
            ratio(n(last,"collision_angular_defect")?.abs(),n(last,"wall_angular")?.abs()),ratio(light,total),total/rate/5.0,inventory,n(last,"energy_residual")?,n(last,"occupied_cells")?,n(last,"particles_per_occupied_cell")?,n(last,"singleton_fraction")?,n(last,"collisions")?];
        if values.iter().any(|v|v.is_infinite()) {return Err("Nonfinite vessel diagnostic".into());}
        groups.entry((omega as u32,label.to_owned())).or_default().push(values);
    }
    let mut output=String::from("omega,refinement,seeds,purity_mean,purity_ci95_low,purity_ci95_high,recovery_mean,throughput_mean,wall_power_mean,collision_angular_fraction_mean,late_purity_mean,late_throughput_mean,late_inventory_change_mean,energy_residual_mean,occupied_cells_mean,particles_per_occupied_cell_mean,singleton_fraction_mean,collisions_mean\n");
    for ((omega,label),rows) in groups {
        if rows.len()!=3 {return Err("Missing vessel seeds".into());}
        let means:[f64;13]=std::array::from_fn(|d|rows.iter().map(|r|r[d]).sum::<f64>()/3.0);
        let half=4.302652729911275*(rows.iter().map(|r|(r[0]-means[0]).powi(2)).sum::<f64>()/6.0).sqrt();
        output.push_str(&format!("{omega},{label},3,{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}\n",means[0],means[0]-half,means[0]+half,means[1],means[2],means[3],means[4],means[5],means[6],means[7],means[8],means[9],means[10],means[11],means[12]));
    }
    Ok(output)
}
