//! Uniform lithium energy pilot. No walls, flow, or electrical closure.
#[allow(dead_code)]
#[path = "lithium_balance.rs"]
pub(crate) mod balance;
#[allow(dead_code)]
#[path = "lithium_transient.rs"]
pub(crate) mod transient;
const EV_J: f64 = 1.602176634e-19;
pub(crate) const ION: [f64;3] = [5.391714996,75.6400970,122.45435913];
pub(crate) const NUCLEI_CM3: f64 = 10.0/(1.380649e-23*500.0*0.99)*1e-6;

fn bracket(grid: &[f64], x: f64) -> Result<(usize,f64),String> {
    if !x.is_finite() || x<grid[0] || x>grid[grid.len()-1] { return Err("State is outside the supplied atomic-data domain.".into()); }
    let upper = grid.partition_point(|v|*v<=x).clamp(1,grid.len()-1);
    let lower = upper-1;
    Ok((lower,(x-grid[lower])/(grid[upper]-grid[lower])))
}

fn sample(table: &balance::Table, density_cm3: f64, temperature_ev: f64) -> Result<[f64;3],String> {
    if density_cm3<=0.0 || temperature_ev<=0.0 { return Err("Use positive electron density and temperature.".into()); }
    let (id,nd) = bracket(&table.density_log_cm3,density_cm3.log10())?;
    let (it,tt) = bracket(&table.temperature_log_ev,temperature_ev.log10())?;
    let width=table.density_log_cm3.len();
    let values=std::array::from_fn(|z| {
        let q=&table.coefficient_log10[z];
        let low=q[it*width+id]*(1.0-nd)+q[it*width+id+1]*nd;
        let high=q[(it+1)*width+id]*(1.0-nd)+q[(it+1)*width+id+1]*nd;
        10f64.powf(low*(1.0-tt)+high*tt)
    });
    if values.iter().any(|x|!x.is_finite() || *x<=0.0) { return Err("Interpolated coefficient is outside the representable domain.".into()); }
    Ok(values)
}

pub(crate) fn mean_charge(f: [f64;4]) -> f64 { f[1]+2.0*f[2]+3.0*f[3] }
pub(crate) fn potential(f: [f64;4]) -> f64 { ION[0]*f[1]+(ION[0]+ION[1])*f[2]+ION.iter().sum::<f64>()*f[3] }
pub(crate) fn temperature(f: [f64;4], energy: f64) -> Result<f64,String> {
    let value=(energy-potential(f))/(1.5*mean_charge(f));
    if !value.is_finite() || value<=0.0 { return Err("Electron thermal energy must remain positive.".into()); }
    Ok(value)
}

pub(crate) fn coefficients(tables: &[balance::Table;4], f: [f64;4], energy: f64) -> Result<[[f64;3];4],String> {
    let density=NUCLEI_CM3*mean_charge(f);
    let t=temperature(f,energy)?;
    let mut values=[[0.0;3];4];
    for k in 0..4 {
        values[k]=sample(&tables[k],density,t)?.map(|v|v*density/if k>=2 {EV_J} else {1.0});
    }
    Ok(values)
}
pub(crate) fn radiation(f: [f64;4], c: [[f64;3];4]) -> f64 { (0..3).map(|z|c[2][z]*f[z]+c[3][z]*f[z+1]).sum() }

pub(crate) fn run(tables: &[balance::Table;4], initial: [f64;4], initial_t: f64, heat: f64, duration: f64, steps: usize) -> Result<([f64;4],f64,f64,f64,f64),String> {
    if steps==0 || !heat.is_finite() || heat<0.0 { return Err("Use a positive step count and finite nonnegative heating.".into()); }
    let initial_energy=potential(initial)+1.5*mean_charge(initial)*initial_t;
    let mut energy=initial_energy;
    let mut f=initial;
    let mut emitted=0.0;
    let (mut inventory_residual,mut energy_residual)=(0.0_f64,0.0_f64);
    let dt=duration/steps as f64;
    for i in 0..steps {
        let c=coefficients(tables,f,energy)?;
        f=transient::step(f,c[1],c[0],dt)?;
        let loss=dt*radiation(f,c);
        emitted+=loss;
        energy+=heat*dt-loss;
        coefficients(tables,f,energy)?;
        inventory_residual=inventory_residual.max((f.iter().sum::<f64>()-1.0).abs());
        let supplied=heat*dt*(i+1) as f64;
        energy_residual=energy_residual.max((energy+emitted-initial_energy-supplied).abs()/(initial_energy+supplied+emitted));
    }
    Ok((f,temperature(f,energy)?,emitted,inventory_residual,energy_residual))
}

fn main() -> Result<(),String> {
    let paths:Vec<_>=std::env::args().skip(1).collect();
    if paths.len()!=4 { return Err("Supply hash-verified ACD, SCD, PLT, and PRB files.".into()); }
    let text=paths.iter().map(std::fs::read_to_string).collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string())?;
    let tables=[balance::parse(&text[0])?,balance::parse(&text[1])?,balance::parse_line_power(&text[2])?,balance::parse(&text[3])?];
    if tables.iter().any(|t|t.density_log_cm3!=tables[0].density_log_cm3 || t.temperature_log_ev!=tables[0].temperature_log_ev) { return Err("Atomic-data grids differ.".into()); }
    println!("initial_temperature_ev,initial_ion_fraction,heat_factor,scaled_duration,duration_s,heat_ev_per_li_s,steps,temperature_ev,electron_density_m3,f_neutral,f_plus1,f_plus2,f_plus3,radiated_ev_per_li,max_inventory_residual,max_energy_residual");
    for initial_t in [1.0,5.0,20.0] {
        for fraction in [0.01,0.1] {
            let initial=[1.0-fraction,fraction,0.0,0.0];
            let thermal=1.5*fraction*initial_t;
            let c=coefficients(&tables,initial,potential(initial)+thermal)?;
            let loss=radiation(initial,c);
            let flux:[f64;3]=std::array::from_fn(|z|c[1][z]*initial[z]-c[0][z]*initial[z+1]);
            let potential_power:f64=(0..3).map(|z|ION[z]*flux[z]).sum();
            let scale=thermal/(loss+potential_power.abs()+1.5*initial_t*flux.iter().sum::<f64>().abs());
            for heat_factor in [0.0,1.0,2.0] {
                for scaled in [0.1,0.5,1.0] {
                    for steps in [512,1024,2048] {
                        let (f,t,emitted,inventory,energy)=run(&tables,initial,initial_t,heat_factor*loss,scaled*scale,steps)?;
                        println!("{initial_t},{fraction},{heat_factor},{scaled},{:.12e},{:.12e},{steps},{t:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{:.12e},{emitted:.12e},{inventory:.12e},{energy:.12e}",scaled*scale,heat_factor*loss,NUCLEI_CM3*mean_charge(f)*1e6,f[0],f[1],f[2],f[3]);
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
    fn table()->balance::Table {
        balance::Table {density_log_cm3:vec![8.0,10.0],temperature_log_ev:vec![0.0,2.0],coefficient_log10:std::array::from_fn(|_|vec![-10.0,-8.0,-6.0,-4.0])}
    }
    #[test]
    fn logarithmic_interpolation_matches_nodes_and_cell_polynomial() {
        let data=table();
        for (n,t,expected) in [(1e8,1.0,1e-10),(1e10,100.0,1e-4),(1e10,1.0,1e-8),(1e8,100.0,1e-6),(1e9,10.0,1e-7),(1e9,1.0,1e-9)] {
            for actual in sample(&data,n,t).unwrap() {assert!((actual/expected-1.0).abs()<1e-12);}
        }
    }
    #[test]
    fn out_of_domain_states_are_rejected_without_clamping() {
        for (n,t) in [(1e7,1.0),(1e11,1.0),(1e9,0.5),(1e9,101.0),(f64::NAN,1.0),(1e9,0.0)] {
            assert!(sample(&table(),n,t).is_err());
        }
    }
    #[test]
    fn charge_and_thermal_energy_include_new_electrons() {
        let f=[0.9,0.1,0.0,0.0];
        assert!((temperature(f,potential(f)+1.5*0.1*5.0).unwrap()-5.0).abs()<1e-14);
        assert!(temperature(f,potential(f)-1.0).is_err());
        assert_eq!(mean_charge([0.0,0.0,0.0,1.0]),3.0);
    }
}
