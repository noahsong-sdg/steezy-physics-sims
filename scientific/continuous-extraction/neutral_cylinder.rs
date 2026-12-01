//! Spatial conditional neutral pilot with absorbing cylinder walls.
#[path="neutral_closed_cell.rs"]
#[allow(dead_code)]
mod cell;
use cell::Rng;
#[cfg(test)]
use cell::random;
#[path="../rust-particles/src/contact.rs"]
mod contact;
#[path="../rust-particles/src/contact_poly.rs"]
mod contact_poly;
// These constants and norm match the production contact module's parent context.
const AMU:f64=1.66053906660e-27;
const CHARGE:f64=1.602176634e-19;
fn norm3(x:f64,y:f64,z:f64)->f64 {
    let scale=x.abs().max(y.abs()).max(z.abs());
    if scale==0.0 || !scale.is_finite() {return scale;}
    let (x,y,z)=(x/scale,y/scale,z/scale);scale*(x*x+y*y+z*z).sqrt()
}
const ELL:f64=20.0/3.0;
const SETTINGS:[(usize,usize,[usize;3]);4]=[(4096,20,[2,8,8]),(4096,40,[2,8,8]),(4096,40,[4,16,16]),(16384,40,[4,16,16])];
struct Particle {phase:[f64;6],active:bool}
fn energy(p:&Particle)->f64 {p.phase[3..].iter().map(|v|v*v/2.0).sum()}
fn index(p:&Particle,grid:[usize;3])->usize {
    let [nr,nt,nz]=grid;
    let r2=p.phase[0]*p.phase[0]+p.phase[1]*p.phase[1];
    let angle=p.phase[1].atan2(p.phase[0]).rem_euclid(std::f64::consts::TAU);
    let ir=((r2*nr as f64) as usize).min(nr-1);
    let it=((angle/std::f64::consts::TAU*nt as f64) as usize).min(nt-1);
    let iz=((p.phase[2]/ELL*nz as f64) as usize).min(nz-1);
    (ir*nt+it)*nz+iz
}
fn pair_factor(eta:f64,n:usize,cells:usize)->f64 {eta*cells as f64/n as f64}
fn drift(particles:&mut [Particle],dt:f64,scratch:&mut [f64],captured:&mut usize,heat:&mut f64)->Result<(),String> {
    let c=[dt,1.0,ELL,0.0,0.0,0.0,0.0];
    for p in particles.iter_mut().filter(|p|p.active) {
        let input=[7.0,1.0,p.phase[0],p.phase[1],p.phase[2],p.phase[3],p.phase[4],p.phase[5]];
        let mut out=[0.0;8];
        // Fixed arrays and reused scratch are valid and disjoint.
        let status=unsafe {contact::mass_contact_advance(input.as_ptr(),8,c.as_ptr(),7,out.as_mut_ptr(),8,scratch.as_mut_ptr(),scratch.len())};
        if status!=0 {return Err(format!("Production contact failed with status {status}."));}
        p.phase.copy_from_slice(&out[..6]);
        if out[7]!=0.0 {p.active=false;*captured+=1;*heat+=energy(p);}
    }
    Ok(())
}
struct ResultRow {remaining:usize,captured:usize,initial_energy:f64,gas_energy:f64,wall_energy:f64,attempts:usize,accepted:usize}
fn run(n:usize,steps:usize,grid:[usize;3],eta:f64,alpha:f64,key:u32)->Result<ResultRow,String> {
    if n<2 || steps==0 || grid.contains(&0) || !eta.is_finite() || eta<0.0 || !alpha.is_finite() || alpha<=0.0 {
        return Err("Particle count, step count, cells, and alpha must be positive; eta must be nonnegative.".into());
    }
    let mut rng=Rng::new(key);
    let mut particles:Vec<Particle>=(0..n).map(|_| {
        let r=rng.uniform().sqrt();let angle=std::f64::consts::TAU*rng.uniform();
        Particle {phase:[r*angle.cos(),r*angle.sin(),ELL*rng.uniform(),rng.normal(),rng.normal(),rng.normal()],active:true}
    }).collect();
    let initial_energy=particles.iter().map(energy).sum();
    let ncells=grid.iter().product();let factor=pair_factor(eta,n,ncells);
    let mut bins=vec![Vec::<usize>::new();ncells];
    let mut velocities=Vec::new();
    let mut scratch=vec![0.0;contact::SCRATCH];
    let (mut captured,mut wall_energy,mut attempts,mut accepted)=(0,0.0,0,0);
    let dt=1.0/steps as f64;
    for _ in 0..steps {
        drift(&mut particles,dt/2.0,&mut scratch,&mut captured,&mut wall_energy)?;
        if eta>0.0 {
            for bin in &mut bins {bin.clear();}
            for (i,p) in particles.iter().enumerate().filter(|(_,p)|p.active) {bins[index(p,grid)].push(i);}
            for bin in &bins {
                if bin.len()<2 {continue;}
                velocities.clear();velocities.extend(bin.iter().map(|&i|<[f64;3]>::try_from(&particles[i].phase[3..]).unwrap()));
                let (a,b)=cell::collide(&mut velocities,alpha,&mut rng,dt,factor)?;attempts+=a;accepted+=b;
                for (&i,v) in bin.iter().zip(&velocities) {particles[i].phase[3..].copy_from_slice(v);}
            }
        }
        drift(&mut particles,dt/2.0,&mut scratch,&mut captured,&mut wall_energy)?;
    }
    let remaining=particles.iter().filter(|p|p.active).count();
    let gas_energy=particles.iter().filter(|p|p.active).map(energy).sum();
    Ok(ResultRow {remaining,captured,initial_energy,gas_energy,wall_energy,attempts,accepted})
}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This campaign takes no arguments.".into());}
    println!("setting,particles,steps,nr,nt,nz,eta,alpha,key,remaining,captured,initial_energy,gas_energy,wall_energy,attempts,accepted");
    for (setting,(n,steps,grid)) in SETTINGS.into_iter().enumerate() {
        for eta in [0.0,0.1,1.0] {for alpha in [1.0,1.5,2.0] {for key in 1..=4 {
            let r=run(n,steps,grid,eta,alpha,key)?;
            println!("{setting},{n},{steps},{},{},{},{eta},{alpha},{key},{},{},{:.15e},{:.15e},{:.15e},{},{}",grid[0],grid[1],grid[2],r.remaining,r.captured,r.initial_energy,r.gas_energy,r.wall_energy,r.attempts,r.accepted);
        }}}
    }
    Ok(())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn cells_partition_volume_and_have_valid_indices() {
        for grid in [[2,8,8],[4,16,16]] {
            let [nr,nt,nz]=grid;
            let mut integrated_volume=0.0;
            for ir in 0..nr {for it in 0..nt {for iz in 0..nz {
                let r=((ir as f64+0.5)/nr as f64).sqrt();
                let angle=std::f64::consts::TAU*(it as f64+0.5)/nt as f64;
                let p=Particle {phase:[r*angle.cos(),r*angle.sin(),ELL*(iz as f64+0.5)/nz as f64,0.0,0.0,0.0],active:true};
                assert_eq!(index(&p,grid),(ir*nt+it)*nz+iz);
                let inner=(ir as f64/nr as f64).sqrt();
                let outer=((ir+1) as f64/nr as f64).sqrt();
                integrated_volume+=(outer*outer-inner*inner)/2.0*(std::f64::consts::TAU/nt as f64)*(ELL/nz as f64);
            }}}
            assert!((integrated_volume/(std::f64::consts::PI*ELL)-1.0).abs()<1e-12);
            let near_top=Particle {phase:[0.999,0.0,ELL-0.001,0.0,0.0,0.0],active:true};
            assert_eq!(index(&near_top,grid),(grid[0]-1)*grid[1]*grid[2]+grid[2]-1);
        }
    }
    #[test] fn weight_uses_initial_count_and_exact_cell_volume_ratio() {
        assert_eq!(pair_factor(1.0,4096,128),0.03125);assert_eq!(pair_factor(0.0,4096,128),0.0);
        assert_eq!(pair_factor(1.0,16384,1024),0.0625);
    }
    #[test] fn invalid_settings_fail() {
        assert!(run(1,20,[2,8,8],1.0,1.0,1).is_err());assert!(run(2,0,[2,8,8],1.0,1.0,1).is_err());
        assert!(run(2,20,[0,8,8],1.0,1.0,1).is_err());assert!(run(2,20,[2,8,8],f64::NAN,1.0,1).is_err());
    }
}
