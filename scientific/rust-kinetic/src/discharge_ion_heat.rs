//! Adiabatic anisotropic ion conduction, Cao–Acciarri Eq29.
//! https://arxiv.org/html/2611.37058v1#S3.SS6
//! nu_ii uses the Braginskii transport collision-time convention:
//! tau_i=12*pi^(3/2)*eps0^2*sqrt(mi)*(e*Ti)^1.5/(ne*e^4*lnLambda).
//! This convention is explicit because the paper names Spitzer nu_ii without
//! specifying its prefactor; other scattering-time conventions differ by sqrt2.
//! https://farside.ph.utexas.edu/teaching/plasma/Plasma/node53.html Eq4.90.
use crate::{discharge::Grid,discharge_coefficients::Coefficients,
    discharge_state::{Cell,EV_J,KB},discharge_transport};
const EPS0:f64=8.8541878188e-12;
#[derive(Clone,Copy,Debug)]
pub struct ThermalCoefficients {
    pub ion_ion_frequency_s:f64,
    /// [parallel, perpendicular], W/(m K), not W/(m eV).
    pub conductivity_w_m_k:[f64;2],
}
#[derive(Debug,Default)]
pub struct Report {
    pub energy_change_j:f64,
    pub relative_energy_residual:f64,
    pub diffusion_relative_residual:f64,
    pub iterations:usize,
    pub max_ion_ion_frequency_s:f64,
}
pub fn coefficients(cell:&Cell,c:&Coefficients)->Result<ThermalCoefficients,String> {
    cell.validate()?;
    let ne=cell.electron_density_m3;let mi=cell.ion_mass();let ti=cell.ion_temperature_ev;
    let logarithm=c.coulomb_logarithm;
    let nui=c.material.nu_in_s+c.material.nu_ie_s();
    if !logarithm.is_finite() || logarithm<=0.0 || !nui.is_finite() || nui<=0.0
        || !c.material.magnetic_field_t.is_finite() {return Err("invalid ion transport collision state".into());}
    let nu_ii=ne*EV_J.powi(4)*logarithm/(12.0*std::f64::consts::PI.powf(1.5)
        *EPS0.powi(2)*mi.sqrt()*(EV_J*ti).powf(1.5));
    let parallel=ne*KB*EV_J*ti/(mi*(nui+nu_ii));
    // Paper beta_i uses momentum-loss frequency, not nu_i+nu_ii.
    let beta=EV_J*c.material.magnetic_field_t/(mi*nui);
    let perpendicular=parallel/(1.0+beta*beta);
    if [nu_ii,parallel,perpendicular].iter().any(|x|!x.is_finite() || *x<0.0) {
        return Err("unrepresentable ion thermal coefficients".into());
    }
    Ok(ThermalCoefficients{ion_ion_frequency_s:nu_ii,conductivity_w_m_k:[parallel,perpendicular]})
}
fn transport(grid:&Grid,cells:&mut[Cell],thermal:&[ThermalCoefficients],dt:f64)->Result<Report,String> {
    let n=grid.centers.len();
    if cells.len()!=n || thermal.len()!=n || !dt.is_finite() || dt<0.0 {
        return Err("invalid ion conduction fields/timestep".into());
    }
    for cell in cells.iter(){cell.validate()?;}
    let capacity:Vec<_>=cells.iter().map(|c|1.5*c.electron_density_m3*EV_J).collect();
    let initial:Vec<_>=cells.iter().map(|c|c.ion_temperature_ev).collect();
    let radial:Vec<_>=thermal.iter().map(|c|c.conductivity_w_m_k[1]*EV_J/KB).collect();
    let axial:Vec<_>=thermal.iter().map(|c|c.conductivity_w_m_k[0]*EV_J/KB).collect();
    let result=discharge_transport::solve(grid,&initial,&capacity,&radial,&axial,dt,&[],1e-11)?;
    if result.values.iter().any(|t|!t.is_finite() || *t<=0.0) {return Err("nonpositive ion conduction temperature".into());}
    let before:f64=(0..n).map(|i|capacity[i]*initial[i]*grid.volume(i)).sum();
    let change:f64=(0..n).map(|i|capacity[i]*(result.values[i]-initial[i])*grid.volume(i)).sum();
    for (cell,t) in cells.iter_mut().zip(result.values){cell.ion_temperature_ev=t;}
    Ok(Report{energy_change_j:change,relative_energy_residual:change/before,
        diffusion_relative_residual:result.relative_residual,iterations:result.iterations,
        max_ion_ion_frequency_s:thermal.iter().map(|c|c.ion_ion_frequency_s).fold(0.0,f64::max)})
}
/// Freeze kappa at this block's input state, then solve backward Euler.
/// Every boundary is adiabatic, including electrodes and the symmetry plane.
/// On failure cells remain unchanged. Repeat with smaller dt to assess splitting.
pub fn advance(grid:&Grid,cells:&mut[Cell],collision:&[Coefficients],dt:f64)->Result<Report,String> {
    if collision.len()!=cells.len(){return Err("ion collision field size mismatch".into());}
    let thermal=cells.iter().zip(collision).map(|(cell,c)|coefficients(cell,c)).collect::<Result<Vec<_>,_>>()?;
    transport(grid,cells,&thermal,dt)
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::{discharge::Geometry,discharge_coefficients,discharge_electrons::ElasticTable};
    fn collision(cell:&Cell,b:f64)->Coefficients {
        let table=ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        discharge_coefficients::evaluate(cell.coefficients_state(b),&table).unwrap()
    }
    #[test]
    fn source_frequency_and_magnetic_convention() {
        let mut cell=Cell::published_cold();cell.ion_temperature_ev=cell.electron_temperature_ev;
        let c=collision(&cell,0.0);let k=coefficients(&cell,&c).unwrap();
        let me=crate::discharge_material::ELECTRON_MASS_KG;
        let expected=c.material.nu_ei_s*(me/cell.ion_mass()).sqrt()/2.0_f64.sqrt();
        assert!((k.ion_ion_frequency_s/expected-1.0).abs()<1e-14);
        assert_eq!(k.conductivity_w_m_k[0],k.conductivity_w_m_k[1]);
        let c=collision(&cell,0.5);let k=coefficients(&cell,&c).unwrap();
        let beta=EV_J*0.5/(cell.ion_mass()*(c.material.nu_in_s+c.material.nu_ie_s()));
        assert!((k.conductivity_w_m_k[1]/k.conductivity_w_m_k[0]-1.0/(1.0+beta*beta)).abs()<1e-14);
    }
    #[test]
    fn cosine_mode_matches_discrete_backward_euler_and_conserves_energy() {
        let grid=Grid::new(Geometry{radius:0.02,length:0.04,cathode_radius:0.0,cathode_length:0.0},4,16).unwrap();
        let background=Cell::published_cold();let c=collision(&background,0.0);let k=coefficients(&background,&c).unwrap();
        let mut cells=vec![background;grid.centers.len()];
        for (i,cell) in cells.iter_mut().enumerate(){cell.ion_temperature_ev*=1.0+0.1*(std::f64::consts::PI*grid.centers[i][1]/grid.geometry.length).cos();}
        let cv=1.5*background.electron_density_m3*EV_J;
        let diffusivity=k.conductivity_w_m_k[0]*EV_J/KB/cv;
        let eigenvalue=4.0*(std::f64::consts::PI/(2.0*grid.nz as f64)).sin().powi(2)/grid.dz.powi(2);
        let dt=0.5/(diffusivity*eigenvalue);
        let r=transport(&grid,&mut cells,&vec![k;grid.centers.len()],dt).unwrap();
        for (i,cell) in cells.iter().enumerate(){let exact=background.ion_temperature_ev*(1.0+0.1*(std::f64::consts::PI*grid.centers[i][1]/grid.geometry.length).cos()/1.5);
            assert!((cell.ion_temperature_ev/exact-1.0).abs()<1e-9);}
        assert!(r.relative_energy_residual.abs()<1e-11);
    }
    #[test]
    fn nonlinear_state_conduction_preserves_total_energy() {
        let grid=Grid::new(Geometry::PUBLISHED,72,34).unwrap();let mut cells=vec![Cell::published_cold();grid.centers.len()];
        for (i,cell) in cells.iter_mut().enumerate(){cell.ion_temperature_ev*=1.0+0.2*grid.centers[i][0]/grid.geometry.radius;}
        let c:Vec<_>=cells.iter().map(|cell|collision(cell,0.5)).collect();
        let report=advance(&grid,&mut cells,&c,1e-7).unwrap();assert!(report.relative_energy_residual.abs()<1e-10);
    }
}
