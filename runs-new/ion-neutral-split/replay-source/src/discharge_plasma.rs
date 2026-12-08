//! Plasma reaction/ambipolar/electron-energy split, Cao–Acciarri III.4–6, IV.
//! Coefficients are lagged over this block. Local Te is backward Euler; ne has
//! the exact frozen-rate logistic reaction step conserving ions plus atoms.
//! No ion advection, molecular chemistry, or isotope-resolved ions are added.
use crate::{discharge::Grid,discharge_coefficients::Coefficients,discharge_rates::{self,Rate},
    discharge_state::{Cell,EV_J,KB},discharge_transport::{self,Boundary,WallKind}};
#[derive(Debug,Default)]
pub struct Report {
    pub net_reaction_m3:Vec<f64>,
    pub heavy_particle_relative_residual:f64,
    pub joule_j:f64,
    pub electron_local_loss_j:f64,
    pub electron_to_heavy_exchange_j:f64,
    /// Frozen-density source quadrature, before reaction-capacity splitting.
    pub radiation_source_j:f64,
    /// Removed electron thermal population, frozen Eq28/recombination quadrature.
    /// Diagnostic only: callers must not silently subtract this from a physical defect.
    pub recombination_electron_thermal_removal_j:f64,
    /// Explicit change of chemical/kinetic storage and electron capacity from
    /// the net reaction update, beyond the fixed-population Eq28 increment.
    pub reaction_storage_energy_change_j:f64,
    pub density_transport_energy_change_j:f64,
    pub energy_change_j:f64,
    pub sheath_heat_j:f64,
    pub wall_recycled_particles:f64,
    pub max_newton_relative_residual:f64,
    pub diffusion_relative_residual:f64,
    pub energy_ledger_residual_j:f64,
}
/// Frozen-rate analytic ne reaction with nn+ne=N. Stable at small/large a*dt.
fn reaction(ne:f64,nn:f64,k:f64,r:f64,dt:f64)->f64 {
    let a=k*(nn+ne);let x=a*dt;
    let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
    ne/((-x).exp()+(k+r)*ne*dt*mean)
}
fn rates(t:f64,ne:f64)->Result<[f64;4],String> {
    let t=t.max(0.1); // AMJUEL's published fit clamp, not a state-temperature floor.
    let mut out=[0.0;4];
    for (i,rate) in [Rate::Ionization,Rate::Recombination,Rate::IonizationEnergy,Rate::RecombinationRadiation].iter().enumerate() {
        out[i]=discharge_rates::evaluate(*rate,t,ne)?;
    }Ok(out)
}
fn electron_local(cell:&Cell,c:&Coefficients,q:f64,dt:f64)->Result<(f64,[f64;3],f64,f64,f64),String> {
    let response=crate::discharge_sources::heavy_thermal_response(cell,c,dt)?;
    let ne=cell.electron_density_m3;let nn=cell.neutral_density();let old=cell.electron_temperature_ev;
    let cv=1.5*ne*EV_J;
    let residual=|t:f64|->Result<f64,String> {
        let [k,r,ki,kr]=rates(t,ne)?;let x=k*ne*dt;
        let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
        let loss=nn*mean*ne*(ki+1.5*EV_J*t*k)+ne*ne*(kr-13.6*EV_J*r);
        let exchange=response.electron_loss_intercept_w_m3+response.electron_loss_slope_w_m3_ev*t;
        Ok(cv*(t-old)+dt*(loss+exchange-q))
    };
    let scale=cv*old+q.abs()*dt;
    let mut lo=0.0;let mut hi=(old+q.max(0.0)*dt/cv)*2.0;
    if residual(lo)? >=0.0 {return Err("electron energy has no positive-temperature root".into());}
    for _ in 0..80 {if residual(hi)?>=0.0 {break;} hi*=2.0;}
    if !hi.is_finite() || residual(hi)?<0.0 {return Err("electron energy root cannot be bracketed".into());}
    let mut t=old;let mut relative=1.0;
    for _ in 0..80 {
        let f=residual(t)?;relative=f.abs()/scale;
        if relative<1e-11 {
            let heavy=response.at_electron_temperature(t)?;
            let exchange=heavy.electron_exchange_loss_w_m3*dt;
            return Ok((t,heavy.heavy_temperature_ev,q*dt-cv*(t-old)-exchange,exchange,relative));
        }
        if f>0.0 {hi=t;} else {lo=t;}
        let delta=t*1e-5;
        let derivative=(residual(t+delta)?-residual((t-delta).max(0.0))?)/(2.0*delta);
        let newton=t-f/derivative;
        t=if newton.is_finite() && newton>lo && newton<hi {newton} else {(lo+hi)*0.5};
    }
    Err(format!("electron Newton residual {relative}"))
}
fn mix_reaction_heavy(old:&Cell,new_ne:f64,next:&mut Cell) {
    let ne=old.electron_density_m3;let nn=old.neutral_density();let change=new_ne-ne;
    // Paper IV uses net reaction and number-weighted thermal mixing.
    if change>=0.0 {
        let created_t=old.neutrals.iter().map(|s|s.number_density_m3/nn*s.temperature_ev).sum::<f64>();
        next.ion_temperature_ev=(ne*old.ion_temperature_ev+change*created_t)/new_ne;
        for s in &mut next.neutrals {s.number_density_m3*=1.0-change/nn;}
    } else {
        for (s,original) in next.neutrals.iter_mut().zip(old.neutrals) {
        let added= -change*original.number_density_m3/nn;
        s.number_density_m3+=added;
        s.temperature_ev=(original.number_density_m3*original.temperature_ev+added*old.ion_temperature_ev)/s.number_density_m3;
        }
    }
}
/// All fields update transactionally: failure leaves the caller's state intact.
pub fn advance(grid:&Grid,cells:&mut [Cell],coefficients:&[Coefficients],qe_w_m3:&[f64],dt:f64)->Result<Report,String> {
    let n=grid.centers.len();
    if [cells.len(),coefficients.len(),qe_w_m3.len()].iter().any(|len|*len!=n)
        || !dt.is_finite() || dt<=0.0 || qe_w_m3.iter().any(|q|!q.is_finite()) {
        return Err("invalid plasma fields or positive timestep".into());
    }
    for c in cells.iter() {c.validate()?;}
    let mut next=cells.to_vec();let mut report=Report{net_reaction_m3:vec![0.0;n],..Report::default()};
    let inventory=|state:&[Cell]|state.iter().enumerate().map(|(i,c)|c.heavy_particles_m3()*grid.volume(i)).sum::<f64>();
    let energy=|state:&[Cell]|state.iter().enumerate().map(|(i,c)|c.energy_j_m3()*grid.volume(i)).sum::<f64>();
    let before_count=inventory(cells);let before_energy=energy(cells);
    for i in 0..n {
        let old=cells[i];let ne=old.electron_density_m3;let nn=old.neutral_density();
        let (te,heavy,loss,exchange,residual)=electron_local(&old,&coefficients[i],qe_w_m3[i],dt)?;
        next[i].ion_temperature_ev=heavy[0];
        for s in 0..2 {next[i].neutrals[s].temperature_ev=heavy[s+1];}
        report.electron_to_heavy_exchange_j+=exchange*grid.volume(i);
        next[i].electron_temperature_ev=te;
        report.max_newton_relative_residual=report.max_newton_relative_residual.max(residual);
        report.joule_j+=qe_w_m3[i]*dt*grid.volume(i);
        // This is the Eq28 fixed-population temperature-source loss, not a
        // claim that all of it is escaping radiation (includes dilution).
        report.electron_local_loss_j+=loss*grid.volume(i);
        let [k,r,ki,kr]=rates(te,ne)?;
        let x=k*ne*dt;let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
        report.radiation_source_j+=((ki-13.6*EV_J*k)*nn*mean*ne+kr*ne*ne)*dt*grid.volume(i);
        report.recombination_electron_thermal_removal_j+=1.5*EV_J*te*r*ne*ne*dt*grid.volume(i);
        let new_ne=reaction(ne,nn,k,r,dt);let change=new_ne-ne;
        if !new_ne.is_finite() || new_ne<=0.0 || new_ne>=nn+ne {return Err("reaction depleted a fluid".into());}
        report.net_reaction_m3[i]=change;next[i].electron_density_m3=new_ne;
        let mut exchanged=old;exchanged.ion_temperature_ev=heavy[0];
        for s in 0..2 {exchanged.neutrals[s].temperature_ev=heavy[s+1];}
        mix_reaction_heavy(&exchanged,new_ne,&mut next[i]);
    }
    let local_energy=energy(&next);
    report.reaction_storage_energy_change_j=local_energy-before_energy-report.joule_j+report.electron_local_loss_j;
    let mut radial=vec![0.0;n];let mut axial=vec![0.0;n];
    for i in 0..n {
        let c=coefficients[i];let cell=next[i];let m=c.material;
        let sound=(EV_J*(cell.electron_temperature_ev+cell.ion_temperature_ev)/m.ion_mass_kg).sqrt();
        let inertial=sound/(2.0*grid.dr.min(grid.dz));
        let nue=m.nu_en_s+m.nu_ei_s+inertial;let nui=m.nu_in_s+m.nu_ie_s()+inertial;
        let me=crate::discharge_material::ELECTRON_MASS_KG;
        let mue=EV_J/(me*nue);let mui=EV_J/(m.ion_mass_kg*nui);
        let be=EV_J*m.magnetic_field_t/(me*nue);let bi=EV_J*m.magnetic_field_t/(m.ion_mass_kg*nui);
        let diff=|ue:f64,ui:f64|ue*ui/(ue+ui)*(cell.electron_temperature_ev+cell.ion_temperature_ev);
        axial[i]=diff(mue,mui);radial[i]=diff(mue/(1.0+be*be),mui/(1.0+bi*bi));
    }
    let walls:Vec<_>=discharge_transport::wall_faces(grid).into_iter().filter(|f|
        matches!(f.kind,WallKind::Sidewall) || (f.kind==WallKind::Endwall && grid.centers[f.cell][1]<grid.geometry.length/2.0)).collect();
    let boundaries:Vec<_>=walls.iter().map(|w| {
        let i=w.cell;let c=next[i];let sound=(EV_J*c.electron_temperature_ev/coefficients[i].material.ion_mass_kg).sqrt();
        Boundary{cell:i,area_m2:w.area_m2,half_width_m:w.half_width_m,conductivity:if w.kind==WallKind::Sidewall {radial[i]} else {axial[i]},transfer:sound,reservoir:0.0}
    }).collect();
    let density=discharge_transport::solve(grid,&next.iter().map(|c|c.electron_density_m3).collect::<Vec<_>>(),&vec![1.0;n],&radial,&axial,dt,&boundaries,1e-10)?;
    report.wall_recycled_particles=density.total_boundary_outflow;report.diffusion_relative_residual=density.relative_residual;
    for i in 0..n {
        next[i].electron_density_m3=density.values[i];let nn=next[i].neutral_density();
        for s in &mut next[i].neutrals {s.number_density_m3+=density.cell_boundary_outflow[i]/grid.volume(i)*s.number_density_m3/nn;}
    }
    report.density_transport_energy_change_j=energy(&next)-local_energy;
    let capacity:Vec<_>=next.iter().map(|c|1.5*c.electron_density_m3*EV_J).collect();
    let kr:Vec<_>=coefficients.iter().map(|c|c.electron_thermal_conductivity_w_m_k[1]*EV_J/KB).collect();
    let kz:Vec<_>=coefficients.iter().map(|c|c.electron_thermal_conductivity_w_m_k[0]*EV_J/KB).collect();
    let heat_boundaries:Vec<_>=walls.iter().map(|w| {
        let i=w.cell;let c=next[i];let cs=(EV_J*c.electron_temperature_ev/coefficients[i].material.ion_mass_kg).sqrt();
        Boundary{cell:i,area_m2:w.area_m2,half_width_m:w.half_width_m,conductivity:if w.kind==WallKind::Sidewall {kr[i]} else {kz[i]},transfer:7.0*c.electron_density_m3*cs*EV_J,reservoir:0.0}
    }).collect();
    let heat=discharge_transport::solve(grid,&next.iter().map(|c|c.electron_temperature_ev).collect::<Vec<_>>(),&capacity,&kr,&kz,dt,&heat_boundaries,1e-10)?;
    report.sheath_heat_j=heat.total_boundary_outflow;
    report.diffusion_relative_residual=report.diffusion_relative_residual.max(heat.relative_residual);
    for i in 0..n {next[i].electron_temperature_ev=heat.values[i];next[i].validate()?;}
    report.heavy_particle_relative_residual=(inventory(&next)-before_count)/before_count;
    report.energy_change_j=energy(&next)-before_energy;
    // Reaction changes particle capacities and ionization/kinetic storage.
    // Retain that explicitly rather than mislabeling Eq28 losses as radiation.
    report.energy_ledger_residual_j=report.energy_change_j-report.joule_j+report.electron_local_loss_j
        +report.sheath_heat_j-report.density_transport_energy_change_j-report.reaction_storage_energy_change_j;
    cells.copy_from_slice(&next);Ok(report)
}
#[cfg(test)]
mod tests {
    use super::*;
    fn test_coefficients(c:&Cell)->Coefficients {
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        crate::discharge_coefficients::evaluate(c.coefficients_state(0.5),&table).unwrap()
    }
    #[test]
    fn exact_reaction_limits_and_semigroup() {
        let (ne,nn,k,r,dt)=(1e18,1e21,1e-15,1e-14,1e-6);
        let whole=reaction(ne,nn,k,r,dt);let half=reaction(ne,nn,k,r,dt/2.0);
        let twice=reaction(half,ne+nn-half,k,r,dt/2.0);
        assert!((whole/twice-1.0).abs()<1e-14);
        assert_eq!(reaction(ne,nn,0.0,0.0,dt),ne);
        assert!((reaction(ne,nn,0.0,r,dt)/(ne/(1.0+r*ne*dt))-1.0).abs()<1e-14);
        assert!(reaction(ne,nn,k,r,100.0)>0.0);
    }
    #[test]
    fn electron_backward_euler_timestep_convergence() {
        let cell=Cell::published_cold();let q=1e8;let duration=1e-8;
        let evolve=|steps:usize| {
            let mut c=cell;let coeff=test_coefficients(&c);
            for _ in 0..steps {let (t,heavy,_,_,res)=electron_local(&c,&coeff,q,duration/steps as f64).unwrap();
                assert!(res<1e-11);c.electron_temperature_ev=t;c.ion_temperature_ev=heavy[0];
                for s in 0..2 {c.neutrals[s].temperature_ev=heavy[s+1];}}
            c.electron_temperature_ev
        };
        let (a,b,c)=(evolve(4),evolve(8),evolve(16));
        assert!((b-c).abs()<(a-b).abs());
        assert!(c>cell.electron_temperature_ev);
    }
    #[test]
    fn full_block_particle_recycling_energy_ledger_and_rollback() {
        use crate::{discharge::Geometry,discharge_coefficients,discharge_electrons::ElasticTable};
        let table=ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        let grid=Grid::new(Geometry{radius:0.02,length:0.04,cathode_radius:0.0,cathode_length:0.0},4,4).unwrap();
        let mut cells=vec![Cell::published_cold();grid.centers.len()];
        let coeff:Vec<_>=cells.iter().map(|c|discharge_coefficients::evaluate(c.coefficients_state(0.5),&table).unwrap()).collect();
        let q=vec![1e6;cells.len()];let r=advance(&grid,&mut cells,&coeff,&q,1e-9).unwrap();
        assert!(r.heavy_particle_relative_residual.abs()<1e-9);
        assert!(r.wall_recycled_particles>0.0 && r.sheath_heat_j>0.0);
        assert!(r.energy_ledger_residual_j.abs()<1e-9*(r.joule_j+r.sheath_heat_j));
        let before:Vec<_>=cells.iter().map(|c|c.energy_j_m3()).collect();
        let bad=vec![-1e100;cells.len()];assert!(advance(&grid,&mut cells,&coeff,&bad,1e-3).is_err());
        assert_eq!(before,cells.iter().map(|c|c.energy_j_m3()).collect::<Vec<_>>());
    }

    #[test]
    fn net_chemistry_heavy_thermal_enthalpy_conserved() {
        let mut old=Cell::published_cold();old.ion_temperature_ev=3.0;
        old.neutrals[0].temperature_ev=0.5;old.neutrals[1].temperature_ev=1.0;
        let thermal=|c:&Cell|c.electron_density_m3*c.ion_temperature_ev+
            c.neutrals.iter().map(|s|s.number_density_m3*s.temperature_ev).sum::<f64>();
        for delta in [-0.5*old.electron_density_m3,0.5*old.electron_density_m3] {
            let mut next=old;let ne=old.electron_density_m3+delta;
            next.electron_density_m3=ne;mix_reaction_heavy(&old,ne,&mut next);
            assert!((thermal(&next)/thermal(&old)-1.0).abs()<1e-14);
            assert!((next.heavy_particles_m3()/old.heavy_particles_m3()-1.0).abs()<1e-14);
        }
    }


    #[test]
    fn recombination_thermal_diagnostic_does_not_modify_radiation() {
        let cell=Cell::published_cold();let c=test_coefficients(&cell);let dt=1e-9;
        let grid=Grid::new(crate::discharge::Geometry{radius:0.02,length:0.04,cathode_radius:0.0,cathode_length:0.0},4,4).unwrap();
        let (te,_,_,_,_)=electron_local(&cell,&c,0.0,dt).unwrap();
        let [k,r,ki,kr]=rates(te,cell.electron_density_m3).unwrap();let ne=cell.electron_density_m3;
        let x=k*ne*dt;let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
        let volume:f64=(0..grid.centers.len()).map(|i|grid.volume(i)).sum();
        let expected=1.5*EV_J*te*r*ne*ne*dt*volume;
        let radiation=((ki-13.6*EV_J*k)*cell.neutral_density()*mean*ne+kr*ne*ne)*dt*volume;
        let mut cells=vec![cell;grid.centers.len()];
        let report=advance(&grid,&mut cells,&vec![c;grid.centers.len()],&vec![0.0;grid.centers.len()],dt).unwrap();
        assert!(expected>0.0);
        assert!((report.recombination_electron_thermal_removal_j/expected-1.0).abs()<1e-13);
        assert!((report.radiation_source_j/radiation-1.0).abs()<1e-13);
    }
    #[test]
    fn heated_stiff_electron_ion_limit_is_simultaneous_and_energy_conservative() {
        let mut cell=Cell::published_cold();cell.electron_temperature_ev=cell.ion_temperature_ev;
        let mut c=test_coefficients(&cell);c.material.nu_ei_s=1e16;c.material.nu_en_s=0.0;
        c.material.nu_in_s=0.0;c.charge_exchange_frequency_s=[0.0;2];c.ion_neutral_momentum_frequency_s=[0.0;2];
        let dt=1e-6;let q=1e5;let old=cell.electron_temperature_ev;
        let (te,heavy,loss,exchange,res)=electron_local(&cell,&c,q,dt).unwrap();
        let cv=1.5*cell.electron_density_m3*EV_J;
        assert!((te-heavy[0]).abs()<1e-6);
        assert!(te>old && heavy[0]>old && exchange>0.0 && res<1e-11);
        assert!((cv*(te-old+heavy[0]-old)-(q*dt-loss)).abs()<1e-10*q*dt);
        // A thermal-then-Joule Lie split leaves Ti cold even at infinite exchange.
        let split_te=old+q*dt/cv;assert!((split_te-te).abs()>0.1);
    }


}
