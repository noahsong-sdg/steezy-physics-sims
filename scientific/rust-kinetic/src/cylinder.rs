//! Event-driven free flight in a finite cylinder; temperature is thermal energy (k_B T).
use crate::Rng;

#[derive(Clone, Debug)]
pub struct Molecule {
    pub position: [f64; 3],
    pub velocity: [f64; 3],
    pub species: usize,
}

#[derive(Clone, Debug)]
pub struct Cylinder {
    pub radius: f64,
    pub length: f64,
    pub product_radius: f64,
    pub temperature: f64,
    pub omega: f64,
    pub accommodation: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Exit { Backflow, Product, Waste }

#[derive(Clone, Debug, Default)]
pub struct Flight {
    pub exit: Option<Exit>,
    /// Time traveled before exit, or the full requested timestep when retained.
    pub elapsed: f64,
    /// Energy and angular momentum transferred into the gas.
    pub wall_energy: f64,
    pub wall_angular_momentum: f64,
    pub wall_heat: f64,
    pub wall_hits: usize,
}

/// Follow every boundary event, including events exactly at the end of the step.
/// At an end-plane/sidewall corner the open end takes precedence.
pub fn fly(p: &mut Molecule, g: &Cylinder, mass: f64, dt: f64,
    rng: &mut Rng) -> Result<Flight, String>
{
    // A computed circle point can have hypot(x, y) one ulp above its radius.
    // Permit only bounded radial roundoff; axial domain checks remain exact.
    let initial_radius = p.position[0].hypot(p.position[1]);
    let radial_excess = initial_radius - g.radius;
    if !g.radius.is_finite() || g.radius <= 0.0 || !g.length.is_finite() || g.length <= 0.0
        || !g.temperature.is_finite() || g.temperature <= 0.0 || !g.omega.is_finite()
        || !g.product_radius.is_finite() || !(0.0..=g.radius).contains(&g.product_radius)
        || !g.accommodation.is_finite() || !(0.0..=1.0).contains(&g.accommodation)
        || !mass.is_finite() || mass <= 0.0 || !dt.is_finite() || dt < 0.0
        || p.position.iter().chain(p.velocity.iter()).any(|v| !v.is_finite())
        || (radial_excess > 0.0 && radial_excess > 4.0*f64::EPSILON*g.radius)
        || !(0.0..=g.length).contains(&p.position[2])
    {
        return Err("Invalid cylinder, particle, mass or timestep".into());
    }
    let mut result = Flight { elapsed: dt, ..Flight::default() };
    let mut remaining = dt;
    loop {
        let vz = p.velocity[2];
        let end = if vz > 0.0 { (g.length - p.position[2]) / vz }
            else if vz < 0.0 { -p.position[2] / vz } else { f64::INFINITY };
        let speed = p.velocity[0].hypot(p.velocity[1]);
        let radial = if speed > 0.0 {
            // Solve for distance using unit velocity and radius-scaled coordinates.
            // The rationalized outward root avoids cancellation near the wall.
            let x = p.position[0] / g.radius;
            let y = p.position[1] / g.radius;
            let rho = x.hypot(y).min(1.0);
            let b = x * (p.velocity[0] / speed) + y * (p.velocity[1] / speed);
            let gap = (1.0 - rho) * (1.0 + rho);
            let root = (b*b + gap).sqrt();
            let distance = if b >= 0.0 {
                if root + b == 0.0 { 0.0 } else { gap / (root + b) }
            } else { root - b };
            (g.radius / speed) * distance
        } else { f64::INFINITY };
        let event = end.min(radial);
        if event > remaining || !event.is_finite() {
            for d in 0..3 { p.position[d] += remaining * p.velocity[d]; }
            break;
        }
        if event < 0.0 { return Err("Boundary event lies behind particle".into()); }
        for d in 0..3 { p.position[d] += event * p.velocity[d]; }
        if end <= radial {
            result.elapsed = (dt - remaining) + event;
            p.position[2] = if vz < 0.0 { 0.0 } else { g.length };
            result.exit = Some(if vz < 0.0 { Exit::Backflow }
                else if p.position[0].hypot(p.position[1]) < g.product_radius { Exit::Product }
                else { Exit::Waste });
            break;
        }
        let r = p.position[0].hypot(p.position[1]);
        let normal = [p.position[0]/r, p.position[1]/r];
        p.position[0] = g.radius * normal[0];
        p.position[1] = g.radius * normal[1];
        let before = p.velocity;
        if rng.uniform() < g.accommodation {
            let sigma = (g.temperature / mass).sqrt();
            let inward = sigma * (-2.0 * (1.0 - rng.uniform()).ln()).sqrt();
            let tangent = g.omega * g.radius + sigma * rng.normal();
            p.velocity = [-inward*normal[0] - tangent*normal[1],
                -inward*normal[1] + tangent*normal[0], sigma*rng.normal()];
        } else {
            let vn = before[0]*normal[0] + before[1]*normal[1];
            p.velocity[0] -= 2.0*vn*normal[0];
            p.velocity[1] -= 2.0*vn*normal[1];
        }
        let energy = 0.5*mass*(0..3).map(|d|
            (p.velocity[d]-before[d])*(p.velocity[d]+before[d])).sum::<f64>();
        let angular = mass*(p.position[0]*(p.velocity[1]-before[1])
            - p.position[1]*(p.velocity[0]-before[0]));
        result.wall_energy += energy;
        result.wall_angular_momentum += angular;
        result.wall_heat += energy - g.omega*angular;
        result.wall_hits += 1;
        let next = remaining - event;
        if p.velocity.iter().any(|v| !v.is_finite()) || !result.wall_heat.is_finite()
            || !result.wall_energy.is_finite() || !result.wall_angular_momentum.is_finite()
        {
            return Err("Wall interaction exceeded numerical range".into());
        }
        if next == 0.0 { break; }
        let inward = p.velocity[0]*normal[0] + p.velocity[1]*normal[1];
        if inward >= 0.0 || (event > 0.0 && next == remaining) {
            return Err("Wall flight cannot make representable inward progress".into());
        }
        remaining = next;
    }
    if p.position.iter().any(|v| !v.is_finite()) {
        return Err("Flight exceeded numerical range".into());
    }
    Ok(result)
}
