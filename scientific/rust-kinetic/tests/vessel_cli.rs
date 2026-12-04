use std::{fs,path::PathBuf,process::{Command,Output}};
fn temporary(name:&str)->PathBuf {
    std::env::temp_dir().join(format!("plasma-vessel-{name}-{}",std::process::id()))
}
fn run(out:&PathBuf,dt:&str,sigma:&str)->Output {
    Command::new(env!("CARGO_BIN_EXE_plasma-kinetic")).args([
        "vessel",out.to_str().unwrap(),"400",dt,"1","1","1","64","1",sigma,"11"
    ]).output().unwrap()
}
#[test]
fn vessel_exports_weighted_balances_and_reproducible_results_without_overwrite() {
    let out=temporary("export");let duplicate=temporary("duplicate");
    for path in [&out,&duplicate] {
        let result=run(path,"0.02","0");
        assert!(result.status.success(),"{}",String::from_utf8_lossy(&result.stderr));
    }
    let manifest=fs::read(out.join("manifest.txt")).unwrap();
    let text=String::from_utf8(manifest.clone()).unwrap();
    assert!(text.contains("status=complete"));assert!(text.contains("source_fnv1a64="));
    let history=fs::read_to_string(out.join("history.csv")).unwrap();
    assert_eq!(history,fs::read_to_string(duplicate.join("history.csv")).unwrap());
    assert_eq!(history.lines().count(),402);
    let columns:Vec<_>=history.lines().next().unwrap().split(',').collect();
    let row:Vec<_>=history.lines().last().unwrap().split(',').collect();
    assert_eq!(row.len(),columns.len());
    let value=|name:&str|row[columns.iter().position(|s|*s==name).unwrap()].parse::<f64>().unwrap();
    assert!((value("time")-8.0).abs()<1e-12);
    let product=value("product0")+value("product1");
    assert!(product>0.0);
    assert!((value("product_throughput")-product/64.0/value("time")).abs()<1e-15);
    assert!((value("product_light_purity")-value("product0")/product).abs()<1e-15);
    assert_eq!(value("number_residual0"),0.0);assert_eq!(value("number_residual1"),0.0);
    assert!(value("energy_residual").abs()<1e-11);
    assert!(value("angular_residual").abs()<1e-11);
    assert!((value("wall_energy")-value("wall_work")-value("wall_heat")).abs()<1e-11);
    assert_eq!(fs::read(out.join("particles.csv")).unwrap(),fs::read(duplicate.join("particles.csv")).unwrap());
    assert!(!run(&out,"0.02","0").status.success());
    assert_eq!(fs::read(out.join("manifest.txt")).unwrap(),manifest);
    fs::remove_dir_all(out).unwrap();fs::remove_dir_all(duplicate).unwrap();
}
#[test]
fn invalid_vessel_config_creates_no_output() {
    let out=temporary("invalid");assert!(!run(&out,"-0.01","0").status.success());assert!(!out.exists());
}
#[test]
fn failed_collision_step_is_marked_failed_and_exports_no_partial_state() {
    let out=temporary("failed");let result=run(&out,"0.1","1000000000");
    assert!(!result.status.success());
    let manifest=fs::read_to_string(out.join("manifest.txt")).unwrap();
    assert!(manifest.contains("status=failed"));assert!(!manifest.contains("status=complete"));
    assert!(!out.join("particles.csv").exists());
    let history=fs::read_to_string(out.join("history.csv")).unwrap();
    assert_eq!(history.lines().count(),2);
    fs::remove_dir_all(out).unwrap();
}

#[allow(dead_code)]
#[path="../src/vessel_runner.rs"]
mod vessel_runner;

fn fixture(out:&PathBuf) {
    fs::create_dir(out).unwrap();
    fs::write(out.join("manifest.txt"),"status=complete\ncase=vessel-study\nsource_fnv1a64=fixture\nexpected_runs=54\n").unwrap();
    let mut summary=String::from("omega,refinement,seed,steps,dt,nr,nt,nz,rate,sigma,product_light_purity,light_recovery,product_throughput,wall_power,collision_angular_defect,energy_residual\n");
    for omega in [0,1,2] {for (label,steps,dt,cells,rate) in [
        ("base",2000,0.01,[4,8,8],256),("dt",4000,0.005,[4,8,8],256),
        ("grid",2000,0.01,[8,16,16],256),("gridfine",20000,0.001,[16,32,32],256),
        ("particles",2000,0.01,[4,8,8],512),("joint",20000,0.001,[16,32,32],1024)] {
        for seed in [11,29,47] {
            let path=out.join(format!("omega{omega}-{label}-{seed}"));fs::create_dir(&path).unwrap();
            fs::write(path.join("manifest.txt"),format!("status=complete\ncase=vessel\nsource_fnv1a64=fixture\nomega={omega}\nseed={seed}\nsteps={steps}\ndt={dt}\nnr={}\nnt={}\nnz={}\nrate={rate}\nsigma=0.2\n",cells[0],cells[1],cells[2])).unwrap();
            let purity=match seed {11=>0.4,29=>0.5,_=>0.6};
            summary.push_str(&format!("{omega},{label},{seed},{steps},{dt},{},{},{},{rate},0.2,{purity},0.2,1,{},3,0\n",cells[0],cells[1],cells[2],1.5*omega as f64));
            let mut history=String::from("step,time,product_light_purity,light_recovery,product_throughput,wall_power,collision_angular_defect,energy_residual,wall_angular,product0,product1,inventory0,inventory1,occupied_cells,particles_per_occupied_cell,singleton_fraction,collisions,feed0,feed1,waste0,waste1,backflow0,backflow1,product_yield,feed_rate,product_rate,waste_rate,backflow_rate\n");
            let divide=|a:f64,b:f64|if b>0.0 {a/b} else {f64::NAN};
            for step in 0..=steps {let t=step as f64*dt;
                let p0=(t*rate as f64*purity).round();let p1=(t*rate as f64*(1.0-purity)).round();let total=p0+p1;
                history.push_str(&format!("{step},{t},{},{},{},{},3,0,{},{p0},{p1},{},{},0,0,0,0,{},{},0,0,0,0,{},{},{},{},{}\n",
                    divide(p0,total),divide(p0,5.0*p0),divide(total/rate as f64,t),divide(omega as f64*1.5*t,t),1.5*t,
                    (t*rate as f64*0.1).round(),(t*rate as f64*0.1).round(),5.0*p0,5.0*p1,divide(total,5.0*total),
                    divide(5.0*total/rate as f64,t),divide(total/rate as f64,t),divide(0.0,t),divide(0.0,t)));
            }
            fs::write(path.join("history.csv"),history).unwrap();
        }
    }}
    fs::write(out.join("summary.csv"),summary).unwrap();
}
#[test]
fn vessel_summary_computes_seed_uncertainty_and_late_flux_and_rejects_stale_or_partial_data() {
    let out=temporary("summary");fixture(&out);
    let text=vessel_runner::summarize(&out,"fixture").unwrap();
    assert_eq!(text.lines().count(),19);
    let row:Vec<f64>=text.lines().nth(1).unwrap().split(',').skip(3).map(|v|v.parse().unwrap()).collect();
    assert!((row[0]-0.5).abs()<1e-14);
    assert!((row[1]-(0.5-4.302652729911275*0.1/3.0_f64.sqrt())).abs()<1e-14);
    assert!((row[6]-0.1).abs()<1e-14);
    assert!((row[7]-0.5).abs()<1e-14);assert!((row[8]-1.0).abs()<1e-14);
    assert!((row[9]-1.0).abs()<1e-14);
    assert!(vessel_runner::summarize(&out,"stale").is_err());
    let child=out.join("omega2-gridfine-47/manifest.txt");
    let original=fs::read_to_string(&child).unwrap();
    fs::write(&child,format!("{original}status=failed\n")).unwrap();
    assert!(vessel_runner::summarize(&out,"fixture").is_err());
    fs::write(&child,original.replace("rate=256","rate=512")).unwrap();
    assert!(vessel_runner::summarize(&out,"fixture").is_err());
    fs::write(&child,&original).unwrap();
    let table=fs::read_to_string(out.join("summary.csv")).unwrap();
    let mut lines:Vec<_>=table.lines().collect();lines[2]=lines[1];
    fs::write(out.join("summary.csv"),lines.join("\n")).unwrap();
    assert!(vessel_runner::summarize(&out,"fixture").is_err());
    fs::write(out.join("summary.csv"),table).unwrap();
    let history=out.join("omega2-gridfine-47/history.csv");
    let text=fs::read_to_string(&history).unwrap();
    fs::write(&history,text.replace(",3,0,",",NaN,0,")).unwrap();
    assert!(vessel_runner::summarize(&out,"fixture").is_err());
    for (key,value) in [("product_light_purity","NaN"),("waste0","-1"),("feed0","0")] {
        let mut rows:Vec<Vec<String>>=text.lines().map(|line|line.split(',').map(str::to_owned).collect()).collect();
        let column=rows[0].iter().position(|h|h==key).unwrap();
        let final_index=rows.len()-1;rows[final_index][column]=value.to_owned();
        fs::write(&history,rows.iter().map(|r|r.join(",")).collect::<Vec<_>>().join("\n")).unwrap();
        if key=="product_light_purity" {
            let original_summary=fs::read_to_string(out.join("summary.csv")).unwrap();
            let corrupted=original_summary.lines().map(|line|if line.starts_with("2,gridfine,47,") {
                let mut r:Vec<_>=line.split(',').collect();r[10]="NaN";r.join(",")
            } else {line.to_owned()}).collect::<Vec<_>>().join("\n");
            fs::write(out.join("summary.csv"),corrupted).unwrap();
            assert!(vessel_runner::summarize(&out,"fixture").is_err());
            fs::write(out.join("summary.csv"),original_summary).unwrap();
        } else {assert!(vessel_runner::summarize(&out,"fixture").is_err());}
    }
    fs::remove_dir_all(out).unwrap();
}
