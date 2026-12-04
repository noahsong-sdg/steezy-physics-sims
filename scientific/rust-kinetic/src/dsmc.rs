//! Elastic, isotropic hard-sphere DSMC for equal-weight simulation particles.
use crate::{Particle, Rng, Species};

#[derive(Debug, Default, Clone, Copy)]
pub struct CollisionStats {
    pub accepted: usize,
    pub candidates: usize,
    /// Conservative maximum expected candidate collisions per particle.
    pub max_rate_dt: f64,
}

/// Bird no-time-counter sampling; unit transverse area makes cell volume length/cells.
/// Rejects timesteps whose conservative per-particle collision count exceeds 0.2.
pub fn validate(
    particles: &[Particle], species: &[Species], length: f64, cells: usize,
    weight: f64, cross_sections: &[Vec<f64>], dt: f64,
) -> Result<f64, String> {
    if !length.is_finite() || length <= 0.0 || cells == 0
        || !weight.is_finite() || weight <= 0.0 || !dt.is_finite() || dt < 0.0 {
        return Err("collision length, cells and weight must be positive; dt must be nonnegative".into());
    }
    if species.is_empty() || species.iter().any(|s| !s.mass.is_finite() || s.mass <= 0.0) {
        return Err("collision species masses must be finite and positive".into());
    }
    if cross_sections.len() != species.len()
        || cross_sections.iter().any(|row| row.len() != species.len()) {
        return Err("cross-section matrix must have one row and column per species".into());
    }
    let mut max_sigma: f64 = 0.0;
    for i in 0..species.len() {
        for j in 0..species.len() {
            let sigma = cross_sections[i][j];
            if !sigma.is_finite() || sigma < 0.0 || sigma != cross_sections[j][i] {
                return Err("cross sections must be finite, nonnegative and symmetric".into());
            }
            max_sigma = max_sigma.max(sigma);
        }
    }
    if particles.iter().any(|p| p.species >= species.len() || !p.x.is_finite()
        || p.x < 0.0 || p.x >= length || p.v.iter().any(|v| !v.is_finite())) {
        return Err("collision particles require valid species, finite velocities and 0 <= x < length".into());
    }
    let volume = length / cells as f64;
    if !volume.is_finite() || volume <= 0.0 {
        return Err("collision cell volume must be representable".into());
    }
    Ok(max_sigma)
}

pub fn collide(
    particles: &mut [Particle], species: &[Species], length: f64, cells: usize,
    weight: f64, cross_sections: &[Vec<f64>], dt: f64, rng: &mut Rng,
) -> Result<CollisionStats, String> {
    validate(particles, species, length, cells, weight, cross_sections, dt)?;
    let volume = length / cells as f64;
    let mut bins = vec![Vec::new(); cells];
    for (i, p) in particles.iter().enumerate() {
        bins[((p.x / length * cells as f64) as usize).min(cells - 1)].push(i);
    }
    collide_partition(particles,species,&bins,&vec![volume;cells],weight,cross_sections,dt,rng)
}

/// Geometry owners provide disjoint local cells with their actual volumes.
pub(crate) fn collide_partition(particles:&mut[Particle],species:&[Species],bins:&[Vec<usize>],
    volumes:&[f64],weight:f64,cross_sections:&[Vec<f64>],dt:f64,rng:&mut Rng)->Result<CollisionStats,String> {
    if bins.len()!=volumes.len() || volumes.iter().any(|v|!v.is_finite() || *v<=0.0) {
        return Err("Collision cell volumes must be positive and match bins".into());
    }
    let max_sigma=cross_sections.iter().flatten().copied().fold(0.0,f64::max);
    let mut stats = CollisionStats::default();
    let mut plans = Vec::with_capacity(bins.len());
    for (bin,volume) in bins.iter().zip(volumes) {
        if bin.len() < 2 || max_sigma == 0.0 || dt == 0.0 {
            plans.push((0.0, 0.0));
            continue;
        }
        let mut counts=vec![0usize;species.len()];
        let mut momentum=[0.0;3];
        let mut mass=0.0;
        for &i in bin {let p=&particles[i];let m=species[p.species].mass;
            counts[p.species]+=1;mass+=m;for d in 0..3 {momentum[d]+=m*p.v[d];}}
        let center=momentum.map(|p|p/mass);
        if !mass.is_finite() || center.iter().any(|v|!v.is_finite()) {return Err("Cell momentum overflow".into());}
        let energy2: f64 = bin.iter().map(|&i| {
            let p = &particles[i];
            species[p.species].mass * (0..3).map(|d| (p.v[d]-center[d]).powi(2)).sum::<f64>()
        }).sum();
        if !energy2.is_finite() {return Err("Cell kinetic energy overflow".into());}
        // Cell peculiar energy is invariant. For every possible pair,
        // relative_speed^2 <= 2*K*(1/ma+1/mb), even after earlier collisions.
        let mut majorant:f64=0.0;
        for a in 0..species.len() {for b in a..species.len() {
            if counts[a]>0 && counts[b]>usize::from(a==b) {
                majorant=majorant.max(cross_sections[a][b]*(energy2*(1.0/species[a].mass+1.0/species[b].mass)).sqrt());
            }
        }}
        // Leave room for summation/scattering roundoff when the bound is exact.
        majorant*=1.0+32.0*f64::EPSILON*bin.len() as f64;
        let rate_dt = (bin.len() - 1) as f64 * weight / volume * majorant * dt;
        if !majorant.is_finite() || !rate_dt.is_finite() || rate_dt > 0.2 {
            return Err("collision timestep exceeds conservative rate*dt <= 0.2; refine timestep".into());
        }
        stats.max_rate_dt = stats.max_rate_dt.max(rate_dt);
        plans.push((majorant, 0.5 * bin.len() as f64 * rate_dt));
    }
    for (bin, (majorant, expected)) in bins.iter().zip(plans) {
        if majorant == 0.0 { continue; }
        let count = expected.floor() as usize + usize::from(rng.uniform() < expected.fract());
        stats.candidates += count;
        for _ in 0..count {
            let a = rng.index(bin.len());
            let mut b = rng.index(bin.len() - 1);
            if b >= a { b += 1; }
            let (i, j) = (bin[a], bin[b]);
            let (va, vb) = (particles[i].v, particles[j].v);
            let relative = std::array::from_fn::<_, 3, _>(|k| va[k] - vb[k]);
            let speed = relative.iter().map(|v| v * v).sum::<f64>().sqrt();
            let (sa, sb) = (particles[i].species, particles[j].species);
            let probability = cross_sections[sa][sb] * speed / majorant;
            if !probability.is_finite() || probability > 1.0 {
                return Err("elastic collision majorant violated".into());
            }
            if rng.uniform() >= probability { continue; }
            let (ma, mb) = (species[sa].mass, species[sb].mass);
            let scale = ma.max(mb);
            let fraction_a = (ma / scale) / (ma / scale + mb / scale);
            let fraction_b = (mb / scale) / (ma / scale + mb / scale);
            let cosine = 2.0 * rng.uniform() - 1.0;
            let phi = std::f64::consts::TAU * rng.uniform();
            let transverse = (1.0 - cosine * cosine).sqrt();
            let direction = [transverse * phi.cos(), transverse * phi.sin(), cosine];
            for k in 0..3 {
                let center = fraction_a * va[k] + fraction_b * vb[k];
                particles[i].v[k] = center + fraction_b * speed * direction[k];
                particles[j].v[k] = center - fraction_a * speed * direction[k];
            }
            stats.accepted += 1;
        }
    }
    Ok(stats)
}
