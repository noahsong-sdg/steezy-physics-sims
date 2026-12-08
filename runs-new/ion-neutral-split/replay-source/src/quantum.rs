//! Elastic central-potential partial waves, in bohr/hartree/electron-mass units.
use std::f64::consts::PI;

#[derive(Clone, Copy)]
pub struct Grid { pub inner: f64, pub outer: f64, pub step: f64, pub max_l: usize }

// Riccati-Bessel functions x*j_l(x), x*y_l(x). Matching is restricted to
// x > max_l+10, where upward recurrence avoids the evanescent instability.
fn riccati(x: f64, max_l: usize) -> (Vec<f64>,Vec<f64>) {
    let mut j=vec![x.sin()]; let mut y=vec![-x.cos()];
    if max_l>0 { j.push(x.sin()/x-x.cos()); y.push(-x.cos()/x-x.sin()); }
    for l in 1..max_l {
        j.push((2*l+1) as f64/x*j[l]-j[l-1]);
        y.push((2*l+1) as f64/x*y[l]-y[l-1]);
    }
    (j,y)
}

/// Dirichlet inner boundary; move it inside the repulsive core and refine it.
/// Two-point outer matching returns phases modulo pi, sufficient for moments.
pub fn phases(potential: impl Fn(f64)->f64, energy: f64, mass: f64, grid: Grid) -> Result<Vec<f64>,String> {
    if !energy.is_finite() || energy<=0.0 || !mass.is_finite() || mass<=0.0
        || !grid.inner.is_finite() || grid.inner<=0.0 || !grid.outer.is_finite() || grid.outer<=grid.inner
        || !grid.step.is_finite() || grid.step<=0.0 { return Err("invalid radial scattering domain".into()); }
    let count=((grid.outer-grid.inner)/grid.step).ceil();
    if !count.is_finite() || count<3.0 || count>=usize::MAX as f64 { return Err("unrepresentable radial grid".into()); }
    let count=count as usize;
    let h=(grid.outer-grid.inner)/count as f64;
    let k=(2.0*mass*energy).sqrt();
    if k*(grid.outer-h)<=grid.max_l as f64+10.0 { return Err("outer matching must exceed (max_l+10)/k".into()); }
    let mut radial=Vec::with_capacity(count+1);
    for i in 0..=count {
        let r=grid.inner+i as f64*h;
        let value=2.0*mass*(potential(r)-energy);
        if !value.is_finite() { return Err("nonfinite potential".into()); }
        radial.push((value,1.0/(r*r)));
    }
    let (jp,yp)=riccati(k*(grid.outer-h),grid.max_l);
    let (jr,yr)=riccati(k*grid.outer,grid.max_l);
    let mut out=Vec::with_capacity(grid.max_l+1);
    for l in 0..=grid.max_l {
        let ll=(l*(l+1)) as f64;
        let f=|i: usize| radial[i].0+ll*radial[i].1;
        let (mut previous,mut current)=(0.0,h);
        for i in 1..count {
            let denominator=1.0-h*h*f(i+1)/12.0;
            if denominator<=0.0 { return Err("Numerov denominator nonpositive; refine radial step".into()); }
            let next=(2.0*(1.0+5.0*h*h*f(i)/12.0)*current-(1.0-h*h*f(i-1)/12.0)*previous)/denominator;
            previous=current; current=next;
            if !current.is_finite() { return Err("nonfinite radial solution".into()); }
            if current.abs().max(previous.abs())>1e100 { current*=1e-100; previous*=1e-100; }
        }
        let numerator=previous*jr[l]-current*jp[l];
        let denominator=previous*yr[l]-current*yp[l];
        if numerator==0.0 && denominator==0.0 { return Err("degenerate phase match".into()); }
        out.push(numerator.atan2(denominator));
    }
    Ok(out)
}

#[derive(Clone, Copy, Debug)]
pub enum Pair { Hydrogen, Deuterium, Unlike }

/// IAEA raw sin²(theta) viscosity, without Cline's extra 3/2 normalization.
/// Last two supplied phases support viscosity differences; max_l excludes them.
pub fn moments(singlet: &[f64], triplet: &[f64], k: f64, max_l: usize, pair: Pair) -> Result<[f64;3],String> {
    if !k.is_finite() || k<=0.0 || singlet.len()<max_l+3 || triplet.len()<max_l+3
        || singlet.iter().chain(triplet).any(|p| !p.is_finite()) { return Err("invalid phase moment input".into()); }
    let mut out=[0.0;3];
    for l in 0..=max_l {
        let weights=match pair {
            Pair::Unlike=>[0.25,0.75],
            Pair::Hydrogen=>if l%2==0 {[1.0/16.0,9.0/16.0]} else {[3.0/16.0,3.0/16.0]},
            Pair::Deuterium=>if l%2==0 {[1.0/6.0,1.0/4.0]} else {[1.0/12.0,1.0/2.0]},
        };
        for (phase,weight) in [singlet,triplet].iter().zip(weights) {
            let total=(2*l+1) as f64*phase[l].sin().powi(2);
            out[0]+=weight*total;
            out[1]+=weight*match pair { Pair::Unlike=>(l+1) as f64*(phase[l+1]-phase[l]).sin().powi(2), _=>total };
            out[2]+=weight*((l+1)*(l+2)) as f64/(2*l+3) as f64*(phase[l+2]-phase[l]).sin().powi(2);
        }
    }
    let factor=4.0*PI/(k*k)*if matches!(pair,Pair::Unlike) {1.0} else {2.0};
    Ok(out.map(|v| v*factor))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn phase_distance(a: f64,b: f64)->f64 { (a-b).sin().abs() }
    #[test]
    fn hard_boundary_free_wave_and_square_well() {
        let g=Grid {inner:0.01,outer:30.0,step:0.001,max_l:4};
        let p=phases(|_|0.0,0.5,1.0,g).unwrap(); // k=1; hard inner radius .01.
        assert!(phase_distance(p[0],-0.01)<1e-7);
        let (j,y)=riccati(0.01,4);
        for l in 0..=4 { assert!(phase_distance(p[l],j[l].atan2(y[l]))<1e-7); }
        let e: f64=0.2; let depth: f64=0.7; let radius: f64=1.3;
        // The discontinuous square well has lower-order grid error; compare
        // against its analytic phase without fitting source data.
        let k=(2.0*e).sqrt(); let q=(2.0*(e+depth)).sqrt();
        let exact=(k/q*(q*(radius-0.01)).tan()).atan()-k*radius;
        let p=phases(|r|if r<radius {-depth} else {0.0},e,1.0,Grid{outer:40.0,..g}).unwrap();
        assert!(phase_distance(p[0],exact)<0.002);
    }
    #[test]
    fn s_wave_normalization_and_identical_weights() {
        let s=[0.3,0.0,0.0,0.0]; let t=[0.7,0.0,0.0,0.0];
        let d=moments(&s,&t,1.0,1,Pair::Unlike).unwrap();
        let total=4.0*PI*(0.25*0.3_f64.sin().powi(2)+0.75*0.7_f64.sin().powi(2));
        assert!((d[0]/total-1.0).abs()<1e-14);
        assert!((d[1]/d[0]-1.0).abs()<1e-14);
        assert!((d[2]/d[0]-2.0/3.0).abs()<1e-14);
        for pair in [Pair::Hydrogen,Pair::Deuterium] {
            let m=moments(&s,&t,1.0,1,pair).unwrap();
            assert_eq!(m[0],m[1]); assert!((m[2]/m[0]-2.0/3.0).abs()<1e-14);
        }
    }
    #[test]
    fn phase_domains_are_explicit() {
        let g=Grid{inner:0.1,outer:30.0,step:0.01,max_l:4};
        assert!(phases(|_|0.0,0.0,1.0,g).is_err());
        assert!(phases(|_|f64::NAN,1.0,1.0,g).is_err());
        assert!(phases(|_|0.0,0.0001,1.0,g).is_err());
        assert!(moments(&[0.0;2],&[0.0;2],1.0,1,Pair::Unlike).is_err());
    }
}
