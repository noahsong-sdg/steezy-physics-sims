use std::{fs,path::PathBuf,process::Command};

fn temporary(name:&str)->PathBuf {
    std::env::temp_dir().join(format!("plasma-kinetic-{name}-{}",std::process::id()))
}
fn command()->Command {Command::new(env!("CARGO_BIN_EXE_plasma-kinetic"))}

#[test]
fn native_runner_exports_a_complete_reproducible_case_and_preserves_existing_results() {
    let out=temporary("cli");
    let result=command().args(["run","coupled",out.to_str().unwrap(),"20","0.02","16","64","11"]).output().unwrap();
    assert!(result.status.success(),"{}",String::from_utf8_lossy(&result.stderr));
    let manifest=fs::read(out.join("manifest.txt")).unwrap();
    let text=String::from_utf8(manifest.clone()).unwrap();
    assert!(text.contains("source_fnv1a64="));
    assert!(text.contains("status=complete"));
    let history=fs::read_to_string(out.join("history.csv")).unwrap();
    assert_eq!(history.lines().count(),22);
    let final_row:Vec<_>=history.lines().last().unwrap().split(',').collect();
    assert!((final_row[1].parse::<f64>().unwrap()-0.4).abs()<1e-12);
    assert_eq!(fs::read_to_string(out.join("particles.csv")).unwrap().lines().count(),193);
    let repeat=command().args(["run","coupled",out.to_str().unwrap(),"20","0.02","16","64","11"]).output().unwrap();
    assert!(!repeat.status.success());
    assert_eq!(fs::read(out.join("manifest.txt")).unwrap(),manifest);
    fs::remove_dir_all(out).unwrap();
}

#[test]
fn invalid_input_does_not_create_a_result_directory() {
    let out=temporary("invalid");
    let result=command().args(["run","coupled",out.to_str().unwrap(),"20","-0.02","16","64","11"]).output().unwrap();
    assert!(!result.status.success());
    assert!(!out.exists());
    let result=command().args(["run","unknown",out.to_str().unwrap(),"20","0.02","16","64","11"]).output().unwrap();
    assert!(!result.status.success());
    assert!(!out.exists());
}
