//! Sealed axisymmetric two-neutral Euler transport and local stiff exchange.
//! Cao–Acciarri Eqs. (33)–(39), IV (MUSCL, low-Mach flux, angular momentum):
//! https://arxiv.org/html/2611.37058v1#S3.SS7
//! This block has reflecting, adiabatic walls. Viscous stress, wall slip/jump,
//! conduction, reactions, plasma forces and the thermal force (40) are separate
//! operators; none is silently substituted by acoustic Rusanov diffusion.
use crate::discharge::Grid;
use crate::discharge_state::{Cell,EV_J,KB,MASSES};
use crate::discharge_exchange::{Input,Species};
use std::f64::consts::PI;
const GAMMA:f64=5./3.;
pub(crate) type Conserved=[[f64;5];2];
type Primitive=[[f64;5];2]; // log n, ur, omega, uz, log(kBT).
#[derive(Debug,Default)]
pub struct Report {
    pub substeps:usize,
    /// Trial Euler stages rejected for acoustic CFL or conserved-domain bounds.
    pub rejected_substeps:usize,
    /// Legacy backward-Euler kinetic loss, including its numerical damping heat.
    pub friction_heat_j:f64,
    pub thermal_force_work_j:f64,
    pub max_courant:f64,
    pub number_change:[f64;2],
    pub angular_momentum_change_kg_m2_s:f64,
    pub energy_change_j:f64,
}
/// Failure classification for transactional outer source-split step rejection.
#[derive(Debug,PartialEq)]
pub enum Error {
    /// Uncommitted transport cannot support sources, or local time cannot advance.
    StepTooLarge,
    /// Invalid input, unsupported material fit, or nonrepresentable accepted state.
    Domain(String),
}
impl From<String> for Error {fn from(error:String)->Self{Self::Domain(error)}}
impl From<&str> for Error {fn from(error:&str)->Self{Self::Domain(error.into())}}
impl From<OperatorError> for Error {fn from(error:OperatorError)->Self{Self::Domain(error.into())}}
impl std::fmt::Display for Error {
    fn fmt(&self,f:&mut std::fmt::Formatter<'_>)->std::fmt::Result {match self {
        Self::StepTooLarge=>f.write_str("neutral timestep cannot advance"),
        Self::Domain(message)=>f.write_str(message),
    }}
}
impl std::error::Error for Error {}
fn check_trial_time(elapsed:f64,h:f64)->Result<(),Error> {
    if !h.is_finite()||h<=0.{return Err("invalid neutral trial timestep".into());}
    if elapsed+h==elapsed{return Err(Error::StepTooLarge);}
    Ok(())
}
fn minmod(a:f64,b:f64)->f64 {if a*b<=0. {0.}else{a.signum()*a.abs().min(b.abs())}}
fn encode(c:&Cell,r:f64)->Conserved {std::array::from_fn(|s| {
    let n=c.neutrals[s];let rho=MASSES[s]*n.number_density_m3;let v=n.velocity_m_s;
    [rho,rho*v[0],rho*r*v[1],rho*v[2],1.5*n.number_density_m3*EV_J*n.temperature_ev+0.5*rho*v.iter().map(|v|v*v).sum::<f64>()]
})}
fn primitive(u:Conserved,r:f64)->Result<Primitive,String> {
    let mut out=[[0.;5];2];
    for s in 0..2 {
        let [rho,pr,l,pz,e]=u[s];
        if rho<=0. || !u[s].iter().all(|v|v.is_finite()) {return Err("nonpositive density/nonfinite conserved gas state".into());}
        let v=[pr/rho,l/(rho*r),pz/rho];
        let thermal=e-0.5*rho*v.iter().map(|v|v*v).sum::<f64>();
        let theta=thermal*MASSES[s]/(1.5*rho);
        if !theta.is_finite() || theta<=0. {return Err("nonpositive reconstructed gas internal energy".into());}
        out[s]=[(rho/MASSES[s]).ln(),v[0],v[1]/r,v[2],theta.ln()];
    }Ok(out)
}
// The center-based acoustic CFL does not bound reconstructed face-flux drain.
// Reject only finite trial states outside the Euler invariant domain; arithmetic
// failures remain errors rather than being hidden by indiscriminate retries.
fn admissible(g:&Grid,u:&[Conserved])->Result<bool,String> {
    if u.iter().flatten().flatten().any(|x|!x.is_finite()){
        return Err("nonfinite neutral Euler trial".into());
    }
    for (i,c) in u.iter().enumerate(){let r=g.centers[i][0];for s in c {
        let rho=s[0];if rho<=0.||s[4]<=0.{return Ok(false);}
        let kinetic=0.5*(s[1]/rho*s[1]+s[2]/(rho*r)*(s[2]/r)+s[3]/rho*s[3]);
        let internal=s[4]-kinetic;
        if !kinetic.is_finite()||!internal.is_finite(){return Err("unrepresentable neutral trial kinetic/internal energy".into());}
        if internal<=0.{return Ok(false);}
    }}Ok(true)
}
fn decode(u:Conserved,r:f64,c:&mut Cell)->Result<(),String> {
    let p=primitive(u,r)?;
    for s in 0..2 {c.neutrals[s].number_density_m3=u[s][0]/MASSES[s];
        c.neutrals[s].velocity_m_s=[p[s][1],p[s][2]*r,p[s][3]];
        c.neutrals[s].temperature_ev=p[s][4].exp()/EV_J;
    }c.validate()
}
fn inventories(g:&Grid,u:&[Conserved])->([f64;2],f64,f64) {
    let mut n=[0.;2];let mut l=0.;let mut e=0.;
    for (i,c) in u.iter().enumerate() {let vol=g.volume(i);for s in 0..2 {n[s]+=c[s][0]/MASSES[s]*vol;l+=c[s][2]*vol;e+=c[s][4]*vol;}}
    (n,l,e)
}
fn slopes(g:&Grid,p:&[Primitive])->[Vec<Primitive>;2] {
    let mut out=[vec![[[0.;5];2];p.len()],vec![[[0.;5];2];p.len()]];
    for z in 0..g.nz {for r in 0..g.nr {let Some(i)=g.index(r,z)else{continue};
        for axis in 0..2 {
            let near=if axis==0 {if r==0||r+1==g.nr{None}else{g.index(r-1,z).zip(g.index(r+1,z))}}
                else {if z==0||z+1==g.nz{None}else{g.index(r,z-1).zip(g.index(r,z+1))}};
            let Some((a,b))=near else{continue};let h=if axis==0{g.dr}else{g.dz};
            for s in 0..2 {for k in 0..5 {
                let mut left=p[i][s][k]-p[a][s][k];let mut right=p[b][s][k]-p[i][s][k];
                if axis==0&&k==0 {
                    let coefficient=MASSES[s]*p[i][s][2].powi(2)/(2.*p[i][s][4].exp());
                    left-=coefficient*(g.centers[i][0].powi(2)-g.centers[a][0].powi(2));
                    right-=coefficient*(g.centers[b][0].powi(2)-g.centers[i][0].powi(2));
                }
                out[axis][i][s][k]=minmod(left,right)/h;
            }}
        }
    }}out
}
#[derive(Debug)]
enum OperatorError {
    State(String),
    HydrostaticReconstruction,
}
impl From<String> for OperatorError {fn from(error:String)->Self{Self::State(error)}}
impl From<OperatorError> for String {fn from(error:OperatorError)->Self{match error{
    OperatorError::State(error)=>error,
    OperatorError::HydrostaticReconstruction=>"unrepresentable neutral hydrostatic reconstruction".into(),
}}}
fn reconstruct(p:Primitive,slope:Primitive,dx:f64,r:f64,rf:f64,axis:usize)->Result<Primitive,OperatorError> {
    let mut out=p;
    for s in 0..2 {for k in 0..5 {out[s][k]+=slope[s][k]*dx;}
        if axis==0 {
            out[s][0]+=MASSES[s]*p[s][2].powi(2)*(rf*rf-r*r)/(2.*p[s][4].exp());
            if !out[s][0].is_finite()||!out[s][0].exp().is_finite()||!(out[s][0]+out[s][4]).exp().is_finite(){
                return Err(OperatorError::HydrostaticReconstruction);
            }
        }
    }
    if out.iter().flatten().any(|v|!v.is_finite()){return Err(OperatorError::State("nonfinite neutral face reconstruction".into()));}
    Ok(out)
}
fn flux(left:Primitive,right:Primitive,r:f64,axis:usize)->Result<Conserved,String> {
    let mut density=[[0.;2];2];let mut pressure=[[0.;2];2];let mut sound=[[0.;2];2];
    let mut velocity=[[[0.;3];2];2];
    for (side,p) in [left,right].iter().enumerate() {for s in 0..2 {
        let n=p[s][0].exp();let theta=p[s][4].exp();
        density[side][s]=MASSES[s]*n;pressure[side][s]=n*theta;
        sound[side][s]=(GAMMA*theta/MASSES[s]).sqrt();
        velocity[side][s]=[p[s][1],r*p[s][2],p[s][3]];
    }}
    let total_p=pressure.map(|p|p.iter().sum::<f64>());
    let total_rho=density.map(|p|p.iter().sum::<f64>());
    let c=(GAMMA*(total_p[0]+total_p[1])/(total_rho[0]+total_rho[1])).sqrt();
    let mass_correction=-0.5*(total_p[1]-total_p[0])/c;
    let normal=if axis==0{0}else{2};let mut result=[[0.;5];2];
    for s in 0..2 {
        let un=0.5*(velocity[0][s][normal]+velocity[1][s][normal]);
        let share=(density[0][s]+density[1][s])/(total_rho[0]+total_rho[1]);
        let convective_mass=density[0][s]*un.max(0.)+density[1][s]*un.min(0.);
        let mass=convective_mass+share*mass_correction;
        // Advect with the complete mass flux: a donor switch then has zero weight.
        let donor=if mass>=0.{0}else{1};let p=if donor==0{left}else{right};let v=velocity[donor][s];
        let theta=p[s][4].exp();
        let energy=1.5*theta/MASSES[s]+0.5*v.iter().map(|v|v*v).sum::<f64>();
        result[s]=[mass,mass*v[0],mass*r*v[1],mass*v[2],mass*energy+0.5*(pressure[0][s]+pressure[1][s])*un];
        // Each side supplies its own Mach number, independent of the mass donor.
        let mach=(0..2).map(|side|(velocity[side][s][0].powi(2)+velocity[side][s][2].powi(2)).sqrt()/sound[side][s]).fold(0.,f64::max).min(1.);
        let damping=0.25*mach*(density[0][s]*sound[0][s]+density[1][s]*sound[1][s])*(velocity[1][s][normal]-velocity[0][s][normal]);
        result[s][if axis==0{1}else{3}]+=0.5*(pressure[0][s]+pressure[1][s])-damping;
        // Pressure-damping work uses the same face velocity, preserving total energy.
        result[s][4]-=damping*un;
    }
    if result.iter().flatten().any(|v|!v.is_finite()){return Err("nonfinite neutral face flux".into());}Ok(result)
}
fn operator(g:&Grid,u:&[Conserved])->Result<Vec<Conserved>,OperatorError> {
    let p=u.iter().enumerate().map(|(i,u)|primitive(*u,g.centers[i][0])).collect::<Result<Vec<_>,_>>()?;
    let slope=slopes(g,&p);let mut rhs=vec![[[0.;5];2];u.len()];
    for z in 0..g.nz {for r in 0..g.nr {let Some(i)=g.index(r,z)else{continue};let rc=g.centers[i][0];
        for axis in 0..2 {
            let h=if axis==0{g.dr}else{g.dz};
            for sign in [-1isize,1] {
                let neighbor=if axis==0 {let rr=r as isize+sign;if rr<0||rr>=g.nr as isize{None}else{g.index(rr as usize,z)}}
                    else {let zz=z as isize+sign;if zz<0||zz>=g.nz as isize{None}else{g.index(r,zz as usize)}};
                // Interior faces are visited from their lower-index cell only.
                if sign<0 && neighbor.is_some(){continue;}
                let rf=if axis==0{rc+sign as f64*h/2.}else{rc};
                let area=if axis==0{2.*PI*rf*g.dz}else{2.*PI*rc*g.dr};
                let local=reconstruct(p[i],slope[axis][i],sign as f64*h/2.,rc,rf,axis)?;
                let face=if let Some(j)=neighbor {
                    let other=reconstruct(p[j],slope[axis][j],-h/2.,g.centers[j][0],rf,axis)?;
                    flux(local,other,rf,axis)?
                }else{
                    // Sealed, free-slip, adiabatic boundary: pressure force only.
                    let mut f=[[0.;5];2];for s in 0..2 {f[s][if axis==0{1}else{3}]=(local[s][0]+local[s][4]).exp();}f
                };
                for s in 0..2 {for k in 0..5 {
                    rhs[i][s][k]-=sign as f64*area*face[s][k]/g.volume(i);
                    if let Some(j)=neighbor {rhs[j][s][k]+=area*face[s][k]/g.volume(j);}
                }}
            }
        }
        // Radial pressure geometry and centrifugal force, integrated using the
        // same hydrostatic face pressures as reconstruction (well balanced).
        for s in 0..2 {
            let pressure=(p[i][s][0]+p[i][s][4]).exp();
            let a=MASSES[s]*p[i][s][2].powi(2)/(2.*p[i][s][4].exp());
            let rm=rc-g.dr/2.;let rp=rc+g.dr/2.;
            let outer=(a*(rp*rp-rc*rc)).exp();let inner=(a*(rm*rm-rc*rc)).exp();
            let source=2.*PI*g.dz*pressure*(rp*outer-rm*inner)/g.volume(i);
            if !outer.is_finite()||!inner.is_finite()||!source.is_finite(){return Err(OperatorError::HydrostaticReconstruction);}
            rhs[i][s][1]+=source;
        }
    }}
    if rhs.iter().flatten().flatten().any(|v|!v.is_finite()){return Err(OperatorError::State("nonfinite neutral spatial derivative".into()));}
    Ok(rhs)
}
/// Conservative neutral spatial rates at one declared state. This does not
/// advance time or apply any plasma, exchange, viscosity, or thermal source.
pub(crate) fn spatial_rates(g:&Grid,cells:&[Cell])->Result<Vec<Conserved>,Error> {
    if cells.len()!=g.centers.len(){return Err("neutral spatial grid/state mismatch".into());}
    for cell in cells {cell.validate()?;}
    let u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
    match operator(g,&u) {
        Ok(rate)=>Ok(rate),
        Err(OperatorError::HydrostaticReconstruction)=>Err(Error::StepTooLarge),
        Err(OperatorError::State(message))=>Err(Error::Domain(message)),
    }
}
/// State corresponding to the conservative variables used by spatial_rates.
pub(crate) fn conservative_state(g:&Grid,cells:&[Cell])->Vec<Conserved> {
    cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect()
}
// The sole pair-exchange owner. The implicit relative-mode solve is applied
// after the completed SSP transport state, so no final average reintroduces
// unrelaxed velocity. The optional force is on H; D receives its opposite.
fn pair_state(c:Conserved,radius:f64)->Result<([Species;2],f64),String> {
    let p=primitive(c,radius)?;
    let species=std::array::from_fn(|s|Species {number_density_m3:c[s][0]/MASSES[s],mass_kg:MASSES[s],
        velocity_m_s:[p[s][1],radius*p[s][2],p[s][3]],thermal_energy_j:p[s][4].exp()});
    let mixture_t=species.iter().map(|s|s.number_density_m3*s.thermal_energy_j).sum::<f64>()
        /(species.iter().map(|s|s.number_density_m3).sum::<f64>()*KB);
    Ok((species,mixture_t))
}
fn source_supported(g:&Grid,u:&[Conserved])->Result<bool,String> {
    for (i,c) in u.iter().enumerate(){
        let (species,t)=pair_state(*c,g.centers[i][0])?;
        if !Input::bruno_temperatures(species,t)?.into_iter().all(crate::hydrogen::Transport::supports_temperature){return Ok(false);}
    }Ok(true)
}
/// Whether the cell state lies within every Bruno exchange-temperature fit.
/// This checks the same encoded mixture/reduced temperatures as the source step.
pub fn supports_exchange(g:&Grid,cells:&[Cell])->Result<bool,String> {
    if cells.len()!=g.centers.len(){return Err("invalid gas grid/state length".into());}
    for cell in cells {cell.validate()?;}
    let u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
    source_supported(g,&u)
}
fn check_trial_sources(g:&Grid,u:&[Conserved])->Result<(),Error> {
    if !source_supported(g,u)?{return Err(Error::StepTooLarge);}
    Ok(())
}
#[derive(Clone,Copy,PartialEq)]
enum ExchangeOwnership {
    None,
    FullPair,
    // The coupled source owns azimuthal momentum and thermal relaxation.
    Meridional,
}
#[cfg(test)]
fn exchange(g:&Grid,u:&mut[Conserved],dt:f64,forces:Option<&[[f64;3]]>)->Result<(f64,f64),String> {
    exchange_owned(g,u,dt,forces,ExchangeOwnership::FullPair)
}
fn exchange_owned(g:&Grid,u:&mut[Conserved],dt:f64,forces:Option<&[[f64;3]]>,ownership:ExchangeOwnership)->Result<(f64,f64),String> {
    if ownership==ExchangeOwnership::None {return Ok((0.0,0.0));}
    let mut heat=0.;let mut work=0.;for (i,c) in u.iter_mut().enumerate() {
        let radius=g.centers[i][0];
        let (species,mixture_t)=pair_state(*c,radius)?;
        let pair=Input::from_bruno(species,mixture_t)?;
        let result=if let Some(forces)=forces {
            let rho=[c[0][0],c[1][0]];let reduced=rho[0].min(rho[1])/(1.+rho[0].min(rho[1])/rho[0].max(rho[1]));
            let x=dt*(pair.friction_kg_m3_s/reduced);let keep=1./(1.+x);
            let remove=if x<=1.{x/(1.+x)}else{1./(1.+1./x)};
            let mut advanced=species;let mut dissipated=0.;let mut source_work=0.;
            for axis in 0..3 {
                if ownership==ExchangeOwnership::Meridional && axis==1 {continue;}
                let old=species[0].velocity_m_s[axis]-species[1].velocity_m_s[axis];
                let slip=keep*old+remove*forces[i][axis]/pair.friction_kg_m3_s;
                let share=[rho[1]/(rho[0]+rho[1]),rho[0]/(rho[0]+rho[1])];
                let mean=share[1]*species[0].velocity_m_s[axis]+share[0]*species[1].velocity_m_s[axis];
                advanced[0].velocity_m_s[axis]=mean+share[0]*slip;
                advanced[1].velocity_m_s[axis]=mean-share[1]*slip;
                // Exact backward-Euler work identity, including numerical damping.
                source_work+=dt*forces[i][axis]*slip;
                dissipated+=dt*pair.friction_kg_m3_s*slip*slip+0.5*reduced*(slip-old).powi(2);
            }
            for s in 0..2 {advanced[s].thermal_energy_j+=dissipated*MASSES[1-s]/(MASSES[0]+MASSES[1])/(1.5*species[s].number_density_m3);}
            heat+=dissipated*g.volume(i);work+=source_work*g.volume(i);
            Input{species:advanced,friction_kg_m3_s:0.,thermal_conductance_m3_s:if ownership==ExchangeOwnership::FullPair {pair.thermal_conductance_m3_s}else{0.}}.advance(dt)?
        }else{
            let result=pair.advance(dt)?;heat+=result.kinetic_energy_removed_j_m3*g.volume(i);result
        };
        for s in 0..2 {let v=result.species[s].velocity_m_s;let rho=c[s][0];
            c[s][1]=rho*v[0];c[s][2]=rho*radius*v[1];c[s][3]=rho*v[2];
            c[s][4]=1.5*result.species[s].number_density_m3*result.species[s].thermal_energy_j+0.5*rho*v.iter().map(|v|v*v).sum::<f64>();
        }
    }
    if !heat.is_finite()||!work.is_finite(){return Err("unrepresentable neutral pair work/heat".into());}
    Ok((heat,work))
}
fn rate(g:&Grid,u:&[Conserved])->Result<f64,String> {
    let mut maxrate:f64=0.;for (i,c) in u.iter().enumerate(){let p=primitive(*c,g.centers[i][0])?;for s in 0..2 {
        let sound=(GAMMA*p[s][4].exp()/MASSES[s]).sqrt();
        maxrate=maxrate.max((p[s][1].abs()+sound)/g.dr+(p[s][3].abs()+sound)/g.dz);
    }}Ok(maxrate)
}
/// SSPRK2 transport with CFL <= 0.4 followed by exactly one implicit pair
/// exchange per acoustic substep. This transport/exchange split is first-order
/// in time for the coupled system; the explicit transport itself is SSPRK2.
/// Both Euler stages must preserve positive density/internal energy; finite
/// violations reduce the trial timestep. Updates are transactional.
/// No positivity floor or replacement flux is applied to failed states.
pub fn advance(g:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,String> {
    advance_impl(g,cells,dt,false,ExchangeOwnership::FullPair,None).map_err(|error|error.to_string())
}
/// As `advance`, including Eq.(40)'s thermal force in the same implicit pair
/// solve. Its reported work is an explicit source until Dufour closure exists.
pub fn advance_with_thermal_force(g:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,String> {
    advance_with_thermal_force_checked(g,cells,dt).map_err(|error|error.to_string())
}
/// Typed transactional entry point. `StepTooLarge` permits an outer split-step
/// retry from its unchanged input; `Domain` must not be retried indiscriminately.
pub fn advance_with_thermal_force_checked(g:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,Error> {
    advance_impl(g,cells,dt,true,ExchangeOwnership::FullPair,None)
}
/// Acoustic transport with radial/axial pair exchange and thermal force.
/// The coupled source owns azimuthal exchange and HD thermal relaxation.
/// Friction heat retains the legacy backward-Euler convention, including numerical damping.
pub fn advance_acoustic_with_thermal_force_checked(g:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,Error> {
    advance_impl(g,cells,dt,true,ExchangeOwnership::Meridional,None)
}
/// Pressure/advection only: SSPRK2 neutral Euler transport with reflecting,
/// adiabatic walls. The common momentum/thermal endpoint owns all H/D exchange
/// and thermal-force work. No collision fit is evaluated by this operator.
pub fn advance_acoustic_only_checked(g:&Grid,cells:&mut[Cell],dt:f64)->Result<Report,Error> {
    advance_impl(g,cells,dt,false,ExchangeOwnership::None,None)
}
/// Run a neutral-only operator after each accepted acoustic transport/exchange
/// substep, before checking source support for the next substep. The callback
/// receives local cells with plasma fields held fixed; only neutral updates feed
/// back into the integrator. Those updates and the whole advance roll back on
/// failure. Side effects captured by the callback must be committed by callers
/// only after this function succeeds. Inventory changes include its updates.
pub fn advance_with_thermal_force_and_substep_checked(
    g:&Grid,cells:&mut[Cell],dt:f64,
    after_exchange:&mut dyn FnMut(&mut[Cell],f64)->Result<(),String>,
)->Result<Report,Error> {
    advance_impl(g,cells,dt,true,ExchangeOwnership::FullPair,Some(after_exchange))
}
fn advance_impl(g:&Grid,cells:&mut[Cell],dt:f64,include_thermal_force:bool,ownership:ExchangeOwnership,
    mut after_exchange:Option<&mut dyn FnMut(&mut[Cell],f64)->Result<(),String>>,
)->Result<Report,Error> {
    if cells.len()!=g.centers.len() || !dt.is_finite()||dt<0.{return Err("invalid gas grid/state length or timestep".into());}
    for c in cells.iter(){c.validate()?;}
    let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
    if ownership!=ExchangeOwnership::None && !source_supported(g,&u)?{return Err("accepted neutral state exceeds Bruno temperature fit domain".into());}
    let before=inventories(g,&u);let mut report=Report::default();let mut elapsed=0.;
    while elapsed<dt {
        if report.substeps+report.rejected_substeps>=1_000_000{return Err("neutral CFL subcycle budget exceeded".into());}
        if ownership!=ExchangeOwnership::None && !source_supported(g,&u)?{return Err("accepted neutral state exceeds Bruno temperature fit domain".into());}
        let r=rate(g,&u)?;let mut h=(0.35/r).min(dt-elapsed);
        let rhs=operator(g,&u)?;
        // Trial stages are recomputed from the unchanged accepted state. Only
        // timestep changes are allowed: acoustic growth rescales h, finite
        // invariant-domain violations halve h, and other errors propagate.
        let (second,stage_courant)=loop {
            check_trial_time(elapsed,h)?;
            let mut first=u.clone();
            for i in 0..u.len(){for s in 0..2 {for k in 0..5 {first[i][s][k]+=h*rhs[i][s][k];}}}
            let mut next_h=h/2.;
            if admissible(g,&first)? {
                let stage_rate=rate(g,&first)?;let stage_courant=h*stage_rate;
                if stage_courant<=0.4 {
                    match operator(g,&first) {
                        Ok(rhs)=>{
                            let mut second=first.clone();
                            for i in 0..u.len(){for s in 0..2 {for k in 0..5 {second[i][s][k]+=h*rhs[i][s][k];}}}
                            if admissible(g,&second)? {
                                let averaged:Vec<Conserved>=u.iter().zip(&second).map(|(old,new)|
                                    std::array::from_fn(|s|std::array::from_fn(|k|0.5*old[s][k]+0.5*new[s][k]))).collect();
                                // This unaccepted transported state must support all
                                // local source fits before force/exchange evaluation.
                                // Roll back the outer split step: local acoustic
                                // retries cannot refresh its frozen source history.
                                if ownership!=ExchangeOwnership::None {check_trial_sources(g,&averaged)?;}
                                break(second,stage_courant);
                            }
                        }
                        // Only this unaccepted trial's hydrostatic derivative
                        // domain is retryable. Accepted-state errors propagate.
                        Err(OperatorError::HydrostaticReconstruction)=>{},
                        Err(error)=>return Err(error.into()),
                    }
                }else{next_h=0.35/stage_rate;}
            }
            report.rejected_substeps+=1;
            if report.substeps+report.rejected_substeps>=1_000_000{return Err("neutral CFL subcycle budget exceeded".into());}
            h=next_h;
        };
        for i in 0..u.len(){for s in 0..2 {for k in 0..5 {u[i][s][k]=0.5*u[i][s][k]+0.5*second[i][s][k];}}primitive(u[i],g.centers[i][0])?;}
        let forces=if include_thermal_force {
            let mut state=cells.to_vec();for (i,c) in state.iter_mut().enumerate(){decode(u[i],g.centers[i][0],c)?;}
            Some(crate::discharge_neutral_diffusion::thermal_force(g,&state)?)
        }else{None};
        let (heat,work)=exchange_owned(g,&mut u,h,forces.as_deref(),ownership)?;
        if let Some(callback)=after_exchange.as_mut(){
            let mut local=cells.to_vec();
            for (i,c) in local.iter_mut().enumerate(){decode(u[i],g.centers[i][0],c)?;}
            callback(&mut local,h)?;
            for (i,c) in local.iter().enumerate(){c.validate()?;u[i]=encode(c,g.centers[i][0]);}
        }
        report.friction_heat_j+=heat;report.thermal_force_work_j+=work;
        report.max_courant=report.max_courant.max((h*r).max(stage_courant));
        elapsed+=h;report.substeps+=1;
    }
    let after=inventories(g,&u);report.number_change=std::array::from_fn(|s|after.0[s]-before.0[s]);
    report.angular_momentum_change_kg_m2_s=after.1-before.1;report.energy_change_j=after.2-before.2;
    let mut updated=cells.to_vec();for (i,c) in updated.iter_mut().enumerate(){decode(u[i],g.centers[i][0],c)?;}
    cells.copy_from_slice(&updated);Ok(report)
}

#[cfg(test)]
mod tests {
    // Unequal thermal and tangential states expose finite donor-switch jumps.
    fn face_states(axis:usize,un:f64)->(Primitive,Primitive) {
        let normal=if axis==0{1}else{3};
        let tangent=if axis==0{3}else{1};
        let mut left=[[0.;5];2];let mut right=left;
        for s in 0..2 {
            left[s]=[(1e19_f64).ln(),0.,700.,0.,(0.04*EV_J).ln()];
            right[s]=[(2e19_f64).ln(),0.,-900.,0.,(0.09*EV_J).ln()];
            left[s][normal]=un-30.;right[s][normal]=un+30.;
            left[s][tangent]=100.;right[s][tangent]=300.;
        }
        (left,right)
    }
    fn face_continuity(axis:usize,center:f64) {
        let mut jumps=Vec::new();
        for eps in [1e-2,1e-3,1e-4] {
            let (l,r)=face_states(axis,center-eps);let minus=flux(l,r,0.12,axis).unwrap();
            let (l,r)=face_states(axis,center+eps);let plus=flux(l,r,0.12,axis).unwrap();
            let mut jump:f64=0.;
            for s in 0..2 {
                let rho=MASSES[s]*1e19;let c=(GAMMA*0.09*EV_J/MASSES[s]).sqrt();
                let scales=[rho*c,rho*c*c,rho*0.12*c*c,rho*c*c,rho*c*c*c];
                for k in 0..5 {jump=jump.max((plus[s][k]-minus[s][k]).abs()/scales[k]);}
            }
            eprintln!("axis={axis} center={center:e} eps={eps:e} normalized_jump={jump:e}");
            jumps.push(jump);
        }
        assert!(jumps[1]<0.15*jumps[0] && jumps[2]<0.15*jumps[1],"face jump must scale with epsilon: {jumps:?}");
    }
    #[test]
    fn face_flux_continuous_at_zero_velocity() {
        for axis in 0..2 {face_continuity(axis,0.);}
    }
    #[test]
    fn face_flux_continuous_at_zero_total_mass() {
        for axis in 0..2 {
            let (l,r)=face_states(axis,0.);let f=flux(l,r,0.12,axis).unwrap();
            // Correction is velocity independent; the positive root uses rho_left.
            let center=-f[0][0]/(MASSES[0]*l[0][0].exp());
            let (l,r)=face_states(axis,center);let f=flux(l,r,0.12,axis).unwrap();
            for s in 0..2 {assert!(f[s][0].abs()<1e-12*MASSES[s]*1e19*center.abs());}
            face_continuity(axis,center);
        }
    }
    #[test]
    fn face_flux_normal_reversal_symmetry() {
        for axis in 0..2 {for un in [-200.,0.,200.] {
            let (mut l,mut r)=face_states(axis,un);let f=flux(l,r,0.12,axis).unwrap();
            let normal=if axis==0{1}else{3};
            for s in 0..2 {l[s][normal]*=-1.;r[s][normal]*=-1.;}
            let reversed=flux(r,l,0.12,axis).unwrap();
            for s in 0..2 {for k in 0..5 {
                let expected=if k==normal{f[s][k]}else{-f[s][k]};
                assert!((reversed[s][k]-expected).abs()<=1e-12*f[s][k].abs().max(1e-30));
            }}
        }}
    }
    #[test]
    fn face_flux_moving_equal_state_is_physical_euler_flux() {
        // At r=2 m, v=(3,5,-4) m/s has |v|^2=50. Choose rho=(2,7)
        // and kBT/m=(8,12), so p=(16,84), E=(74,301) in SI units.
        // Euler energy transport is (E+p)un=(90,385)un; angular
        // momentum density is rho*r*v_phi=10rho. No flux helpers form U.
        let state:Primitive=std::array::from_fn(|s| {
            let rho=[2.,7.][s];let thermal=[8.,12.][s];
            [(rho/MASSES[s]).ln(),3.,2.5,-4.,(MASSES[s]*thermal).ln()]
        });
        let expected=[
            [[6.,34.,60.,-24.,270.],[21.,147.,210.,-84.,1155.]],
            [[-8.,-24.,-80.,48.,-360.],[-28.,-84.,-280.,196.,-1540.]],
        ];
        for axis in 0..2 {
            let actual=flux(state,state,2.,axis).unwrap();
            for s in 0..2 {for k in 0..5 {
                assert!(norm(actual[s][k],expected[axis][s][k])<2e-13,
                    "Euler axis={axis} species={s} component={k}: {:?}",actual[s]);
            }}
        }
    }
    #[test]
    fn face_flux_unequal_profiles_have_independent_mass_and_donor_values() {
        // SI fixture: rho_L=(1,3), rho_R=(3,1); kBT/m=60 left,
        // 240 right. Thus species sound speeds are 10 and 20 m/s,
        // p_L=(60,180), p_R=(720,240), and mixture c=sqrt(250).
        // Total pressure jump=720; each species receives correction
        // -180/sqrt(250). Positive-velocity roots are a and a/3.
        let a=180./250_f64.sqrt();
        let roots=[a,a/3.];
        assert!(roots[1]<6. && 6.<roots[0]);
        for axis in 0..2 {
            let normal=if axis==0{1}else{3};
            let tangent=if axis==0{3}else{1};
            for un in [-6_f64,0.,roots[1],6.,roots[0]] {
                let mut left:Primitive=std::array::from_fn(|s|
                    [([1.,3.][s]/MASSES[s]).ln(),0.,2.5,0.,(60.*MASSES[s]).ln()]);
                let mut right:Primitive=std::array::from_fn(|s|
                    [([3.,1.][s]/MASSES[s]).ln(),0.,-1.,0.,(240.*MASSES[s]).ln()]);
                for s in 0..2 {
                    left[s][normal]=un-2.;right[s][normal]=un+2.;
                    left[s][tangent]=3.;right[s][tangent]=7.;
                }
                let actual=flux(left,right,2.,axis).unwrap();
                // rho_L max(un,0)+rho_R min(un,0), evaluated explicitly
                // for each species, independently of its transported donor.
                let convective=if un>=0. {[un,3.*un]}else{[3.*un,un]};
                for s in 0..2 {
                    assert!((actual[s][0]-convective[s]+a).abs()<2e-12,
                        "mass axis={axis} species={s} un={un}: {:?}",actual[s]);
                }
                if un!=6. {continue;}
                assert!(actual[0][0]<0. && actual[1][0]>0.);
                // At un=6, left/right normal velocities are 4/8 and
                // meridional speeds 5/sqrt(113). Mach=max(1/2,sqrt(113)/20).
                // Damping is (70,50)*Mach; mean pressures are (390,210).
                // Species 0 takes RIGHT: v_n=8, v_t=7, r*v_phi=-4,
                // e=360+(64+49+4)/2=418.5. Species 1 takes LEFT:
                // v_n=4, v_t=3, r*v_phi=10, e=90+(16+9+25)/2=115.
                let mass=[6.-a,18.-a];
                let damping=[70.,50.].map(|d|d*113_f64.sqrt()/20.);
                for s in 0..2 {
                    let normal_transport=mass[s]*[8.,4.][s];
                    let tangent_transport=mass[s]*[7.,3.][s];
                    let pressure=[390.,210.][s];
                    let expected_normal=normal_transport+pressure-damping[s];
                    assert!(norm(actual[s][normal],expected_normal)<2e-13);
                    assert!(norm(actual[s][tangent],tangent_transport)<2e-13);
                    assert!(norm(actual[s][2],mass[s]*[-4.,10.][s])<2e-13);
                    let transported_energy=mass[s]*[418.5,115.][s];
                    let pressure_work=6.*pressure;let damping_work=6.*damping[s];
                    assert!(norm(actual[s][4],transported_energy+pressure_work-damping_work)<2e-13);
                }
            }
        }
    }
    use super::*;
    use crate::discharge::Geometry;
    fn grid(n:usize)->Grid {Grid::new(Geometry{radius:0.18,length:0.425,cathode_radius:0.,cathode_length:0.},n,n).unwrap()}
    fn cold(g:&Grid)->Vec<Cell>{vec![Cell::published_cold();g.centers.len()]}
    fn norm(a:f64,b:f64)->f64{(a-b).abs()/a.abs().max(b.abs()).max(1e-100)}
    #[test]
    fn acoustic_only_does_not_relax_species_temperatures_or_require_collision_fit() {
        let g=grid(4);let mut cells=cold(&g);
        for c in &mut cells {c.neutrals[0].temperature_ev=10.0*KB/EV_J;c.neutrals[1].temperature_ev=20.0*KB/EV_J;}
        let before=cells.clone();assert!(!supports_exchange(&g,&cells).unwrap());
        let report=advance_acoustic_only_checked(&g,&mut cells,1e-8).unwrap();
        assert_eq!(report.friction_heat_j,0.0);assert_eq!(report.thermal_force_work_j,0.0);
        for (a,b) in cells.iter().zip(before) {for s in 0..2 {
            assert!((a.neutrals[s].temperature_ev/b.neutrals[s].temperature_ev-1.0).abs()<1e-13);
        }}
    }
    #[test]
    fn acoustic_composition_transport_preserves_explicit_ion_isotope_inventory() {
        let g=grid(4);let mut cells=cold(&g);
        for (i,c) in cells.iter_mut().enumerate() {
            c.neutrals[0].number_density_m3*=1.0+0.1*i as f64;
            c.electron_density_m3=1e20*(1.0+0.1*i as f64);
        }
        let before=crate::discharge_population_transport::represented_isotope_inventory(&g,&cells);
        let report=advance_acoustic_only_checked(&g,&mut cells,1e-6).unwrap();
        let after=crate::discharge_population_transport::represented_isotope_inventory(&g,&cells);
        let change:[f64;2]=std::array::from_fn(|s|after[s]-before[s]);
        assert!(change[0].abs()<1e-13*before[0]);
        assert!((change[0]+change[1]).abs()<1e-13*(before[0]+before[1]));
        for s in 0..2 {assert!(report.number_change[s].abs()<1e-13*before[s]);}
        assert!((change[0]*MASSES[0]+change[1]*MASSES[1]).abs()<1e-13*(before[0]*MASSES[0]+before[1]*MASSES[1]));
    }
    #[test]
    fn acoustic_only_conserves_sealed_inventories_and_rolls_back_invalid_time() {
        let g=grid(4);let mut cells=cold(&g);
        for (i,c) in cells.iter_mut().enumerate() {
            c.neutrals[0].temperature_ev*=1.0+0.02*i as f64;
            c.neutrals[0].velocity_m_s[2]=3.0;c.neutrals[1].velocity_m_s[2]=-2.0;
        }
        let initial=inventories(&g,&cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect::<Vec<_>>());
        let report=advance_acoustic_only_checked(&g,&mut cells,1e-8).unwrap();
        for s in 0..2 {assert!(report.number_change[s].abs()<1e-13*initial.0[s]);}
        assert!(report.energy_change_j.abs()<1e-13*initial.2);
        assert_eq!(report.friction_heat_j,0.0);assert_eq!(report.thermal_force_work_j,0.0);
        let before=cells.clone();assert!(advance_acoustic_only_checked(&g,&mut cells,-1.0).is_err());assert_eq!(cells,before);
    }
    #[test]
    fn uniform_rest_is_an_equilibrium() {
        let g=grid(12);let mut c=cold(&g);let before=c.clone();let report=advance(&g,&mut c,1e-7).unwrap();
        assert!(report.max_courant<=0.4*(1.+1e-14));
        for (a,b) in c.iter().zip(before){for s in 0..2 {
            assert!(norm(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3)<1e-13);
            assert!(a.neutrals[s].velocity_m_s.iter().all(|u|u.abs()<1e-10));
            assert!(norm(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev)<1e-13);
        }}
    }
    #[test]
    fn isothermal_rigid_rotation_is_well_balanced() {
        let g=grid(18);let mut c=cold(&g);let omega=12000.;
        for (i,cell) in c.iter_mut().enumerate(){let r=g.centers[i][0];for s in 0..2 {
            cell.neutrals[s].velocity_m_s[1]=omega*r;
            cell.neutrals[s].number_density_m3*= (MASSES[s]*omega*omega*r*r/(2.*KB*300.)).exp();
        }}
        let before=c.clone();advance(&g,&mut c,2e-7).unwrap();
        for (a,b) in c.iter().zip(before){for s in 0..2 {
            assert!(norm(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3)<2e-12);
            assert!(a.neutrals[s].velocity_m_s[0].abs()<1e-8);
            assert!(norm(a.neutrals[s].velocity_m_s[1],b.neutrals[s].velocity_m_s[1])<2e-12);
        }}
    }
    #[test]
    fn sealed_species_number_angular_momentum_and_energy() {
        let g=Grid::new(Geometry::PUBLISHED,72,34).unwrap();let mut c=cold(&g);
        for (i,cell) in c.iter_mut().enumerate(){let [r,z]=g.centers[i];for s in 0..2 {
            cell.neutrals[s].number_density_m3*=1.+0.02*(8.*r+3.*z).sin();
            cell.neutrals[s].velocity_m_s=[2.*(r/0.18*PI).sin(),r*(200.+s as f64*20.),3.*(z/0.425*PI).sin()];
        }}
        let before:Vec<_>=c.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();let totals=inventories(&g,&before);
        let report=advance(&g,&mut c,2e-7).unwrap();
        for s in 0..2 {assert!(report.number_change[s].abs()/totals.0[s]<2e-13);}
        assert!(report.angular_momentum_change_kg_m2_s.abs()/totals.1.abs()<2e-13);
        assert!(report.energy_change_j.abs()/totals.2.abs()<2e-13);
        assert!(report.friction_heat_j>0.);
    }
    fn derivative_error(n:usize)->f64 {
        let g=grid(n);let mut c=cold(&g);let alpha=1.;let velocity=100.;
        for (i,cell) in c.iter_mut().enumerate(){let z=g.centers[i][1];for s in 0..2 {
            cell.neutrals[s].number_density_m3*=(alpha*z).exp();
            cell.neutrals[s].temperature_ev*=(-alpha*z).exp();
            cell.neutrals[s].velocity_m_s[2]=velocity;
        }}
        let u:Vec<_>=c.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();let rhs=operator(&g,&u).unwrap();
        let mut error=0.;let mut count=0.;for z in 2..g.nz-2 {for r in 2..g.nr-2 {let i=g.index(r,z).unwrap();
            let exact=-velocity*alpha*u[i][0][0];error+=((rhs[i][0][0]-exact)/exact).abs();count+=1.;
        }}error/count
    }
    #[test]
    fn smooth_advection_reconstruction_is_second_order() {
        let error=[derivative_error(12),derivative_error(24),derivative_error(48)];
        for x in error.windows(2){assert!(x[0]/x[1]>3.8,"{error:?}");}
    }
    #[test]
    fn pressure_stabilization_does_not_diffuse_static_composition() {
        let theta=KB*300.;let mut a=[[0.;5];2];let mut b=a;
        for s in 0..2 {a[s]=[(1e21_f64).ln(),0.,0.,0.,theta.ln()];b[s]=[((if s==0{1.3}else{0.7})*1e21_f64).ln(),0.,0.,0.,theta.ln()];}
        let f=flux(a,b,0.1,0).unwrap();for s in 0..2 {assert!(f[s][0].abs()<1e-16);}
    }
    #[test]
    fn masked_cathode_rotating_equilibrium_and_zero_step() {
        let g=Grid::new(Geometry::PUBLISHED,72,34).unwrap();let mut cells=cold(&g);let omega=6000.;
        for (i,cell) in cells.iter_mut().enumerate(){let r=g.centers[i][0];for s in 0..2 {
            cell.neutrals[s].velocity_m_s[1]=omega*r;
            cell.neutrals[s].number_density_m3*=(MASSES[s]*omega*omega*r*r/(2.*KB*300.)).exp();
        }}
        let before=cells.clone();let zero=advance(&g,&mut cells,0.).unwrap();assert_eq!(zero.substeps,0);
        advance(&g,&mut cells,1e-7).unwrap();
        for (a,b) in cells.iter().zip(before){for s in 0..2 {
            assert!(norm(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3)<2e-12);
            assert!(a.neutrals[s].velocity_m_s[0].abs()<1e-8);
            assert!(a.neutrals[s].velocity_m_s[2].abs()<1e-8);
        }}
    }
    fn homogeneous_pair(g:&Grid,density_scale:f64)->Vec<Cell> {
        let mut cells=cold(g);for c in &mut cells {for s in 0..2 {
            c.neutrals[s].number_density_m3*=density_scale;
            c.neutrals[s].temperature_ev=(300.+100.*s as f64)*KB/EV_J;
            c.neutrals[s].velocity_m_s[2]=if s==0{100.}else{-30.};
        }}cells
    }
    fn pair_input(c:&Cell)->Input {
        let species=std::array::from_fn(|s|Species{number_density_m3:c.neutrals[s].number_density_m3,mass_kg:MASSES[s],
            velocity_m_s:c.neutrals[s].velocity_m_s,thermal_energy_j:c.neutrals[s].temperature_ev*EV_J});
        let t=species.iter().map(|s|s.number_density_m3*s.thermal_energy_j).sum::<f64>()/(c.neutral_density()*KB);
        Input::from_bruno(species,t).unwrap()
    }
    #[test]
    fn meridional_exchange_leaves_theta_and_thermal_relaxation_to_coupled_source() {
        let g=grid(6);let mut cells=homogeneous_pair(&g,1.);let dt=1e-8;
        for cell in &mut cells {for s in 0..2 {
            cell.neutrals[s].velocity_m_s=[0.,if s==0 {80.}else{-20.},0.];
        }}
        let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let before=u.clone();
        let (heat,work)=exchange_owned(&g,&mut u,dt,Some(&vec![[0.;3];cells.len()]),ExchangeOwnership::Meridional).unwrap();
        assert_eq!((heat,work),(0.,0.));
        for (i,c) in u.iter().enumerate(){let a=primitive(*c,g.centers[i][0]).unwrap();let b=primitive(before[i],g.centers[i][0]).unwrap();
            for s in 0..2 {assert!(norm(a[s][2],b[s][2])<1e-14);assert!(norm(a[s][4],b[s][4])<1e-14);}
        }
        // With zero velocity, homogeneous acoustic transport contributes no source.
        for cell in &mut cells {for neutral in &mut cell.neutrals {neutral.velocity_m_s=[0.;3];}}
        let before=cells.clone();let report=advance_acoustic_with_thermal_force_checked(&g,&mut cells,dt).unwrap();
        assert_eq!(report.substeps,1);
        for (a,b) in cells.iter().zip(before){for s in 0..2 {
            assert!(norm(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev)<1e-12);
        }}
    }
    #[test]
    fn meridional_exchange_relaxes_slip_and_closes_work_ledger() {
        let g=grid(6);let mut cells=cold(&g);let dt=1e-7;
        for cell in &mut cells {cell.neutrals[0].velocity_m_s=[100.,80.,50.];cell.neutrals[1].velocity_m_s=[-30.,-20.,-10.];}
        let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let before=inventories(&g,&u);let forces=vec![[100.,0.,0.];cells.len()];
        let (heat,work)=exchange_owned(&g,&mut u,dt,Some(&forces),ExchangeOwnership::Meridional).unwrap();
        let after=inventories(&g,&u);assert!(heat>0.);
        assert!((after.2-before.2-work).abs()<1e-12*before.2);
        assert!(norm(after.1,before.1)<1e-14);
        for (i,c) in u.iter().enumerate(){let p=primitive(*c,g.centers[i][0]).unwrap();
            assert!((p[0][3]-p[1][3]).abs()<60.);
            assert!((p[0][1]-p[1][1]).abs()<130.);
            assert!((g.centers[i][0]*(p[0][2]-p[1][2])-100.).abs()<1e-12);
        }
    }
    #[test]
    fn homogeneous_full_step_has_one_backward_euler_exchange() {
        let g=grid(8);let mut cells=homogeneous_pair(&g,1.);let dt=1e-8;
        let input=pair_input(&cells[0]);let expected=input.advance(dt).unwrap();
        let rho=input.species.map(|s|s.mass_kg*s.number_density_m3);
        let multiplier=1./(1.+dt*input.friction_kg_m3_s*(1./rho[0]+1./rho[1]));
        let report=advance_with_thermal_force(&g,&mut cells,dt).unwrap();assert_eq!(report.substeps,1);
        let center=cells[g.index(4,4).unwrap()];
        for s in 0..2 {
            assert!(norm(center.neutrals[s].velocity_m_s[2],expected.species[s].velocity_m_s[2])<1e-12);
            assert!(norm(center.neutrals[s].temperature_ev,expected.species[s].thermal_energy_j/EV_J)<1e-12);
        }
        assert!(norm(center.neutrals[0].velocity_m_s[2]-center.neutrals[1].velocity_m_s[2],130.*multiplier)<1e-12);
    }
    #[test]
    fn stiff_exchange_final_state_does_not_reintroduce_half_initial_slip() {
        let g=grid(8);let mut cells=homogeneous_pair(&g,1e12);let dt=1e-8;
        let input=pair_input(&cells[0]);let rho=input.species.map(|s|s.mass_kg*s.number_density_m3);
        let expected_slip=130./(1.+dt*input.friction_kg_m3_s*(1./rho[0]+1./rho[1]));
        let report=advance(&g,&mut cells,dt).unwrap();assert_eq!(report.substeps,1);
        let c=cells[g.index(4,4).unwrap()];let slip=c.neutrals[0].velocity_m_s[2]-c.neutrals[1].velocity_m_s[2];
        assert!(slip.abs()<1e-8);assert!((slip-expected_slip).abs()<1e-12);
        assert!((c.neutrals[0].temperature_ev-c.neutrals[1].temperature_ev).abs()<1e-12);
    }
    #[test]
    fn forced_pair_matches_single_implicit_relative_balance() {
        let g=grid(6);let cells=cold(&g);let input=pair_input(&cells[0]);let dt=1e-7;
        let rho=input.species.map(|s|s.number_density_m3*s.mass_kg);let inertia=rho[0]*rho[1]/(rho[0]+rho[1]);
        let force=10000.;let expected=(dt*force/inertia)/(1.+dt*input.friction_kg_m3_s/inertia);
        let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        exchange(&g,&mut u,dt,Some(&vec![[force,0.,0.];cells.len()])).unwrap();
        for (i,c) in u.iter().enumerate(){let p=primitive(*c,g.centers[i][0]).unwrap();assert!(norm(p[0][1]-p[1][1],expected)<1e-12);}
    }
    #[test]
    fn diffusion_does_not_repeat_pair_exchange_or_thermal_relaxation() {
        let g=grid(8);let cells=homogeneous_pair(&g,1.);let dt=1e-8;
        let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        exchange(&g,&mut u,dt,None).unwrap();
        let mut once=cells.clone();for (i,c) in once.iter_mut().enumerate(){decode(u[i],g.centers[i][0],c).unwrap();}
        let before=once.clone();crate::discharge_neutral_diffusion::advance(&g,&mut once,dt,None).unwrap();
        for (a,b) in once.iter().zip(before){for s in 0..2{
            assert!(norm(a.neutrals[s].velocity_m_s[2],b.neutrals[s].velocity_m_s[2])<1e-14);
            assert!(norm(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev)<1e-12);
        }}
    }
    #[test]
    fn forced_pair_work_and_energy_are_accounted_once() {
        let g=grid(6);let mut cells=cold(&g);for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{
            c.neutrals[s].temperature_ev=(300.+1000.*g.centers[i][0])*KB/EV_J;
        }}
        let mut u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let before=inventories(&g,&u).2;let forces=crate::discharge_neutral_diffusion::thermal_force(&g,&cells).unwrap();
        let (heat,work)=exchange(&g,&mut u,1e-7,Some(&forces)).unwrap();let after=inventories(&g,&u).2;
        assert!(heat>0.&&work>0.);assert!((after-before-work).abs()<1e-12*before);
        for (i,c) in u.iter().enumerate(){
            assert!(c[0][1]>0.&&c[1][1]<0.);assert!((c[0][1]+c[1][1]).abs()<1e-13*c[0][1].abs());
            assert!(primitive(*c,g.centers[i][0]).is_ok());
        }
    }
    #[test]
    fn acoustic_stage_growth_retries_only_trial_timestep() {
        let g=grid(8);let mut cells=cold(&g);
        // Density has not yet adjusted to rotation: centrifugal acceleration
        // raises meridional speed during the first explicit stage.
        for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{c.neutrals[s].velocity_m_s[1]=30000.*g.centers[i][0];}}
        let before=cells.clone();let u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let total=inventories(&g,&u);let dt=0.35/rate(&g,&u).unwrap();
        let rhs=operator(&g,&u).unwrap();let mut first=u.clone();
        for i in 0..u.len(){for s in 0..2{for k in 0..5{first[i][s][k]+=dt*rhs[i][s][k];}}}
        let stage_rate=rate(&g,&first).unwrap();assert!(dt*stage_rate>0.4);
        let retry_dt=0.35/stage_rate;
        let report=advance(&g,&mut cells,dt).unwrap();
        assert!(report.rejected_substeps>0);assert!(report.substeps>1);
        assert!(report.max_courant<=0.4);
        for s in 0..2{assert!(report.number_change[s].abs()/total.0[s]<2e-13);}
        assert!(report.angular_momentum_change_kg_m2_s.abs()/total.1.abs()<2e-13);
        assert!(report.energy_change_j.abs()/total.2.abs()<2e-13);
        // A rejected trial leaves no physics behind: accepting the recomputed
        // smaller step explicitly must give the same state and heat ledger.
        let mut reference=before;let a=advance(&g,&mut reference,retry_dt).unwrap();
        let b=advance(&g,&mut reference,dt-retry_dt).unwrap();
        assert_eq!(a.rejected_substeps+b.rejected_substeps,0);
        assert!(norm(report.friction_heat_j,a.friction_heat_j+b.friction_heat_j)<1e-12);
        for (a,b) in cells.iter().zip(reference){for s in 0..2{
            assert!(norm(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3)<1e-12);
            assert!(norm(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev)<1e-12);
            for k in 0..3{assert!((a.neutrals[s].velocity_m_s[k]-b.neutrals[s].velocity_m_s[k]).abs()<1e-9);}
        }}
    }
    #[test]
    fn checkpoint_flux_drain_requires_density_and_internal_energy_bound() {
        // Cell 876, r=.00125m, at the demonstrated first-stage failure from
        // time-fine-profile.csv (1.384125ms). These are conserved values/RHS,
        // independent of the decoder and all collision/temperature fits.
        let g=Grid::new(Geometry{radius:0.005,length:0.4,cathode_radius:0.,cathode_length:0.},2,2).unwrap();
        let old=[[2.04211218413822e-8,6.238530973738494e-5,3.2732802281005666e-7,-0.000631090904493462,18.571264526126377],
            [1.1018954305446155e-9,7.329055364351893e-6,-1.1110713218788371e-8,-2.2253368304353648e-5,0.3432807876290219]];
        let rhs=[[0.00012132345181439796,-3041.8524345277983,-0.8460708748893206,112.83115098937651,-30016676.501122713],
            [-0.039781591580711505,-456.16911902634445,1.6609193432326095,798.8213230848548,-18451471.796856876]];
        let trial=|h:f64|vec![std::array::from_fn(|s|std::array::from_fn(|k|old[s][k]+h*rhs[s][k]));g.centers.len()];
        let h=2.6733327238758206e-8;
        assert!(admissible(&g,&vec![old;g.centers.len()]).unwrap());
        assert!(!admissible(&g,&trial(h)).unwrap());
        assert!(trial(h/2.)[0][1][0]>0.&&trial(h/2.)[0][1][4]>0.);
        assert!(!admissible(&g,&trial(h/2.)).unwrap()); // Positive total E alone is insufficient.
        assert!(admissible(&g,&trial(h/4.)).unwrap());
        let mut bad=trial(h/4.);bad[0][0][0]=-1.;bad[1][0][4]=f64::NAN;
        assert!(admissible(&g,&bad).is_err()); // Nonfinite algebra never becomes a retry.
    }
    #[test]
    fn second_euler_domain_violation_retries_and_preserves_inventories() {
        let g=grid(8);let mut cells=cold(&g);
        for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{c.neutrals[s].velocity_m_s[1]=44000.*g.centers[i][0];}}
        let u:Vec<_>=cells.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let totals=inventories(&g,&u);let dt=0.175/rate(&g,&u).unwrap();
        let rhs=operator(&g,&u).unwrap();let mut first=u.clone();
        for i in 0..u.len(){for s in 0..2{for k in 0..5{first[i][s][k]+=dt*rhs[i][s][k];}}}
        assert!(admissible(&g,&first).unwrap());assert!(dt*rate(&g,&first).unwrap()<0.4);
        let rhs=operator(&g,&first).unwrap();let mut second=first.clone();
        for i in 0..u.len(){for s in 0..2{for k in 0..5{second[i][s][k]+=dt*rhs[i][s][k];}}}
        assert!(!admissible(&g,&second).unwrap());
        let report=advance(&g,&mut cells,dt).unwrap();
        assert!(report.rejected_substeps>0&&report.substeps>1);assert!(report.max_courant<=0.4);
        for s in 0..2{assert!(report.number_change[s].abs()/totals.0[s]<2e-13);}
        assert!(report.angular_momentum_change_kg_m2_s.abs()/totals.1.abs()<2e-13);
        assert!(report.energy_change_j.abs()/totals.2.abs()<2e-13);
        for c in cells {c.validate().unwrap();}
    }
    #[test]
    fn checkpoint_unaccepted_hydrostatic_reconstruction_becomes_finite_at_half_h() {
        // D cell734 at r=.00625m: accepted T=4547K, first Euler trial T=29K;
        // both have positive internal energy, but the trial radial exponent is
        // 1137.8. Halving this local h from the SAME accepted conserved state
        // gives 2333K and a representable hydrostatic derivative.
        let radius=0.00625;let h=9.739171055168316e-11;
        let old=[2.5086868245929646e-8,0.0005380743838732834,3.919285094723797e-6,-0.0005341115157528031,20.000115529391028];
        let first=[2.4874233075522688e-8,0.0005661371578358328,3.8709558578144155e-6,-0.000529696842608531,19.797808381025487];
        let rhs: [f64;5]=std::array::from_fn(|k|(first[k]-old[k])/h);
        let local=|dt:f64|{
            let d=std::array::from_fn(|k|old[k]+dt*rhs[k]);
            // The dummy H state is immobile and thermally representable.
            let rho=MASSES[0]*1e21;primitive([[rho,0.,0.,0.,1.5e21*KB*300.],d],radius).unwrap()
        };
        let p=local(h);assert!(p[1][4].exp()/KB>20.&&p[1][4].exp()/KB<40.);
        assert!(matches!(reconstruct(p,[[0.;5];2],0.00125,radius,0.0075,0),Err(OperatorError::HydrostaticReconstruction)));
        let half=local(h/2.);assert!(half[1][4].exp()/KB>2300.&&half[1][4].exp()/KB<2400.);
        assert!(reconstruct(half,[[0.;5];2],0.00125,radius,0.0075,0).is_ok());
        let g=grid(6);let mut cells=cold(&g);
        for (i,c) in cells.iter_mut().enumerate(){for s in 0..2{
            c.neutrals[s].temperature_ev=300.*KB/EV_J;
            c.neutrals[s].velocity_m_s[1]=p[1][2]*g.centers[i][0];
        }}
        let snapshot=cells.clone();
        // An unrepresentable ACCEPTED-state operator remains a hard error,
        // rather than being mistaken for a retryable unaccepted RK overshoot.
        assert!(matches!(advance_with_thermal_force_checked(&g,&mut cells,1e-10),Err(Error::Domain(message)) if message.contains("hydrostatic reconstruction")));
        for (a,b) in cells.iter().zip(snapshot){for s in 0..2{
            assert_eq!(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev);
            assert_eq!(a.neutrals[s].velocity_m_s,b.neutrals[s].velocity_m_s);
        }}
    }
    #[test]
    fn substep_callback_follows_relaxation_and_updates_next_substep() {
        let g=grid(6);let mut cells=cold(&g);
        for c in &mut cells {for s in 0..2 {
            c.neutrals[s].number_density_m3=1e24;
            c.neutrals[s].temperature_ev=(if s==0{600.}else{300.})*KB/EV_J;
        }}
        let dt=1e-5;let mut count=0;let mut elapsed=0.;
        let report=advance_with_thermal_force_and_substep_checked(&g,&mut cells,dt,&mut |local,h| {
            count+=1;elapsed+=h;
            let difference=(local[0].neutrals[0].temperature_ev-local[0].neutrals[1].temperature_ev).abs()*EV_J/KB;
            if count==1{assert!(difference<1.);}else{assert!(difference<1e-8);}
            // Exercise the actual insulated conduction/viscosity block at
            // every gas substep. A prescribed thermal reservoir then cools
            // this uniform fixture, making feedback to the next step visible.
            crate::discharge_neutral_diffusion::advance(&g,local,h,None)?;
            for c in local {for s in &mut c.neutrals{s.temperature_ev=300.*KB/EV_J;}}
            Ok(())
        }).unwrap();
        assert!(count>1);assert_eq!(count,report.substeps);assert!((elapsed-dt).abs()<1e-19);
        for c in cells{for s in c.neutrals{assert!((s.temperature_ev*EV_J/KB-300.).abs()<1e-10);}}
    }
    #[test]
    fn callback_failure_rolls_back_all_prior_substeps() {
        let g=grid(6);let mut cells=cold(&g);let snapshot=cells.clone();let mut calls=0;
        let error=advance_with_thermal_force_and_substep_checked(&g,&mut cells,1e-5,&mut |local,_| {
            calls+=1;
            for c in local {c.neutrals[0].temperature_ev=350.*KB/EV_J;}
            if calls==2{Err("test conduction failure".into())}else{Ok(())}
        }).unwrap_err();
        assert_eq!(calls,2);assert_eq!(error,Error::Domain("test conduction failure".into()));
        for (a,b) in cells.iter().zip(snapshot){for s in 0..2 {
            assert_eq!(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3);
            assert_eq!(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev);
            assert_eq!(a.neutrals[s].velocity_m_s,b.neutrals[s].velocity_m_s);
        }}
    }
    #[test]
    fn transported_average_fit_domain_is_checked_before_sources() {
        let g=grid(6);let mut accepted=cold(&g);
        let old:Vec<_>=accepted.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        assert!(source_supported(&g,&old).unwrap());
        // Coarse .9555ms checkpoint trial pair: reduced T=50166.7K,
        // although its number-weighted mixture remains within support.
        let mut trial=accepted.clone();
        for c in &mut trial {
            c.neutrals[0].number_density_m3=2.363974761158533e19;
            c.neutrals[1].number_density_m3=3.765719034471355e17;
            c.neutrals[0].temperature_ev=6.852885874618058e-19/EV_J;
            c.neutrals[1].temperature_ev=7.072883795332939e-19/EV_J;
        }
        let transported:Vec<_>=trial.iter().enumerate().map(|(i,c)|encode(c,g.centers[i][0])).collect();
        let (species,t)=pair_state(transported[0],g.centers[0][0]).unwrap();
        let temperatures=Input::bruno_temperatures(species,t).unwrap();
        assert!(crate::hydrogen::Transport::supports_temperature(temperatures[0]));
        assert!(temperatures[1]>50000.&&temperatures[1]<50200.);
        assert!(!source_supported(&g,&transported).unwrap());
        assert_eq!(check_trial_sources(&g,&transported),Err(Error::StepTooLarge));
        let half:Vec<Conserved>=old.iter().zip(&transported).map(|(a,b)|
            std::array::from_fn(|s|std::array::from_fn(|k|0.5*a[s][k]+0.5*b[s][k]))).collect();
        assert!(check_trial_sources(&g,&half).is_ok());
        let snapshot=trial.clone();
        assert!(matches!(advance_with_thermal_force_checked(&g,&mut trial,1e-9),Err(Error::Domain(_))));
        for (a,b) in trial.iter().zip(snapshot){for s in 0..2 {
            assert_eq!(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3);
            assert_eq!(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev);
            assert_eq!(a.neutrals[s].velocity_m_s,b.neutrals[s].velocity_m_s);
        }}
        // Initial unsupported fits remain errors even at a zero timestep.
        accepted[0].neutrals[0].temperature_ev=1e-6;
        accepted[0].neutrals[1].temperature_ev=1e-6;
        assert!(matches!(advance_with_thermal_force_checked(&g,&mut accepted,0.),Err(Error::Domain(_))));
    }
    #[test]
    fn only_representable_positive_trial_time_stall_is_step_too_large() {
        // Exact stalled local time/h from the coarse .898ms checkpoint replay.
        let elapsed=3.5741001221851666e-8;let h=2.7679442893002087e-24;
        assert_eq!(check_trial_time(elapsed,h),Err(Error::StepTooLarge));
        assert!(check_trial_time(elapsed,1e-12).is_ok());
        for bad in [0.,-1.,f64::NAN,f64::INFINITY] {
            assert!(matches!(check_trial_time(elapsed,bad),Err(Error::Domain(_))));
        }
        let g=grid(6);let mut cells=cold(&g);let before=cells.clone();
        assert!(matches!(advance_with_thermal_force_checked(&g,&mut cells,-1.),Err(Error::Domain(_))));
        for (a,b) in cells.iter().zip(before){for s in 0..2 {
            assert_eq!(a.neutrals[s].number_density_m3,b.neutrals[s].number_density_m3);
            assert_eq!(a.neutrals[s].temperature_ev,b.neutrals[s].temperature_ev);
            assert_eq!(a.neutrals[s].velocity_m_s,b.neutrals[s].velocity_m_s);
        }}
    }
    #[test]
    fn invalid_or_unqualified_stage_preserves_input() {
        let g=grid(6);let mut cells=cold(&g);cells[0].neutrals[0].temperature_ev=1e-6;cells[0].neutrals[1].temperature_ev=1e-6;
        let before=cells[0].neutrals[0].temperature_ev;
        assert!(advance(&g,&mut cells,1e-9).is_err());assert_eq!(cells[0].neutrals[0].temperature_ev,before);
        assert!(advance(&g,&mut cells,-1.).is_err());
    }
}
