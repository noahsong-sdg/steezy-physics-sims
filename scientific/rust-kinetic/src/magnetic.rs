//! Boris velocity advance for prescribed uniform fields and gathered PIC Ex.
//! Electric work is measured on each exact electric substep; rotation does no work.
use crate::{Particle, Species};

fn cross(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
}

/// Returns (external electric work, self electric work), including macro weight.
/// Caller supplies validated fields, species, timestep and particle.
pub fn boris(p: &mut Particle, species: &Species, electric: [f64; 3],
    magnetic: [f64; 3], self_ex: f64, dt: f64, weight: f64) -> (f64, f64) {
    let mut external_work = 0.0;
    let mut self_work = 0.0;
    let half = 0.5*dt;
    for stage in 0..2 {
        for d in 0..3 {
            let self_e = if d==0 {self_ex} else {0.0};
            let old = p.v[d];
            p.v[d] += half*species.charge/species.mass*(electric[d]+self_e);
            let factor = weight*species.charge*half*0.5*(old+p.v[d]);
            external_work += factor*electric[d];
            self_work += factor*self_e;
        }
        if stage==0 {
            let t = magnetic.map(|b| half*species.charge/species.mass*b);
            let scale = 2.0/(1.0+t.iter().map(|v|v*v).sum::<f64>());
            let s = t.map(|v|scale*v);
            let v_cross_t = cross(p.v,t);
            let prime = std::array::from_fn(|d|p.v[d]+v_cross_t[d]);
            let rotation = cross(prime,s);
            for d in 0..3 {p.v[d]+=rotation[d];}
        }
    }
    (external_work,self_work)
}
