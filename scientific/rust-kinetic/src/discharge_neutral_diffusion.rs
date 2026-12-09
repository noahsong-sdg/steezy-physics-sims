//! Neutral thermal force, Fourier conduction and azimuthal Newtonian stress.
//! Cao–Acciarri III.7, IV and S1.2: https://arxiv.org/html/2611.37058v1
//! The bulk coefficients use Bruno/Wilke transport. With explicit mean-free-path
//! inputs, the published Bosanquet factor 1/(1+lambda_s/R) is applied. The paper
//! does not specify its species lambda_s evaluation, so it is not inferred.
//! Wall mean free paths are explicit inputs; `mixture_mean_free_paths` supplies
//! the distinct, explicitly published viscosity-based mixture definition (VII.1).
//! Meridional viscous stresses and reciprocal Dufour heat flux are not solved.
//! Work of the thermal force is an explicit energy-ledger source, not hidden heat.
use crate::discharge::Grid;
use crate::discharge_state::{Cell,EV_J,KB,MASSES};
use crate::discharge_transport::{self as transport,Boundary,WallKind};
use crate::hydrogen::Transport;
use std::f64::consts::PI;

#[derive(Clone,Copy,Debug)]
pub struct Coefficients {
    pub viscosity_pa_s:[f64;2],
    pub conductivity_w_m_k:[f64;2],
    pub alpha_t:f64,
    pub mixture_mean_free_path_m:f64,
}
/// Eq. (36), Wilke partial weights, and VII.1's mixture mean free path.
pub fn coefficients(cell:&Cell)->Result<Coefficients,String> {
    cell.validate()?;
    let n=cell.neutrals.map(|s|s.number_density_m3);let total=n.iter().sum::<f64>();
    let x=n.map(|n|n/total);
    let theta=cell.neutrals.iter().map(|s|s.number_density_m3*s.temperature_ev*EV_J).sum::<f64>()/total;
    let q=Transport::at_temperature(theta/KB)?;
    let pure=MASSES.map(|m|5./16.*(PI*m*theta).sqrt()/q.q22);
    let phi=|i:usize,j:usize| (1.+(pure[i]/pure[j]).sqrt()*(MASSES[j]/MASSES[i]).powf(0.25)).powi(2)
        /(8.*(1.+MASSES[i]/MASSES[j])).sqrt();
    let viscosity=std::array::from_fn(|s|x[s]*pure[s]/(x[0]*phi(s,0)+x[1]*phi(s,1)));
    let conductivity=std::array::from_fn(|s|15.*KB/(4.*MASSES[s])*viscosity[s]);
    let mu=viscosity.iter().sum::<f64>();let mean_mass=cell.mass_density()/total;
    let lambda=mu/(total*theta)*(PI*theta/(2.*mean_mass)).sqrt();
    let result=Coefficients {viscosity_pa_s:viscosity,conductivity_w_m_k:conductivity,
        alpha_t:q.thermal_diffusion_factor(MASSES[0],MASSES[1])?,mixture_mean_free_path_m:lambda};
    if viscosity.iter().chain(conductivity.iter()).any(|v|!v.is_finite()||*v<=0.) || !lambda.is_finite()||lambda<=0. {
        return Err("unrepresentable neutral transport coefficient".into());
    }Ok(result)
}
/// Explicit optional wall model using VII.1's mixture diagnostic mean free path
/// for both isotopes. This is not a recovered unpublished species lambda_s fit.
pub fn mixture_mean_free_paths(cells:&[Cell])->Result<Vec<[f64;2]>,String> {
    cells.iter().map(|c|coefficients(c).map(|q|[q.mixture_mean_free_path_m;2])).collect()
}
#[derive(Debug,Default)]
pub struct Report {
    pub viscous_heat_j:f64,
    pub wall_conductive_heat_j:f64,
    pub wall_slip_energy_j:f64,
    /// Integrated angular momentum delivered to stationary walls.
    pub wall_angular_momentum_kg_m2_s:f64,
    pub energy_change_j:f64,
    pub energy_balance_residual_j:f64,
    pub angular_momentum_balance_residual_kg_m2_s:f64,
    pub max_diffusion_relative_residual:f64,
}
fn harmonic(a:f64,b:f64)->f64{2.*a.min(b)/(1.+a.min(b)/a.max(b))}
fn gas_energy(g:&Grid,cells:&[Cell])->f64 {
    cells.iter().enumerate().map(|(i,c)|g.volume(i)*c.neutrals.iter().zip(MASSES).map(|(s,m)|
        1.5*s.number_density_m3*EV_J*s.temperature_ev+0.5*m*s.number_density_m3*s.velocity_m_s.iter().map(|v|v*v).sum::<f64>()).sum::<f64>()).sum()
}
fn angular(g:&Grid,cells:&[Cell])->f64 {
    cells.iter().enumerate().map(|(i,c)|g.volume(i)*g.centers[i][0]*c.neutrals.iter().zip(MASSES).map(|(s,m)|m*s.number_density_m3*s.velocity_m_s[1]).sum::<f64>()).sum()
}
fn gradient(g:&Grid,values:&[f64])->Vec<[f64;2]> {
    let mut result=vec![[0.;2];values.len()];
    for z in 0..g.nz {for r in 0..g.nr {let Some(i)=g.index(r,z)else{continue};
        for axis in 0..2 {
            let (minus,plus,h)=if axis==0{(if r>0{g.index(r-1,z)}else{None},if r+1<g.nr{g.index(r+1,z)}else{None},g.dr)}
                else{(if z>0{g.index(r,z-1)}else{None},if z+1<g.nz{g.index(r,z+1)}else{None},g.dz)};
            result[i][axis]=match(minus,plus){(Some(a),Some(b))=>(values[b]-values[a])/(2.*h),
                (Some(a),None)=>(values[i]-values[a])/h,(None,Some(b))=>(values[b]-values[i])/h,_=>0.};
        }
    }}result
}
/// Eq.(40) force density on H, in (r,theta,z); D receives its opposite.
/// Pure evaluation only. The neutral acoustic integrator owns the single
/// implicit pair-exchange solve and accounts this force's mechanical work.
pub fn thermal_force(g:&Grid,cells:&[Cell])->Result<Vec<[f64;3]>,String> {
    if cells.len()!=g.centers.len(){return Err("thermal-force grid/state length mismatch".into());}
    let q=cells.iter().map(coefficients).collect::<Result<Vec<_>,_>>()?;
    let theta:Vec<_>=cells.iter().map(|c|c.neutrals.iter().map(|s|s.number_density_m3*s.temperature_ev*EV_J).sum::<f64>()/c.neutral_density()).collect();
    let grad=gradient(g,&theta);
    cells.iter().enumerate().map(|(i,c)|{
        let n=c.neutrals.map(|s|s.number_density_m3);let factor=q[i].alpha_t*n[0]*(n[1]/c.neutral_density());
        let force=[factor*grad[i][0],0.,factor*grad[i][1]];
        if force.iter().any(|v|!v.is_finite()){Err("unrepresentable neutral thermal force".into())}else{Ok(force)}
    }).collect()
}
fn wall_radius(g:&Grid,w:&transport::WallFace)->f64 {
    match w.kind {WallKind::Sidewall=>g.geometry.radius,WallKind::CathodeSide=>g.geometry.cathode_radius,_=>g.centers[w.cell][0]}
}
fn angular_boundaries(g:&Grid,q:&[Coefficients],lambda:Option<&[[f64;2]]>,s:usize)->Result<Vec<Boundary>,String> {
    let Some(lambda)=lambda else{return Ok(Vec::new())};
    transport::wall_faces(g).iter().map(|w|{
        let r=wall_radius(g,w);let curvature=match w.kind{WallKind::Sidewall=>1./r,WallKind::CathodeSide=>-1./r,_=>0.};
        let inverse_slip=1./lambda[w.cell][s]+curvature;
        if !inverse_slip.is_finite()||inverse_slip<=0.{return Err("published curved-wall slip is non-dissipative at supplied mean free path".into());}
        let k=q[w.cell].viscosity_pa_s[s]*r*r;
        Ok(Boundary{cell:w.cell,area_m2:w.area_m2,half_width_m:w.half_width_m,
            conductivity:k,transfer:k*inverse_slip,reservoir:0.})
    }).collect()
}
fn angular_diffusion(g:&Grid,cells:&mut[Cell],q:&[Coefficients],lambda:Option<&[[f64;2]]>,dt:f64,report:&mut Report)->Result<(),String> {
    for s in 0..2 {
        let initial:Vec<_>=cells.iter().enumerate().map(|(i,c)|c.neutrals[s].velocity_m_s[1]/g.centers[i][0]).collect();
        let capacity:Vec<_>=cells.iter().enumerate().map(|(i,c)|MASSES[s]*c.neutrals[s].number_density_m3*g.centers[i][0].powi(2)).collect();
        let k:Vec<_>=q.iter().enumerate().map(|(i,q)|q.viscosity_pa_s[s]*g.centers[i][0].powi(2)).collect();
        let walls=angular_boundaries(g,q,lambda,s)?;
        let solved=transport::solve(g,&initial,&capacity,&k,&k,dt,&walls,1e-11)?;
        report.max_diffusion_relative_residual=report.max_diffusion_relative_residual.max(solved.relative_residual);
        report.wall_angular_momentum_kg_m2_s+=solved.total_boundary_outflow;
        let mut heat=vec![0.;cells.len()];
        for i in 0..cells.len(){heat[i]=0.5*capacity[i]*g.volume(i)*(solved.values[i]-initial[i]).powi(2);}
        for z in 0..g.nz {for r in 0..g.nr {let Some(i)=g.index(r,z)else{continue};
            for axis in 0..2 {
                let other=if axis==0{if r+1<g.nr{g.index(r+1,z)}else{None}}else{if z+1<g.nz{g.index(r,z+1)}else{None}};
                if let Some(j)=other {
                    let area=if axis==0{2.*PI*(r+1)as f64*g.dr*g.dz}else{2.*PI*g.centers[i][0]*g.dr};
                    let h=if axis==0{g.dr}else{g.dz};let conductance=harmonic(k[i],k[j])*area/h;
                    let dissipation=dt*conductance*(solved.values[i]-solved.values[j]).powi(2);
                    heat[i]+=0.5*dissipation;heat[j]+=0.5*dissipation;
                }
            }
        }}
        for (w,flow) in walls.iter().zip(&solved.boundary_outflow) {
            // Separate half-cell viscous heating from energy lost at a slipping
            // gas/surface interface. The stationary reservoir performs no work.
            let conductance=w.area_m2/(w.half_width_m/w.conductivity+1./w.transfer);
            let rate=flow/dt;
            let bulk=dt*rate*rate*w.half_width_m/(w.area_m2*w.conductivity);
            let slip=dt*rate*rate/(w.area_m2*w.transfer);
            heat[w.cell]+=bulk;report.wall_slip_energy_j+=slip;
            if !conductance.is_finite(){return Err("unrepresentable angular wall conductance".into());}
        }
        for (i,c) in cells.iter_mut().enumerate(){c.neutrals[s].velocity_m_s[1]=g.centers[i][0]*solved.values[i];
            c.neutrals[s].temperature_ev+=heat[i]/(1.5*c.neutrals[s].number_density_m3*EV_J*g.volume(i));
            report.viscous_heat_j+=heat[i];c.validate()?;
        }
    }Ok(())
}
fn conduction(g:&Grid,cells:&mut[Cell],q:&[Coefficients],lambda:Option<&[[f64;2]]>,dt:f64,report:&mut Report)->Result<(),String> {
    for s in 0..2 {
        let initial:Vec<_>=cells.iter().map(|c|c.neutrals[s].temperature_ev).collect();
        let capacity:Vec<_>=cells.iter().map(|c|1.5*c.neutrals[s].number_density_m3*EV_J).collect();
        let k:Vec<_>=q.iter().map(|q|q.conductivity_w_m_k[s]*EV_J/KB).collect();
        let faces=if lambda.is_some(){transport::wall_faces(g)}else{Vec::new()};
        let mut active:Vec<_>=faces.iter().map(|w|w.kind!=WallKind::CathodeTip||initial[w.cell]<1200.*KB/EV_J).collect();
        let mut final_result=None;
        for _ in 0..64 {
            let mut walls=Vec::new();for (w,on) in faces.iter().zip(&active){if !on{continue;}
                let accommodation=[0.12,0.22][s];
                // Smoluchowski length: (2-alpha)/alpha * 2gamma/[(gamma+1)Pr] lambda.
                // Pr=2/3 follows from Eq.36's monatomic mu/kappa relation.
                // Primary implementation: cpp.openfoam.org/dev/smoluchowskiJumpTFvPatchScalarField_8C_source.html
                let jump=(2.-accommodation)/accommodation*1.875*lambda.unwrap()[w.cell][s];
                walls.push(Boundary{cell:w.cell,area_m2:w.area_m2,half_width_m:w.half_width_m,
                    conductivity:k[w.cell],transfer:k[w.cell]/jump,reservoir:if w.kind==WallKind::CathodeTip{1200.}else{300.}*KB/EV_J});
            }
            let solved=transport::solve(g,&initial,&capacity,&k,&k,dt,&walls,1e-11)?;
            let next:Vec<_>=faces.iter().map(|w|w.kind!=WallKind::CathodeTip||solved.values[w.cell]<1200.*KB/EV_J).collect();
            if next==active{final_result=Some(solved);break;}active=next;
        }
        let solved=final_result.ok_or("one-way hot cathode thermal boundary did not converge")?;
        report.wall_conductive_heat_j+=solved.total_boundary_outflow;
        report.max_diffusion_relative_residual=report.max_diffusion_relative_residual.max(solved.relative_residual);
        for (i,c) in cells.iter_mut().enumerate(){c.neutrals[s].temperature_ev=solved.values[i];c.validate()?;}
    }Ok(())
}
/// Frozen-coefficient transport step: implicit angular viscosity with conservative
/// heat recovery, then implicit conduction. Pair exchange and thermal force are
/// exclusively advanced by discharge_neutral::advance_with_thermal_force.
/// `None` means insulating, torque-free walls. `Some` supplies species wall
/// mean free paths in metres, also used in the Bosanquet bulk coefficient factor
/// 1/(1+lambda_s/R). No species collision length is invented here.
/// State updates are transactional. This block does not change species numbers.
pub fn advance(g:&Grid,cells:&mut[Cell],dt:f64,wall_mean_free_paths_m:Option<&[[f64;2]]>)->Result<Report,String> {
    if cells.len()!=g.centers.len()||!dt.is_finite()||dt<0.{return Err("invalid neutral transport grid/state/timestep".into());}
    if let Some(lambda)=wall_mean_free_paths_m {if lambda.len()!=cells.len()||lambda.iter().flatten().any(|v|!v.is_finite()||*v<=0.){
        return Err("positive finite species wall mean free paths required".into());}}
    for c in cells.iter(){c.validate()?;}
    if dt==0.{return Ok(Report::default());}
    let mut q=cells.iter().map(coefficients).collect::<Result<Vec<_>,_>>()?;
    if let Some(lambda)=wall_mean_free_paths_m {for (i,c) in q.iter_mut().enumerate(){for s in 0..2{
        let factor=1./(1.+lambda[i][s]/g.geometry.radius);
        c.viscosity_pa_s[s]*=factor;c.conductivity_w_m_k[s]*=factor;
        if c.viscosity_pa_s[s]<=0.||c.conductivity_w_m_k[s]<=0.{return Err("unrepresentable Bosanquet transport factor".into());}
    }}}
    let initial_energy=gas_energy(g,cells);let initial_angular=angular(g,cells);
    let mut updated=cells.to_vec();let mut report=Report::default();
    angular_diffusion(g,&mut updated,&q,wall_mean_free_paths_m,dt,&mut report)?;
    conduction(g,&mut updated,&q,wall_mean_free_paths_m,dt,&mut report)?;
    report.energy_change_j=gas_energy(g,&updated)-initial_energy;
    report.energy_balance_residual_j=report.energy_change_j+report.wall_conductive_heat_j+report.wall_slip_energy_j;
    report.angular_momentum_balance_residual_kg_m2_s=angular(g,&updated)-initial_angular+report.wall_angular_momentum_kg_m2_s;
    if [report.energy_balance_residual_j,report.angular_momentum_balance_residual_kg_m2_s].iter().any(|v|!v.is_finite()){
        return Err("unrepresentable neutral diffusion ledger".into());}
    cells.copy_from_slice(&updated);Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge::Geometry;
    fn grid()->Grid{Grid::new(Geometry{radius:0.18,length:0.425,cathode_radius:0.,cathode_length:0.},12,12).unwrap()}
    fn cold(g:&Grid)->Vec<Cell>{vec![Cell::published_cold();g.centers.len()]}
    fn close(a:f64,b:f64,relative:f64){assert!((a-b).abs()<relative*a.abs().max(b.abs()).max(1e-30),"{a} != {b}");}
    #[test]
    fn coefficient_formula_and_isotope_symmetry() {
        let cell=Cell::published_cold();let c=coefficients(&cell).unwrap();let t=300.;
        let q=Transport::at_temperature(t).unwrap();
        let pure=MASSES.map(|m|5./16.*(PI*m*KB*t).sqrt()/q.q22);
        let x=[0.5,0.5];
        for s in 0..2 {
            let mut denominator=0.;for j in 0..2{denominator+=x[j]*(1.+(pure[s]/pure[j]).sqrt()*(MASSES[j]/MASSES[s]).powf(0.25)).powi(2)/(8.*(1.+MASSES[s]/MASSES[j])).sqrt();}
            close(c.viscosity_pa_s[s],x[s]*pure[s]/denominator,1e-13);
            close(c.conductivity_w_m_k[s],15.*KB*c.viscosity_pa_s[s]/(4.*MASSES[s]),1e-13);
        }
        assert!(c.alpha_t>0.17&&c.alpha_t<0.18);
        assert!(c.mixture_mean_free_path_m>0.);
    }
    #[test]
    fn thermal_force_sign_and_pure_evaluation() {
        let g=grid();
        for (temperature,sign) in [(300.,1.),(10000.,-1.)] {
            let mut cells=cold(&g);for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{c.neutrals[s].temperature_ev=(temperature+1000.*g.centers[i][0])*KB/EV_J;}}
            let before=gas_energy(&g,&cells);let force=thermal_force(&g,&cells).unwrap();
            assert!(force.iter().all(|f|f[0]*sign>0.&&f[1]==0.&&f[2].abs()<1e-20));
            assert_eq!(gas_energy(&g,&cells),before);
            assert!(cells.iter().all(|c|c.neutrals.iter().all(|s|s.velocity_m_s==[0.;3])));
        }
    }
    #[test]
    fn insulated_shear_returns_lost_energy_and_preserves_angular_momentum() {
        let g=grid();let mut c=cold(&g);for (i,cell) in c.iter_mut().enumerate(){for s in 0..2{cell.neutrals[s].velocity_m_s[1]=g.centers[i][0]*(200.+400.*g.centers[i][0]);}}
        let energy=gas_energy(&g,&c);let l=angular(&g,&c);let report=advance(&g,&mut c,2e-6,None).unwrap();
        assert!(report.viscous_heat_j>0.);assert_eq!(report.wall_slip_energy_j,0.);
        assert!(report.energy_balance_residual_j.abs()<1e-10*energy);
        assert!(report.angular_momentum_balance_residual_kg_m2_s.abs()<1e-10*l);
        close(gas_energy(&g,&c),energy,1e-10);close(angular(&g,&c),l,1e-10);
    }
    #[test]
    fn rigid_rotation_has_zero_bulk_shear_and_uniform_temperature_stays_fixed() {
        let g=grid();let mut c=cold(&g);for (i,cell) in c.iter_mut().enumerate(){for s in 0..2{cell.neutrals[s].velocity_m_s[1]=1000.*g.centers[i][0];}}
        let before=c.clone();let report=advance(&g,&mut c,1e-5,None).unwrap();assert!(report.viscous_heat_j<1e-20);
        for (a,b) in c.iter().zip(before){for s in 0..2{close(a.neutrals[s].velocity_m_s[1],b.neutrals[s].velocity_m_s[1],1e-12);close(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev,1e-12);}}
    }
    #[test]
    fn stationary_wall_heat_torque_and_total_energy_ledger() {
        let g=Grid::new(Geometry::PUBLISHED,72,34).unwrap();let mut c=cold(&g);
        for (i,cell) in c.iter_mut().enumerate(){for s in 0..2{cell.neutrals[s].temperature_ev=600.*KB/EV_J;cell.neutrals[s].velocity_m_s[1]=500.*g.centers[i][0];}}
        let lambda=mixture_mean_free_paths(&c).unwrap();let initial=gas_energy(&g,&c);let l=angular(&g,&c);
        let report=advance(&g,&mut c,1e-6,Some(&lambda)).unwrap();
        assert!(report.wall_angular_momentum_kg_m2_s>0.);assert!(report.wall_slip_energy_j>0.);assert!(report.viscous_heat_j>0.);
        assert!(report.energy_balance_residual_j.abs()<1e-8*initial,"{report:?}");
        assert!(report.angular_momentum_balance_residual_kg_m2_s.abs()<1e-8*l,"{report:?}");
        assert!(c.iter().all(|cell|cell.neutrals.iter().all(|s|s.temperature_ev>0.)));
    }
    #[test]
    fn cathode_heats_cold_gas_but_never_cools_hot_gas() {
        let g=Grid::new(Geometry::PUBLISHED,72,34).unwrap();
        for t in [300.,2000.] {
            let mut c=cold(&g);for cell in &mut c{for s in &mut cell.neutrals{s.temperature_ev=t*KB/EV_J;}}
            let q=c.iter().map(coefficients).collect::<Result<Vec<_>,_>>().unwrap();let lambda=mixture_mean_free_paths(&c).unwrap();
            let mut report=Report::default();conduction(&g,&mut c,&q,Some(&lambda),1e-7,&mut report).unwrap();
            for w in transport::wall_faces(&g).iter().filter(|w|w.kind==WallKind::CathodeTip){
                if t==300.{assert!(c[w.cell].neutrals[0].temperature_ev>t*KB/EV_J);}
                // A hot tip has no cooling boundary term; remote 300K walls can
                // still cool its cell through the physical bulk operator.
                else{assert!(c[w.cell].neutrals[0].temperature_ev>1999.*KB/EV_J);}
            }
        }
    }
    fn variable_viscosity_error(n:usize)->f64 {
        let g=Grid::new(Geometry{radius:0.18,length:0.425,cathode_radius:0.,cathode_length:0.},n,2).unwrap();
        let mut cells=cold(&g);let a=1e4;let b=20.;let mu0=1e-6;let dt=1e-9;
        for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{let r=g.centers[i][0];c.neutrals[s].velocity_m_s[1]=r*(100.+a*r*r);}}
        let before=cells.clone();let mut q=cells.iter().map(coefficients).collect::<Result<Vec<_>,_>>().unwrap();
        for (i,c) in q.iter_mut().enumerate(){c.viscosity_pa_s=[mu0*(1.+b*g.centers[i][0].powi(2));2];}
        angular_diffusion(&g,&mut cells,&q,None,dt,&mut Report::default()).unwrap();
        let mut error=0.;let mut count=0.;for r in n/4..3*n/4{let i=g.index(r,0).unwrap();let radius=g.centers[i][0];
            let rho=before[i].neutrals[0].number_density_m3*MASSES[0];
            let exact=(8.*a*mu0*radius+12.*a*mu0*b*radius.powi(3))/rho;
            let measured=(cells[i].neutrals[0].velocity_m_s[1]-before[i].neutrals[0].velocity_m_s[1])/dt;
            error+=(measured/exact-1.).abs();count+=1.;
        }error/count
    }
    #[test]
    fn variable_viscosity_force_has_second_order_spatial_convergence() {
        let errors=[variable_viscosity_error(16),variable_viscosity_error(32),variable_viscosity_error(64)];
        for x in errors.windows(2){assert!(x[0]/x[1]>3.5,"{errors:?}");}
    }
    #[test]
    fn isolated_conduction_conserves_heat_and_increases_entropy() {
        let g=grid();let mut cells=cold(&g);
        for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{c.neutrals[s].temperature_ev=(300.+1000.*g.centers[i][0])*KB/EV_J;}}
        let entropy=|cells:&[Cell]|cells.iter().enumerate().map(|(i,c)|g.volume(i)*c.neutrals.iter().map(|s|1.5*s.number_density_m3*s.temperature_ev.ln()).sum::<f64>()).sum::<f64>();
        let initial_energy=gas_energy(&g,&cells);let before=entropy(&cells);
        let q=cells.iter().map(coefficients).collect::<Result<Vec<_>,_>>().unwrap();
        let mut report=Report::default();conduction(&g,&mut cells,&q,None,1e-4,&mut report).unwrap();
        close(gas_energy(&g,&cells),initial_energy,1e-10);assert!(entropy(&cells)>before);
        assert_eq!(report.wall_conductive_heat_j,0.);
    }
    #[test]
    fn non_dissipative_inner_slip_and_invalid_inputs_are_explicit() {
        let g=Grid::new(Geometry::PUBLISHED,72,34).unwrap();let mut c=cold(&g);let before=c[0].neutrals[0].temperature_ev;
        let lambda=vec![[g.geometry.cathode_radius*2.;2];c.len()];
        assert!(advance(&g,&mut c,1e-6,Some(&lambda)).is_err());assert_eq!(c[0].neutrals[0].temperature_ev,before);
        assert!(advance(&g,&mut c,-1.,None).is_err());
        let bad=vec![[0.;2];c.len()];assert!(advance(&g,&mut c,1e-6,Some(&bad)).is_err());
    }
}
