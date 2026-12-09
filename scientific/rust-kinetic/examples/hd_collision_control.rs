//! Analytic angular verification only: no native observer or variance-gain claim.
use std::{f64::consts::TAU, fs::{self, OpenOptions}, io::Write, path::Path};
const ALPHA: f64 = 1.9278590358806484;
const RATIO: f64 = 3.3435838 / 1.6735575;
const TOLERANCE: f64 = 1e-5;
#[derive(Clone, Copy)]
struct Pair { masses: [f64; 2], species: [usize; 2], v: [f64; 3], w: [f64; 3], phases: [f64; 2] }
fn norm2(a: [f64; 3]) -> f64 { a.iter().map(|x| x*x).sum() }
fn relative(p: Pair) -> [f64; 3] { std::array::from_fn(|i| p.v[i]-p.w[i]) }
fn center(p: Pair) -> [f64; 3] {
    std::array::from_fn(|i| (p.masses[0]*p.v[i]+p.masses[1]*p.w[i])/(p.masses[0]+p.masses[1]))
}
fn fractions(p: Pair) -> [f64; 2] { [p.masses[1]/(p.masses[0]+p.masses[1]), -p.masses[0]/(p.masses[0]+p.masses[1])] }
fn h(alpha: f64, l: usize) -> f64 { (1..=l).map(|j| (alpha-j as f64)/(alpha+j as f64)).product() }
fn defect(x: f64, c: f64) -> f64 { x*x*x-3.0*c*x }
fn analytic(p: Pair, alpha: f64) -> [f64; 2] { conditional(p,alpha,false) }
fn conditional(p: Pair, alpha: f64, native: bool) -> [f64; 2] {
    let g=effective(relative(p),alpha,native); let g2=norm2(g); let v=center(p)[0];
    let e1=h(alpha,1)*g[0];
    let e2=h(alpha,2)*g[0]*g[0]+(1.0-h(alpha,2))*g2/3.0;
    let e3=h(alpha,3)*g[0].powi(3)+3.0*(h(alpha,1)-h(alpha,3))*g2*g[0]/5.0;
    let mut out=[0.0;2];
    for (j,b) in fractions(p).into_iter().enumerate() {
        let c=1.0/p.masses[j]; let old=[p.v[0],p.w[0]][j];
        let post=v.powi(3)+3.0*v*v*b*e1+3.0*v*b*b*e2+b.powi(3)*e3-3.0*c*(v+b*e1);
        out[p.species[j]]+=p.phases[j].sin()*(post-defect(old,c));
    }
    out
}
fn effective(g: [f64;3], alpha: f64, native: bool) -> [f64;3] {
    if native && alpha!=1.0 && (g[1]==0.0 || g[2]==0.0) { [norm2(g).sqrt(),0.0,0.0] } else { g }
}
// Independent geometric construction, retaining the full U/azimuth integrals.
fn scatter(g: [f64; 3], alpha: f64, u: f64, phi: f64) -> [f64; 3] {
    let r=norm2(g).sqrt(); if r==0.0 { return [0.0;3]; }
    let e=g.map(|x| x/r);
    let a=if e[0].abs()<0.9 {[1.0,0.0,0.0]} else {[0.0,1.0,0.0]};
    let dot: f64=(0..3).map(|i| a[i]*e[i]).sum();
    let b=std::array::from_fn::<_,3,_>(|i| a[i]-dot*e[i]); let bn=norm2(b).sqrt(); let b=b.map(|x| x/bn);
    let d=[e[1]*b[2]-e[2]*b[1],e[2]*b[0]-e[0]*b[2],e[0]*b[1]-e[1]*b[0]];
    let mu=2.0*u.powf(1.0/alpha)-1.0; let s=(1.0-mu*mu).sqrt();
    std::array::from_fn(|i| r*(mu*e[i]+s*(phi.cos()*b[i]+phi.sin()*d[i])))
}
fn increment(p: Pair, gp: [f64; 3]) -> [f64; 2] {
    let mut out=[0.0;2]; let v=center(p)[0];
    for (j,b) in fractions(p).into_iter().enumerate() {
        out[p.species[j]]+=p.phases[j].sin()*(defect(v+b*gp[0],1.0/p.masses[j])-defect([p.v[0],p.w[0]][j],1.0/p.masses[j]));
    }
    out
}
fn quadrature(p: Pair, alpha: f64, n: usize, azimuths: usize, native: bool) -> [f64; 2] {
    let mut total=[0.0;2];
    for i in 0..n { for j in 0..azimuths {
        let value=increment(p,scatter(effective(relative(p),alpha,native),alpha,(i as f64+0.5)/n as f64,TAU*(j as f64+0.5)/azimuths as f64));
        for s in 0..2 { total[s]+=value[s]/(n*azimuths) as f64; }
    }}
    total
}
fn cases() -> Vec<(String,Pair)> {
    let mut cases=Vec::new();
    for (label,masses,species) in [("HD",[1.0,RATIO],[0,1]),("HH",[1.0,1.0],[0,0]),("DD",[RATIO,RATIO],[1,1])] {
        for (axis,g) in [("oblique",[1.3,-0.7,0.9]),("axis_x",[-1.3,0.0,0.0]),("axis_y",[0.0,1.3,0.0]),("zero",[0.0,0.0,0.0])] {
            let v=[0.4,-0.2,0.3];
            cases.push((format!("{label}_{axis}"),Pair {masses,species,v,w:std::array::from_fn(|i| v[i]-g[i]),phases:[0.37,1.11]}));
        }
    }
    cases
}
fn main() -> Result<(),Box<dyn std::error::Error>> {
    let target=std::env::args().nth(1).ok_or("provide fresh runs/hd-collision-control output path")?;
    let root=Path::new(env!("CARGO_MANIFEST_DIR")).join("../..").canonicalize()?;
    let path=if Path::new(&target).is_absolute() {Path::new(&target).to_path_buf()} else {root.join(target)};
    if path.file_name().and_then(|s| s.to_str())!=Some("hd-collision-control") || path.parent().ok_or("missing parent")?.canonicalize()?!=root.join("runs").canonicalize()? {
        return Err("output must be fresh runs/hd-collision-control".into());
    }
    fs::create_dir(&path)?;
    let frozen: Vec<String>=cases().into_iter().map(|(name,p)| format!("{{\"name\":\"{name}\",\"masses\":{:?},\"species\":{:?},\"v\":{:?},\"w\":{:?},\"phases\":{:?}}}",p.masses,p.species,p.v,p.w,p.phases)).collect();
    fs::write(path.join("plan.json"),format!("{{\"cases\":[{}],\"alphas\":[1.0,{ALPHA}],\"grids\":[[256,8],[1024,16],[4096,32],[16384,64]],\"laws\":[\"rotational\",\"native_mirror\"],\"final_tolerance\":{TOLERANCE},\"error_scale\":\"max(1,abs(analytic_increment))\"}}\n",frozen.join(",")))?;
    let mut csv=OpenOptions::new().write(true).create_new(true).open(path.join("quadrature.csv"))?;
    writeln!(csv,"case,law,alpha,n_u,n_phi,species,analytic_increment,quadrature_increment,mean_J,scaled_error,intended_mean_discrepancy")?;
    let mut maxima=[0.0_f64;2]; let mut mismatch=0.0_f64;
    for (name,p) in cases() { for alpha in [1.0,ALPHA] { for native in [false,true] {
        let exact=conditional(p,alpha,native); let intended=analytic(p,alpha);
        let law=if native {"native_mirror"} else {"rotational"};
        for (n,azimuths) in [(256,8),(1024,16),(4096,32),(16384,64)] {
            let numeric=quadrature(p,alpha,n,azimuths,native);
            for s in 0..2 {
                let residual=numeric[s]-exact[s]; let error=residual.abs()/exact[s].abs().max(1.0);
                writeln!(csv,"{name},{law},{alpha:.17e},{n},{azimuths},{s},{:.17e},{:.17e},{residual:.17e},{error:.17e},{:.17e}",exact[s],numeric[s],exact[s]-intended[s])?;
                if n==16384 { maxima[native as usize]=maxima[native as usize].max(error); mismatch=mismatch.max((exact[s]-intended[s]).abs()); }
            }
        }
    }}}
    let worst=maxima[0].max(maxima[1]); let passed=worst<=TOLERANCE;
    fs::write(path.join("metadata.json"),format!("{{\"analytic_verification_only\":true,\"native_observer\":false,\"variance_gain_tested\":false,\"physical_validation\":false,\"velocity_unit\":\"sqrt(kBT/m_H)\",\"mass_unit\":\"m_H\",\"phase\":\"k*x\",\"cases\":48,\"rotational_max_error\":{},\"native_mirror_max_error\":{},\"native_mirror_vs_intended_max_absolute_discrepancy\":{mismatch},\"final_scaled_tolerance\":{TOLERANCE},\"max_final_scaled_error\":{worst},\"passed\":{passed},\"native_axis_branch_discrepancy\":\"PostCollVec rotates only when both g_y and g_z are nonzero; this example integrates the rotational VSS law for every direction; source-inspected and reproduced in mirror, not native-executed\"}}\n",maxima[0],maxima[1]))?;
    println!("48 law/case configurations: rotational error {:.6e}, native-mirror error {:.6e}, intended/native absolute discrepancy {mismatch:.6e}, tolerance {TOLERANCE:.1e}, passed={passed}",maxima[0],maxima[1]);
    if !passed { return Err("angular verification failed".into()); } Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn isotropic_moments() {
        assert_eq!([h(1.0,1),h(1.0,2),h(1.0,3)],[0.0;3]);
        let p=cases()[0].1; let v=center(p)[0]; let g2=norm2(relative(p)); let mut expected=[0.0;2];
        for (j,b) in fractions(p).into_iter().enumerate() {
            expected[p.species[j]]+=p.phases[j].sin()*(v.powi(3)+v*b*b*g2-3.0*v/p.masses[j]-defect([p.v[0],p.w[0]][j],1.0/p.masses[j]));
        }
        for (a,b) in analytic(p,1.0).iter().zip(expected) { assert!((a-b).abs()<1e-13); }
    }
    #[test] fn native_degenerate_branch() {
        for (_,p) in cases() {
            assert_eq!(conditional(p,1.0,true),analytic(p,1.0));
            let g=relative(p); let eff=effective(g,ALPHA,true);
            if g[1]!=0.0 && g[2]!=0.0 { assert_eq!(eff,g); }
            else { assert_eq!(eff,[norm2(g).sqrt(),0.0,0.0]); }
        }
        let p=cases()[1].1;
        assert!((conditional(p,ALPHA,true)[0]-analytic(p,ALPHA)[0]).abs()>0.01);
    }
    #[test] fn elastic_conservation_and_exchange() {
        for (_,p) in cases() { for alpha in [1.0,ALPHA] { for u in [0.01,0.3,0.99] {
            let gp=scatter(relative(p),alpha,u,0.71); let com=center(p); let b=fractions(p);
            let post: [[f64;3];2]=std::array::from_fn(|j| std::array::from_fn(|i| com[i]+b[j]*gp[i]));
            for i in 0..3 { assert!((p.masses[0]*(post[0][i]-p.v[i])+p.masses[1]*(post[1][i]-p.w[i])).abs()<1e-13); }
            assert!((p.masses[0]*(norm2(post[0])-norm2(p.v))+p.masses[1]*(norm2(post[1])-norm2(p.w))).abs()<1e-13);
            let swapped=Pair{masses:[p.masses[1],p.masses[0]],species:[p.species[1],p.species[0]],v:p.w,w:p.v,phases:[p.phases[1],p.phases[0]]};
            for (a,b) in analytic(p,alpha).iter().zip(analytic(swapped,alpha)) { assert!((a-b).abs()<1e-13); }
            if norm2(relative(p))==0.0 { assert!(analytic(p,alpha).iter().all(|x| x.abs()<1e-13)); }
        }}}
    }
}
