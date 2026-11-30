//! Fixed-electron-condition reaction reference. No electrical or energy closure.
#[allow(dead_code)]
#[path = "lithium_balance.rs"]
mod balance;

/// Backward Euler for adjacent charge transitions; rates use s^-1.
pub(crate) fn step(f: [f64; 4], ion: [f64; 3], rec: [f64; 3], dt: f64) -> Result<[f64; 4], String> {
    if !dt.is_finite() || dt <= 0.0 || f.iter().chain(&ion).chain(&rec).any(|x| !x.is_finite() || *x < 0.0) {
        return Err("Use positive finite step duration and finite nonnegative populations and rates.".into());
    }
    let mut diagonal = [1.0; 4];
    let mut lower = [0.0; 4];
    let mut upper = [0.0; 4];
    for z in 0..3 {
        let up = dt * ion[z];
        let down = dt * rec[z];
        diagonal[z] += up;
        diagonal[z+1] += down;
        lower[z+1] = -up;
        upper[z] = -down;
    }
    let mut rhs = f;
    for z in 1..4 {
        let factor = lower[z] / diagonal[z-1];
        diagonal[z] -= factor * upper[z-1];
        rhs[z] -= factor * rhs[z-1];
    }
    let mut result = [0.0; 4];
    for z in (0..4).rev() {
        if !diagonal[z].is_finite() || diagonal[z] <= 0.0 { return Err("Invalid reaction matrix pivot.".into()); }
        result[z] = (rhs[z] - if z < 3 { upper[z]*result[z+1] } else { 0.0 }) / diagonal[z];
    }
    if result.iter().any(|x| !x.is_finite() || *x < 0.0) { return Err("Invalid reaction population.".into()); }
    Ok(result)
}

fn evolve(initial: [f64;4], ion: [f64;3], rec: [f64;3], duration: f64, steps: usize) -> Result<([f64;4], f64), String> {
    if steps == 0 { return Err("Use at least one reaction step.".into()); }
    let inventory: f64 = initial.iter().sum();
    if !inventory.is_finite() || inventory <= 0.0 { return Err("Use finite positive initial inventory.".into()); }
    let mut f = initial;
    let mut residual: f64 = 0.0;
    for _ in 0..steps {
        f = step(f, ion, rec, duration/steps as f64)?;
        residual = residual.max((f.iter().sum::<f64>()/inventory-1.0).abs());
    }
    Ok((f, residual))
}

fn main() -> Result<(), String> {
    let paths: Vec<_> = std::env::args().skip(1).collect();
    if paths.len() != 2 { return Err("Supply hash-verified local ACD then SCD lithium files.".into()); }
    let read = |path: &str| balance::parse(&std::fs::read_to_string(path).map_err(|e| e.to_string())?);
    let acd = read(&paths[0])?;
    let scd = read(&paths[1])?;
    if acd.density_log_cm3 != scd.density_log_cm3 || acd.temperature_log_ev != scd.temperature_log_ev {
        return Err("ACD and SCD grids differ.".into());
    }
    println!("temperature_index,density_index,initial_charge,scaled_duration,duration_s,steps,f_neutral,f_plus1,f_plus2,f_plus3,max_inventory_residual");
    for it in 0..acd.temperature_log_ev.len() {
        for (id, density) in acd.density_log_cm3.iter().enumerate() {
            let index = it*acd.density_log_cm3.len()+id;
            let ion: [f64;3] = std::array::from_fn(|z| 10f64.powf(density+scd.coefficient_log10[z][index]));
            let rec: [f64;3] = std::array::from_fn(|z| 10f64.powf(density+acd.coefficient_log10[z][index]));
            let exit = [ion[0], rec[0]+ion[1], rec[1]+ion[2], rec[2]].into_iter().fold(0.0, f64::max);
            if !exit.is_finite() || exit <= 0.0 { return Err("Invalid outgoing reaction scale.".into()); }
            for initial_charge in [0, 3] {
                let mut initial = [0.0;4]; initial[initial_charge] = 1.0;
                for scaled in [0.1, 1.0, 10.0] {
                    let duration = scaled/exit;
                    for steps in [256,512,1024] {
                        let (f,residual) = evolve(initial,ion,rec,duration,steps)?;
                        println!("{it},{id},{initial_charge},{scaled},{duration:.12e},{steps},{:.12e},{:.12e},{:.12e},{:.12e},{residual:.12e}",f[0],f[1],f[2],f[3]);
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
    fn no_reactions_preserve_inventory_without_normalization() {
        let initial = [2.0,3.0,4.0,5.0];
        assert_eq!(step(initial,[0.0;3],[0.0;3],1e10).unwrap(),initial);
    }
    #[test]
    fn two_state_relaxation_converges_to_the_analytic_solution() {
        let exact = 2.0/3.0 + (-3.0_f64).exp()/3.0;
        let mut last = f64::INFINITY;
        for n in [64,128,256,512] {
            let (f,residual) = evolve([1.0,0.0,0.0,0.0],[1.0,0.0,0.0],[2.0,0.0,0.0],1.0,n).unwrap();
            let error = (f[0]-exact).abs();
            assert!(error < last); last=error;
            assert!(residual < 1e-12);
        }
        assert!(last<2e-4);
    }
    #[test]
    fn unequal_rate_equilibrium_is_preserved() {
        let initial = [1.0/1111.0,10.0/1111.0,100.0/1111.0,1000.0/1111.0];
        let (f,residual) = evolve(initial,[10.0;3],[1.0;3],10.0,1024).unwrap();
        assert!(residual<1e-12);
        for z in 0..4 { assert!((f[z]-initial[z]).abs()<1e-12); }
    }
    #[test]
    fn invalid_states_rates_and_steps_fail() {
        assert!(step([1.0,0.0,0.0,0.0],[-1.0;3],[0.0;3],1.0).is_err());
        assert!(step([1.0,0.0,0.0,0.0],[1.0;3],[0.0;3],0.0).is_err());
        assert!(step([1.0,0.0,0.0,0.0],[f64::MAX;3],[1.0;3],2.0).is_err());
        assert!(evolve([1.0,0.0,0.0,0.0],[1.0;3],[1.0;3],1.0,0).is_err());
    }
}
