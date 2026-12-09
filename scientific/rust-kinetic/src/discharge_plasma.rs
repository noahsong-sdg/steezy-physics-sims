//! Plasma reaction/ambipolar/electron-energy split, Cao–Acciarri III.4–6, IV.
//! Coefficients are lagged over this block. Local Te is backward Euler; ne has
//! the exact frozen-rate logistic reaction step conserving ions plus atoms.
//! Charged H/D counts are explicit on the new conservative path; they share
//! one ion velocity and temperature. Molecular chemistry remains absent.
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
    /// Signed impulse on gas from constraining newly formed ions to zero r/z velocity.
    /// Ordered radial, axial; this closure does not conserve full vector momentum.
    pub reaction_constraint_impulse_kg_m_s:[f64;2],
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
/// Conservative chemistry closure for the new coupled thermal path only.
/// Rates and radiation retain the AMJUEL endpoint-temperature quadrature;
/// population storage instead uses the exact net reaction applied below.
#[derive(Debug, Clone, Copy)]
pub struct ChemistrySource {
    pub electron_loss_w_m3: f64,
    pub radiation_w_m3: f64,
    pub net_reaction_m3: f64,
    pub storage_change_j_m3: f64,
    /// Signed gas impulse density [radial, axial] from the projected-ion closure.
    pub constraint_impulse_kg_m2_s: [f64;2],
}
/// Species-specific net conversion from the analytic frozen-rate solution.
/// Ions share velocity/temperature but retain their explicit isotope counts.
/// Ionization projects r/z momentum onto the constrained ion fluid; its kinetic
/// energy thermalizes. Recombination transfers each ion isotope to that neutral.
fn mix_reaction_conservative(old:&Cell,new_ions:[f64;2])->(Cell,[f64;2]) {
    let old_ions=old.ion_densities();let new_ne=new_ions.iter().sum::<f64>();
    let changes:[f64;2]=std::array::from_fn(|s|new_ions[s]-old_ions[s]);
    let masses=crate::discharge_state::MASSES;
    let mut next=*old;next.electron_density_m3=new_ne;next.ion_h_fraction=new_ions[0]/new_ne;
    let removed:f64=changes.iter().map(|d|(-d).max(0.0)).sum();
    let retained_mass:f64=(0..2).map(|s|masses[s]*(old_ions[s]-(-changes[s]).max(0.0))).sum();
    let mut momentum=retained_mass*old.ion_azimuthal_velocity_m_s;
    let mut ion_energy=1.5*EV_J*(old.electron_density_m3-removed)*old.ion_temperature_ev
        +0.5*retained_mass*old.ion_azimuthal_velocity_m_s.powi(2);
    let mut impulse=[0.0;2];
    for s in 0..2 {
        let original=old.neutrals[s];let change=changes[s];
        let neutral=&mut next.neutrals[s];neutral.number_density_m3=original.number_density_m3-change;
        if change>=0.0 {
            momentum+=change*masses[s]*original.velocity_m_s[1];
            ion_energy+=change*(1.5*EV_J*original.temperature_ev
                +0.5*masses[s]*original.velocity_m_s.iter().map(|v|v*v).sum::<f64>());
            for (k,axis) in [0,2].into_iter().enumerate() {impulse[k]-=change*masses[s]*original.velocity_m_s[axis];}
        } else {
            let added=-change;let donor=[0.0,old.ion_azimuthal_velocity_m_s,0.0];
            neutral.velocity_m_s=std::array::from_fn(|k|(original.number_density_m3*original.velocity_m_s[k]+added*donor[k])/neutral.number_density_m3);
            let mixing=0.5*masses[s]*original.number_density_m3*(added/neutral.number_density_m3)
                *(0..3).map(|k|(original.velocity_m_s[k]-donor[k]).powi(2)).sum::<f64>();
            neutral.temperature_ev=(original.number_density_m3*original.temperature_ev+added*old.ion_temperature_ev+mixing/(1.5*EV_J))/neutral.number_density_m3;
        }
    }
    let ion_mass=new_ne*next.ion_mass();
    next.ion_azimuthal_velocity_m_s=momentum/ion_mass;
    next.ion_temperature_ev=(ion_energy-0.5*ion_mass*next.ion_azimuthal_velocity_m_s.powi(2))/(1.5*EV_J*new_ne);
    (next,impulse)
}
/// Integral exp[-a(t-s)] exp[-b s] ds, stable when the rates coincide.
fn decay_convolution(a:f64,b:f64,dt:f64)->f64 {
    let low=a.min(b);let delta=(a-b).abs();
    (-low*dt).exp()*if delta==0.0 {dt} else {-(-delta*dt).exp_m1()/delta}
}
/// Frozen balanced ionization/recombination swaps. The net-conversion map
/// alone misses this exchange at chemical equilibrium. Each pair conserves
/// angular momentum and heavy total energy, including drift thermalization.
/// Sequential isotope pairs and the net map are first-order Lie splitting;
/// neither this map nor the analytic population map makes finite steps exact.
fn balanced_turnover(old:&Cell,next:&mut Cell,k:f64,r:f64,dt:f64)->[f64;2] {
    let ions=old.ion_densities();let mut impulse=[0.0;2];
    for s in 0..2 {
        let swaps=old.electron_density_m3*(k*old.neutrals[s].number_density_m3).min(r*ions[s]);
        if swaps==0.0 {continue;}
        let m=crate::discharge_state::MASSES[s];
        let ni=next.electron_density_m3;let nn=next.neutrals[s].number_density_m3;
        let rhoi=ni*next.ion_mass();let rhon=nn*m;
        let ci=1.5*EV_J*ni;let cn=1.5*EV_J*nn;
        let thermal=1.5*EV_J*swaps*(1.0/ci+1.0/cn);
        let angular=m*swaps*(1.0/rhoi+1.0/rhon);
        let radial=swaps/nn;
        let ui=next.ion_azimuthal_velocity_m_s;let un=next.neutrals[s].velocity_m_s;
        let w=ui-un[1];let vr2=un[0]*un[0]+un[2]*un[2];
        let angular_heat=0.5*(rhoi*rhon/(rhoi+rhon))*w*w*(-(-2.0*angular*dt).exp_m1());
        let radial_heat=0.5*rhon*vr2*(-(-2.0*radial*dt).exp_m1());
        let initial_energy=ci*next.ion_temperature_ev+cn*next.neutrals[s].temperature_ev;
        let difference=(next.ion_temperature_ev-next.neutrals[s].temperature_ev)*(-thermal*dt).exp()
            +0.5*m*swaps*(1.0/ci-1.0/cn)*(w*w*decay_convolution(thermal,2.0*angular,dt)
                +vr2*decay_convolution(thermal,2.0*radial,dt));
        let internal=initial_energy+angular_heat+radial_heat;
        next.ion_temperature_ev=(internal+cn*difference)/(ci+cn);
        next.neutrals[s].temperature_ev=(internal-ci*difference)/(ci+cn);
        let mean=(rhoi*ui+rhon*un[1])/(rhoi+rhon);
        let relative=w*(-angular*dt).exp();
        next.ion_azimuthal_velocity_m_s=mean+rhon/(rhoi+rhon)*relative;
        next.neutrals[s].velocity_m_s[1]=mean-rhoi/(rhoi+rhon)*relative;
        for (j,axis) in [0,2].into_iter().enumerate() {
            next.neutrals[s].velocity_m_s[axis]=un[axis]*(-radial*dt).exp();
            impulse[j]+=rhon*(next.neutrals[s].velocity_m_s[axis]-un[axis]);
        }
    }
    impulse
}
/// Common atomic-H AMJUEL coefficients are applied to H and D (isotope-rate
/// approximation). All isotope populations obey dn_is/dt=ne[k N_s-(k+r)n_is].
/// This includes isotope exchange even when the total ion density is stationary.
fn isotope_reaction(cell:&Cell,k:f64,r:f64,dt:f64)->[f64;2] {
    let ne=cell.electron_density_m3;let x=k*cell.heavy_particles_m3()*dt;
    let exponential=(-x).exp();let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
    let den=exponential+(k+r)*ne*dt*mean;
    let old=cell.ion_densities();
    std::array::from_fn(|s|(old[s]*exponential+k*(old[s]+cell.neutrals[s].number_density_m3)*ne*dt*mean)/den)
}
/// Balanced atomic-H reaction throughput, per isotope, in m^-3 s^-1.
/// Separate from elastic/CX rates; use actual charged isotope counts.
pub(crate) fn balanced_turnover_rates(cell:&Cell)->Result<[f64;2],String> {
    cell.validate()?;
    let [k,r,_,_]=rates(cell.electron_temperature_ev,cell.electron_density_m3)?;
    let ions=cell.ion_densities();
    let result=std::array::from_fn(|s|cell.electron_density_m3*(k*cell.neutrals[s].number_density_m3).min(r*ions[s]));
    if result.iter().any(|x|!x.is_finite() || *x<0.0) {return Err("unrepresentable balanced reaction rate".into());}
    Ok(result)
}
#[cfg(test)]
fn reaction_endpoint(cell: &Cell, dt: f64) -> Result<(Cell, ChemistrySource), String> {
    reaction_endpoint_with_turnover(cell,dt,true)
}
fn reaction_endpoint_with_turnover(cell: &Cell, dt: f64, turnover:bool) -> Result<(Cell, ChemistrySource), String> {
    cell.validate()?;
    if !dt.is_finite() || dt <= 0.0 { return Err("invalid chemistry timestep".into()); }
    let ne=cell.electron_density_m3;let nn=cell.neutral_density();
    let te=cell.electron_temperature_ev;
    let [k,r,ki,kr]=rates(te,ne)?;
    let new_ne=reaction(ne,nn,k,r,dt);
    if !new_ne.is_finite() || new_ne<=0.0 || new_ne>=nn+ne {
        return Err("reaction depleted a fluid".into());
    }
    let (mut next,mut constraint_impulse)=mix_reaction_conservative(cell,isotope_reaction(cell,k,r,dt));
    if turnover {
        let turnover_impulse=balanced_turnover(cell,&mut next,k,r,dt);
        for j in 0..2 {constraint_impulse[j]+=turnover_impulse[j];}
    }
    next.validate()?;
    let change=next.electron_density_m3-ne;
    // The heavy reaction map now conserves thermal+kinetic energy; only
    // electron capacity and chemical binding storage enter electron loss.
    let storage=(13.6+1.5*te)*EV_J*change;
    let x=k*ne*dt;let mean=if x==0.0 {1.0} else {-(-x).exp_m1()/x};
    let radiation=(ki-13.6*EV_J*k)*nn*mean*ne+kr*ne*ne;
    let loss=radiation+storage/dt;
    if !loss.is_finite() || !radiation.is_finite() || !storage.is_finite() {
        return Err("nonfinite chemistry source".into());
    }
    Ok((next,ChemistrySource {electron_loss_w_m3:loss,radiation_w_m3:radiation,
        net_reaction_m3:change,storage_change_j_m3:storage,constraint_impulse_kg_m2_s:constraint_impulse}))
}
/// Evaluate at trial thermal endpoints with the pre-reaction populations.
/// The caller applies this signed loss exactly once in the electron thermal
/// equation and iterates the endpoint; no positivity clamp is applied here.
pub fn chemistry_source(cell: &Cell, dt: f64) -> Result<ChemistrySource,String> {
    Ok(reaction_endpoint_with_turnover(cell,dt,false)?.1)
}
/// Population conversion plus balanced reactive momentum/thermal exchange.
/// Radiation, conduction and electrical heating remain caller-owned.
pub fn advance_reactions(grid:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,String> {
    advance_reaction_map(grid,cells,dt,true)
}
/// Common-endpoint caller already owns balanced exchange; apply it only once.
pub(crate) fn advance_net_reactions(grid:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,String> {
    advance_reaction_map(grid,cells,dt,false)
}
fn advance_reaction_map(grid:&Grid,cells:&mut[Cell],dt:f64,turnover:bool)->Result<Report,String> {
    if cells.len()!=grid.centers.len() || !dt.is_finite() || dt<=0.0 {
        return Err("invalid reaction fields or timestep".into());
    }
    let mut next=Vec::with_capacity(cells.len());
    let mut report=Report::default();let mut before_count=0.0;let mut after_count=0.0;
    for (i,cell) in cells.iter().enumerate() {
        let (updated,source)=reaction_endpoint_with_turnover(cell,dt,turnover)?;let volume=grid.volume(i);
        report.net_reaction_m3.push(source.net_reaction_m3);
        report.radiation_source_j+=source.radiation_w_m3*dt*volume;
        report.electron_local_loss_j+=source.electron_loss_w_m3*dt*volume;
        report.reaction_storage_energy_change_j+=source.storage_change_j_m3*volume;
        report.energy_change_j+=(updated.energy_j_m3()-cell.energy_j_m3())*volume;
        for k in 0..2 {report.reaction_constraint_impulse_kg_m_s[k]+=source.constraint_impulse_kg_m2_s[k]*volume;}
        before_count+=cell.heavy_particles_m3()*volume;after_count+=updated.heavy_particles_m3()*volume;
        next.push(updated);
    }
    report.heavy_particle_relative_residual=(after_count-before_count)/before_count;
    // This block changes storage only; its paired thermal source is external.
    report.energy_ledger_residual_j=report.energy_change_j-report.reaction_storage_energy_change_j;
    cells.copy_from_slice(&next);Ok(report)
}

/// Solve ambipolar number transport without applying it to temperatures or
/// populations. The integrated internal and wall fluxes must also transport
/// population energy in the caller; assigning only `values` is not conservative.
pub fn ambipolar_density_transport(grid:&Grid,cells:&[Cell],coefficients:&[Coefficients],dt:f64)
    ->Result<discharge_transport::DiffusionSolution,String> {
    let n=grid.centers.len();
    if cells.len()!=n || coefficients.len()!=n || !dt.is_finite() || dt<=0.0 {
        return Err("invalid ambipolar fields or timestep".into());
    }
    for cell in cells {cell.validate()?;}
    let mut radial=vec![0.0;n];let mut axial=vec![0.0;n];
    for i in 0..n {
        let c=coefficients[i];let cell=cells[i];let m=c.material;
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
        let i=w.cell;let c=cells[i];let sound=(EV_J*c.electron_temperature_ev/coefficients[i].material.ion_mass_kg).sqrt();
        Boundary{cell:i,area_m2:w.area_m2,half_width_m:w.half_width_m,conductivity:if w.kind==WallKind::Sidewall {radial[i]} else {axial[i]},transfer:sound,reservoir:0.0}
    }).collect();
    discharge_transport::solve_number(grid,&cells.iter().map(|c|c.electron_density_m3).collect::<Vec<_>>(),&radial,&axial,dt,&boundaries,1e-10,1e-10)
}

/// Historical Eq28 split retained for numerical comparison. Its population
/// update does not implement explicit charged-isotope accounting; use the new
/// coupled reaction/population path for isotope-conserving studies.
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
    use crate::discharge_state::MASSES;
    #[test]
    fn isotope_exchange_occurs_at_zero_total_reaction_and_preserves_each_isotope() {
        let mut cell=Cell::published_cold();cell.electron_density_m3=1e20;
        cell.neutrals[0].number_density_m3=8e19;cell.neutrals[1].number_density_m3=2e19;
        cell.ion_h_fraction=0.2;cell.ion_azimuthal_velocity_m_s=1700.0;
        cell.neutrals[0].velocity_m_s=[300.0,-500.0,200.0];
        cell.neutrals[1].velocity_m_s=[-100.0,900.0,-200.0];
        let k=1e-14;let dt=1e-5;let ions=isotope_reaction(&cell,k,k,dt);
        assert!((ions.iter().sum::<f64>()/cell.electron_density_m3-1.0).abs()<1e-14);
        assert!(ions[0]>cell.ion_densities()[0]);assert!(ions[1]<cell.ion_densities()[1]);
        let (next,_)=mix_reaction_conservative(&cell,ions);next.validate().unwrap();
        for s in 0..2 {
            let before=cell.ion_densities()[s]+cell.neutrals[s].number_density_m3;
            assert!(((next.ion_densities()[s]+next.neutrals[s].number_density_m3)/before-1.0).abs()<1e-14);
        }
        assert!((next.energy_j_m3()/cell.energy_j_m3()-1.0).abs()<1e-13);
        let angular=|c:&Cell|c.ion_mass()*c.electron_density_m3*c.ion_azimuthal_velocity_m_s
            +c.neutrals.iter().zip(crate::discharge_state::MASSES).map(|(n,m)|n.number_density_m3*m*n.velocity_m_s[1]).sum::<f64>();
        assert!((angular(&next)/angular(&cell)-1.0).abs()<1e-13);
        assert_ne!(next.ion_h_fraction,cell.ion_h_fraction);
    }
    #[test]
    fn projected_reaction_map_conserves_angular_mass_and_heavy_energy_both_directions() {
        let mut old=Cell::published_cold();old.electron_density_m3=0.3*old.neutral_density();
        old.neutrals[1].number_density_m3*=2.;
        old.ion_temperature_ev=0.8;old.ion_azimuthal_velocity_m_s=-1400.;
        old.neutrals[0].velocity_m_s=[200.,600.,-300.];
        old.neutrals[1].velocity_m_s=[-100.,-200.,500.];
        let angular=|c:&Cell|c.electron_density_m3*c.ion_mass()*c.ion_azimuthal_velocity_m_s
            +c.neutrals.iter().zip(crate::discharge_state::MASSES).map(|(s,m)|m*s.number_density_m3*s.velocity_m_s[1]).sum::<f64>();
        let heavy_energy=|c:&Cell|c.energy_j_m3()-(13.6+1.5*c.electron_temperature_ev)*EV_J*c.electron_density_m3;
        let mass=|c:&Cell|c.mass_density()+c.ion_mass()*c.electron_density_m3;
        let meridional=|c:&Cell,axis:usize|c.neutrals.iter().zip(crate::discharge_state::MASSES)
            .map(|(s,m)|m*s.number_density_m3*s.velocity_m_s[axis]).sum::<f64>();
        for new_ne in [old.electron_density_m3*1.5,old.electron_density_m3*0.4] {
            let (next,impulse)=mix_reaction_conservative(&old,[new_ne*old.ion_h_fraction,new_ne*(1.0-old.ion_h_fraction)]);next.validate().unwrap();
            assert!((angular(&next)-angular(&old)).abs()<1e-13*angular(&old).abs());
            assert!((heavy_energy(&next)/heavy_energy(&old)-1.).abs()<1e-13);
            assert!((mass(&next)/mass(&old)-1.).abs()<1e-14);
            assert!((next.heavy_particles_m3()/old.heavy_particles_m3()-1.).abs()<1e-14);
            for (k,axis) in [0,2].into_iter().enumerate() {
                assert!((meridional(&next,axis)-meridional(&old,axis)-impulse[k]).abs()<1e-14*mass(&old)*500.);
            }
            if new_ne>old.electron_density_m3 {assert!(impulse.iter().any(|q|*q!=0.));}
            else {assert_eq!(impulse,[0.;2]);}
        }
    }
    fn test_coefficients(c:&Cell)->Coefficients {
        let table=crate::discharge_electrons::ElasticTable::parse("DATABASE: Morgan\nELASTIC\nH\n0.000548193\nSPECIES: e / H\nPROCESS: E + H -> E + H, Elastic\nCOLUMNS: Energy (eV) | Cross section (m2)\n-----\n0 1e-19\n1000 1e-19\n-----\n").unwrap();
        crate::discharge_coefficients::evaluate(c.coefficients_state(0.5),&table).unwrap()
    }
    #[test]
    fn conservative_chemistry_matches_population_storage_and_radiation() {
        let mut cell=Cell::published_cold();
        cell.ion_temperature_ev=0.7;cell.neutrals[0].temperature_ev=0.2;
        cell.neutrals[1].temperature_ev=0.4;cell.ion_azimuthal_velocity_m_s=900.0;
        cell.neutrals[0].velocity_m_s=[100.0,200.0,300.0];
        cell.neutrals[1].velocity_m_s=[300.0,100.0,200.0];
        for te in [0.1,1.0,5.0] { for dt in [1e-10,1e-7] {
            cell.electron_temperature_ev=te;
            let (next,source)=reaction_endpoint(&cell,dt).unwrap();
            let actual=next.energy_j_m3()-cell.energy_j_m3();
            let scale=cell.energy_j_m3();
            assert!((actual-source.storage_change_j_m3).abs()<1e-12*scale);
            assert!((actual+dt*(source.radiation_w_m3-source.electron_loss_w_m3)).abs()<1e-12*scale);
            assert!((next.heavy_particles_m3()/cell.heavy_particles_m3()-1.0).abs()<1e-14);
            assert_eq!(next.electron_temperature_ev,te);
        }}
        assert!(chemistry_source(&cell,0.0).is_err());
    }
    #[test]
    fn strong_equilibrium_reaction_has_radiation_but_no_population_energy_source() {
        let mut cell=Cell::published_cold();cell.electron_temperature_ev=1.0;
        let ne=cell.electron_density_m3;let [k,r,_,_]=rates(1.0,ne).unwrap();
        let equilibrium_neutral=r*ne/k;
        for neutral in &mut cell.neutrals {neutral.number_density_m3=0.5*equilibrium_neutral;}
        cell.ion_temperature_ev=3.0;cell.ion_azimuthal_velocity_m_s=800.0;
        cell.neutrals[0].temperature_ev=0.2;cell.neutrals[0].velocity_m_s=[100.0,-200.0,30.0];
        let dt=100.0/(k*(ne+equilibrium_neutral));
        let (next,source)=reaction_endpoint(&cell,dt).unwrap();
        assert!((next.electron_density_m3/ne-1.0).abs()<1e-13);
        assert!(source.radiation_w_m3>0.0);
        assert!((source.electron_loss_w_m3/source.radiation_w_m3-1.0).abs()<1e-12);
        assert!(next.neutrals[0].temperature_ev>cell.neutrals[0].temperature_ev);
        assert!(next.neutrals[0].velocity_m_s[0].abs()<cell.neutrals[0].velocity_m_s[0].abs());
        assert!((next.energy_j_m3()-cell.energy_j_m3()-source.storage_change_j_m3).abs()<1e-12*cell.energy_j_m3());
    }
    #[test]
    fn balanced_equilibrium_turnover_relaxes_without_changing_counts_or_energy() {
        let mut old=Cell::published_cold();
        old.ion_temperature_ev=2.0;old.ion_azimuthal_velocity_m_s=1000.0;
        old.neutrals[0].temperature_ev=0.2;old.neutrals[1].temperature_ev=0.4;
        old.neutrals[0].velocity_m_s=[80.0,-200.0,50.0];
        old.neutrals[1].velocity_m_s=[-30.0,100.0,-70.0];
        let ions=old.ion_densities();let r=1e-13;let k=r*old.electron_density_m3/old.neutral_density();
        let angular=|c:&Cell|c.electron_density_m3*c.ion_mass()*c.ion_azimuthal_velocity_m_s
            +(0..2).map(|s|MASSES[s]*c.neutrals[s].number_density_m3*c.neutrals[s].velocity_m_s[1]).sum::<f64>();
        let mut next=old;let impulse=balanced_turnover(&old,&mut next,k,r,1e-5);
        next.validate().unwrap();
        assert_eq!(next.ion_densities(),ions);
        for s in 0..2 {assert_eq!(next.neutrals[s].number_density_m3,old.neutrals[s].number_density_m3);}
        assert!((next.energy_j_m3()/old.energy_j_m3()-1.0).abs()<2e-14);
        let angular_scale=old.electron_density_m3*old.ion_mass()*old.ion_azimuthal_velocity_m_s.abs()
            +(0..2).map(|s|MASSES[s]*old.neutrals[s].number_density_m3*old.neutrals[s].velocity_m_s[1].abs()).sum::<f64>();
        assert!((angular(&next)-angular(&old)).abs()<16.0*f64::EPSILON*angular_scale);
        assert!(next.ion_temperature_ev<old.ion_temperature_ev);
        assert!(next.neutrals[0].temperature_ev>old.neutrals[0].temperature_ev);
        for (j,axis) in [0,2].into_iter().enumerate() {
            let delta:f64=(0..2).map(|s|MASSES[s]*(next.neutrals[s].number_density_m3*next.neutrals[s].velocity_m_s[axis]
                -old.neutrals[s].number_density_m3*old.neutrals[s].velocity_m_s[axis])).sum();
            let scale:f64=(0..2).map(|s|MASSES[s]*old.neutrals[s].number_density_m3
                *(next.neutrals[s].velocity_m_s[axis].abs()+old.neutrals[s].velocity_m_s[axis].abs())).sum();
            assert!((delta-impulse[j]).abs()<16.0*f64::EPSILON*scale);
        }
    }
    #[test]
    fn balanced_turnover_has_correct_small_step_donor_rates_and_no_zero_rate_effect() {
        let mut old=Cell::published_cold();old.ion_azimuthal_velocity_m_s=1000.0;
        old.neutrals[0].velocity_m_s=[50.0,-200.0,30.0];
        let mut none=old;balanced_turnover(&old,&mut none,0.0,1e-13,1.0);
        assert_eq!(none.energy_j_m3(),old.energy_j_m3());
        let (k,r,dt)=(1e-15,1e-13,1e-12);let mut next=old;
        balanced_turnover(&old,&mut next,k,r,dt);
        let swaps=old.electron_density_m3*(k*old.neutrals[0].number_density_m3).min(r*old.ion_densities()[0]);
        let expected=-swaps/old.neutrals[0].number_density_m3*old.neutrals[0].velocity_m_s[0];
        assert!(((next.neutrals[0].velocity_m_s[0]-old.neutrals[0].velocity_m_s[0])/dt/expected-1.0).abs()<1e-4);
        let evolve=|steps:usize| {let mut c=old;for _ in 0..steps {let before=c;balanced_turnover(&before,&mut c,k,r,1e-5/steps as f64);}c.ion_temperature_ev};
        let (a,b,c)=(evolve(8),evolve(16),evolve(32));
        assert!((b-c).abs()<(a-b).abs());
        assert!((decay_convolution(3.0,3.0,0.2)-0.2*(-0.6_f64).exp()).abs()<1e-15);
        assert!((decay_convolution(3.0,3.0+1e-12,0.2)-decay_convolution(3.0,3.0,0.2)).abs()<1e-13);
    }
    #[test]
    fn one_pair_turnover_matches_independent_runge_kutta_moment_equations() {
        let mut old=Cell::published_cold();old.ion_h_fraction=1.0;
        old.ion_azimuthal_velocity_m_s=1000.0;old.ion_temperature_ev=3.0;
        old.neutrals[0].temperature_ev=0.3;old.neutrals[0].velocity_m_s=[200.0,-300.0,150.0];
        let (k,r)=(1e-15,1e-13);let ni=old.electron_density_m3;let nn=old.neutrals[0].number_density_m3;
        let swaps=ni*(k*nn).min(r*ni);let m=MASSES[0];let rhoi=ni*old.ion_mass();
        let rhs=|x:[f64;6]| {let drift=(x[0]-x[1]).powi(2)+x[2]*x[2]+x[3]*x[3];[
            m*swaps/rhoi*(x[1]-x[0]),swaps/nn*(x[0]-x[1]),-swaps/nn*x[2],-swaps/nn*x[3],
            swaps/ni*(x[5]-x[4])+m*swaps/(3.0*EV_J*ni)*drift,
            swaps/nn*(x[4]-x[5])+m*swaps/(3.0*EV_J*nn)*drift]};
        let mut x=[old.ion_azimuthal_velocity_m_s,old.neutrals[0].velocity_m_s[1],
            old.neutrals[0].velocity_m_s[0],old.neutrals[0].velocity_m_s[2],old.ion_temperature_ev,old.neutrals[0].temperature_ev];
        let duration=0.7/(swaps*(1.0/ni+1.0/nn));let h=duration/1024.0;
        for _ in 0..1024 {let a=rhs(x);let b=rhs(std::array::from_fn(|j|x[j]+0.5*h*a[j]));
            let c=rhs(std::array::from_fn(|j|x[j]+0.5*h*b[j]));let d=rhs(std::array::from_fn(|j|x[j]+h*c[j]));
            x=std::array::from_fn(|j|x[j]+h/6.0*(a[j]+2.0*b[j]+2.0*c[j]+d[j]));}
        let mut next=old;balanced_turnover(&old,&mut next,k,r,duration);
        let actual=[next.ion_azimuthal_velocity_m_s,next.neutrals[0].velocity_m_s[1],
            next.neutrals[0].velocity_m_s[0],next.neutrals[0].velocity_m_s[2],next.ion_temperature_ev,next.neutrals[0].temperature_ev];
        for j in 0..6 {assert!((actual[j]-x[j]).abs()<1e-10*(1.0+x[j].abs()),"component {j}: {} versus {}",actual[j],x[j]);}
        for (a,b,t) in [(0.0,0.0,1.0),(0.0,20.0,1e-8),(1.0,1e6,1.0),(1e6,1.0,1.0)] {
            assert_eq!(decay_convolution(a,b,t),decay_convolution(b,a,t));
            assert!(decay_convolution(a,b,t)>=0.0 && decay_convolution(a,b,t)<=t);
        }
    }
    #[test]
    fn net_conversion_and_turnover_joint_map_converges_and_conserves_isotopes() {
        let mut old=Cell::published_cold();old.ion_h_fraction=0.1;old.ion_temperature_ev=2.0;
        old.neutrals[0].temperature_ev=0.2;old.neutrals[1].temperature_ev=0.7;
        old.ion_azimuthal_velocity_m_s=900.0;old.neutrals[0].velocity_m_s=[80.0,-100.0,50.0];
        old.neutrals[1].velocity_m_s=[-60.0,200.0,-70.0];
        let (k,r,duration)=(1e-15,1e-13,1e-6);
        let evolve=|steps:usize| {let mut c=old;for _ in 0..steps {
            let before=c;let (mut next,_)=mix_reaction_conservative(&before,isotope_reaction(&before,k,r,duration/steps as f64));
            balanced_turnover(&before,&mut next,k,r,duration/steps as f64);next.validate().unwrap();c=next;
        }c};
        let (a,b,c)=(evolve(32),evolve(64),evolve(128));
        let first=(a.ion_temperature_ev-b.ion_temperature_ev).abs();let second=(b.ion_temperature_ev-c.ion_temperature_ev).abs();
        assert!(first/second>1.7 && first/second<2.3,"ratio {}",first/second);
        for next in [a,b,c] {for isotope in 0..2 {
            let initial=old.ion_densities()[isotope]+old.neutrals[isotope].number_density_m3;
            let final_count=next.ion_densities()[isotope]+next.neutrals[isotope].number_density_m3;
            assert!((final_count/initial-1.0).abs()<5e-14);
        }}
    }
    #[test]
    fn reaction_only_is_transactional_and_has_no_duplicate_thermal_sources() {
        let grid=Grid::new(crate::discharge::Geometry{radius:0.02,length:0.04,cathode_radius:0.0,cathode_length:0.0},4,4).unwrap();
        let cell=Cell::published_cold();let mut cells=vec![cell;grid.centers.len()];
        let report=advance_reactions(&grid,&mut cells,1e-8).unwrap();
        assert_eq!(report.joule_j,0.0);assert_eq!(report.sheath_heat_j,0.0);
        assert_eq!(report.electron_to_heavy_exchange_j,0.0);
        assert_eq!(report.density_transport_energy_change_j,0.0);
        assert!(cells.iter().all(|c|c.electron_temperature_ev==cell.electron_temperature_ev));
        assert!(report.energy_ledger_residual_j.abs()<1e-12*cell.energy_j_m3());
        let before:Vec<_>=cells.iter().map(Cell::energy_j_m3).collect();
        assert!(advance_reactions(&grid,&mut cells,-1.0).is_err());
        assert_eq!(before,cells.iter().map(Cell::energy_j_m3).collect::<Vec<_>>());
    }
    #[test]
    fn ambipolar_plan_fluxes_reproduce_each_cell_inventory_change() {
        let grid=Grid::new(crate::discharge::Geometry{radius:0.02,length:0.04,cathode_radius:0.0,cathode_length:0.0},4,4).unwrap();
        let mut cells=vec![Cell::published_cold();grid.centers.len()];
        for (i,c) in cells.iter_mut().enumerate() {c.electron_density_m3*=1.0+0.03*i as f64;}
        let coefficients:Vec<_>=cells.iter().map(test_coefficients).collect();
        let plan=ambipolar_density_transport(&grid,&cells,&coefficients,1e-8).unwrap();
        let mut outgoing=plan.cell_boundary_outflow.clone();
        for &(a,b,count) in &plan.internal_outflow {outgoing[a]+=count;outgoing[b]-=count;}
        assert!(plan.total_boundary_outflow>0.0);
        for i in 0..cells.len() {
            let initial=cells[i].electron_density_m3*grid.volume(i);
            assert!(((plan.values[i]*grid.volume(i)-initial)+outgoing[i]).abs()<1e-9*initial);
        }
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
