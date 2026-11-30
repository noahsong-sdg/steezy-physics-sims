//! Fixed-bath reaction-energy ledger, not a solved electron-temperature model.
#[allow(dead_code)]
#[path = "lithium_balance.rs"]
mod balance;
#[allow(dead_code)]
#[path = "lithium_transient.rs"]
mod transient;
const EV_J: f64 = 1.602176634e-19;
const IONIZATION_EV: [f64; 3] = [5.391714996, 75.6400970, 122.45435913];

fn potential(f: [f64;4]) -> f64 {
    let mut sum = 0.0;
    let mut accumulated = 0.0;
    for z in 1..4 { accumulated += IONIZATION_EV[z-1]*EV_J; sum += accumulated*f[z]; }
    sum
}

fn ledger(initial: [f64;4], ion: [f64;3], rec: [f64;3], line: [f64;3], recomb_power: [f64;3], duration: f64, steps: usize) -> Result<[f64;5], String> {
    if steps == 0 || line.iter().chain(&recomb_power).any(|x| !x.is_finite() || *x<0.0) {
        return Err("Use nonnegative finite radiation powers and a positive step count.".into());
    }
    let dt = duration/steps as f64;
    let mut f = initial;
    let (mut excitation, mut recombination, mut transfer, mut gross) = (0.0, 0.0, 0.0, 0.0);
    for _ in 0..steps {
        f = transient::step(f,ion,rec,dt)?;
        for z in 0..3 {
            excitation += dt*line[z]*f[z];
            recombination += dt*recomb_power[z]*f[z+1];
            let change = dt*IONIZATION_EV[z]*EV_J*(ion[z]*f[z]-rec[z]*f[z+1]);
            transfer += change;
            gross += change.abs();
        }
    }
    let delta = potential(f)-potential(initial);
    let full = IONIZATION_EV.iter().sum::<f64>()*EV_J;
    let residual = (delta-transfer).abs()/(gross+full);
    let result = [excitation, recombination, delta, excitation+recombination+transfer, residual];
    if result.iter().any(|x| !x.is_finite()) { return Err("Nonfinite energy ledger.".into()); }
    Ok(result)
}

fn main() -> Result<(), String> {
    let paths: Vec<_> = std::env::args().skip(1).collect();
    if paths.len()!=4 { return Err("Supply hash-verified ACD, SCD, PLT, and PRB files in that order.".into()); }
    let text = paths.iter().map(std::fs::read_to_string).collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string())?;
    let tables = [balance::parse(&text[0])?,balance::parse(&text[1])?,balance::parse_line_power(&text[2])?,balance::parse(&text[3])?];
    if tables.iter().any(|t|t.density_log_cm3!=tables[0].density_log_cm3 || t.temperature_log_ev!=tables[0].temperature_log_ev) {
        return Err("Reaction and power grids differ.".into());
    }
    println!("temperature_index,density_index,initial_charge,scaled_duration,steps,excitation_j_per_li,recombination_j_per_li,potential_change_j_per_li,bath_energy_j_per_li,ledger_residual");
    for it in 0..tables[0].temperature_log_ev.len() {
        for (id,density) in tables[0].density_log_cm3.iter().enumerate() {
            let index = it*tables[0].density_log_cm3.len()+id;
            let values: [[f64;3];4] = std::array::from_fn(|k|std::array::from_fn(|z|10f64.powf(density+tables[k].coefficient_log10[z][index])));
            let [rec,ion,line,power] = values;
            let exit = [ion[0],rec[0]+ion[1],rec[1]+ion[2],rec[2]].into_iter().fold(0.0,f64::max);
            if !exit.is_finite() || exit<=0.0 { return Err("Invalid reaction scale.".into()); }
            for charge in [0,3] {
                let mut initial = [0.0;4]; initial[charge]=1.0;
                for scaled in [0.1,1.0,10.0] {
                    for steps in [512,1024,2048] {
                        let e = ledger(initial,ion,rec,line,power,scaled/exit,steps)?;
                        println!("{it},{id},{charge},{scaled},{steps},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e}",e[0],e[1],e[2],e[3],e[4]);
                    }
                }
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn constant_and_zero_radiation_preserve_units() {
        let e=ledger([1.0,0.0,0.0,0.0],[0.0;3],[0.0;3],[2.0,0.0,0.0],[0.0;3],3.0,32).unwrap();
        assert_eq!(e,[6.0,0.0,0.0,6.0,0.0]);
        assert_eq!(ledger([1.0,0.0,0.0,0.0],[0.0;3],[0.0;3],[0.0;3],[0.0;3],3.0,32).unwrap(),[0.0;5]);
    }
    #[test]
    fn recombination_releases_and_ionization_stores_potential_energy() {
        let ion=ledger([1.0,0.0,0.0,0.0],[1.0,0.0,0.0],[0.0;3],[0.0;3],[0.0;3],1.0,256).unwrap();
        let rec=ledger([0.0,1.0,0.0,0.0],[0.0;3],[1.0,0.0,0.0],[0.0;3],[0.0;3],1.0,256).unwrap();
        assert!(ion[3]>0.0 && rec[3]<0.0);
        assert!((ion[3]+rec[3]).abs()<1e-30);
        assert!(ion[4]<1e-12 && rec[4]<1e-12);
    }
    #[test]
    fn invalid_power_and_step_counts_fail() {
        assert!(ledger([1.0,0.0,0.0,0.0],[0.0;3],[0.0;3],[-1.0;3],[0.0;3],1.0,1).is_err());
        assert!(ledger([1.0,0.0,0.0,0.0],[0.0;3],[0.0;3],[0.0;3],[0.0;3],1.0,0).is_err());
    }
}
