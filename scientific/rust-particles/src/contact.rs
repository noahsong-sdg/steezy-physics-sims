//! First contacts on the synchronized partial Boris path. No heap allocation.
use super::contact_poly::{Poly, roots};
use super::{AMU, CHARGE, norm3};
pub(super) const SCRATCH: usize = 20480;
fn step(p: &[f64; 6], qm: f64, time: f64, c: &[f64]) -> [f64; 6] {
    if time == 0. {
        return *p;
    }
    let mid = [
        p[0] + p[3] * (time / 2.),
        p[1] + p[4] * (time / 2.),
        p[2] + p[5] * (time / 2.),
    ];
    let slope =
        2. * c[4] / c[1].powi(2) * (c[5] - 2. * (mid[0] * mid[0] + mid[1] * mid[1]) / c[1].powi(2));
    let impulse = [
        slope * mid[0] * (qm * time / 2.),
        slope * mid[1] * (qm * time / 2.),
    ];
    let minus = [p[3] + impulse[0], p[4] + impulse[1]];
    let t = c[3] * (qm * time / 2.);
    let s = t * (2. / (1. + t * t));
    let prime = [minus[0] + minus[1] * t, minus[1] - minus[0] * t];
    let velocity = [
        minus[0] + prime[1] * s + impulse[0],
        minus[1] - prime[0] * s + impulse[1],
        p[5],
    ];
    [
        mid[0] + velocity[0] * (time / 2.),
        mid[1] + velocity[1] * (time / 2.),
        mid[2] + velocity[2] * (time / 2.),
        velocity[0],
        velocity[1],
        velocity[2],
    ]
}
fn wall(p: &[f64; 6], qm: f64, dt: f64, c: &[f64]) -> Poly {
    let a = c[1];
    let (x, y, vx, vy) = (p[0] / a, p[1] / a, p[3] * dt / a, p[4] * dt / a);
    let mx = Poly::new(&[x, vx / 2.]);
    let my = Poly::new(&[y, vy / 2.]);
    let b = qm * c[3] * dt / 2.;
    let d = Poly::new(&[1., 0., b * b]);
    let r2 = mx.mul(mx).add(my.mul(my));
    let slope = Poly::new(&[c[5]]).add(r2.scale(-2.));
    let strength = qm * c[4] * dt * dt / (a * a);
    let ix = slope.mul(mx).shift().scale(strength);
    let iy = slope.mul(my).shift().scale(strength);
    let nx = d.scale(x).add(
        Poly::new(&[vx, b * vy])
            .add(ix.add(iy.shift().scale(b)))
            .shift(),
    );
    let ny = d.scale(y).add(
        Poly::new(&[vy, -b * vx])
            .add(iy.add(ix.shift().scale(-b)))
            .shift(),
    );
    let mut result = nx.mul(nx).add(ny.mul(ny)).add(d.mul(d).scale(-1.));
    if (norm3(x, y, 0.) - 1.).abs() <= 16. * f64::EPSILON {
        result.a[0] = 0.;
    }
    result
}
pub(super) fn advance(
    p: &[f64; 6],
    mass: f64,
    charge: f64,
    c: &[f64],
    out: &mut [f64],
    scratch: &mut [f64],
) -> Result<(), u32> {
    if c.len() != 7
        || out.len() != 8
        || scratch.len() < SCRATCH
        || !p
            .iter()
            .chain(c)
            .chain([&mass, &charge])
            .all(|x| x.is_finite())
        || mass <= 0.
        || charge < 1.
        || charge.fract() != 0.
        || c[0] <= 0.
        || c[1] <= 0.
        || c[2] <= 0.
        || c[4] < 0.
        || c[5] < 0.
        || ![0., 1.].contains(&c[6])
    {
        return Err(1);
    }
    let (dt, a, length) = (c[0], c[1], c[2]);
    let qm = charge * CHARGE / (mass * AMU);
    let end = step(p, qm, dt, c);
    let travel = dt * (norm3(p[3], p[4], p[5]) + qm * 2. * c[4] * (c[5] + 2.) / a * dt);
    let wall_excluded = a - norm3(p[0], p[1], 0.) > travel;
    let axial_excluded = c[6] == 1.
        || (end[2] > 0.
            && end[2] < length
            && !(p[2] == 0. && p[5] < 0.)
            && !(p[2] == length && p[5] > 0.));
    let mut hit = 0.;
    let mut time = dt;
    if !(wall_excluded && axial_excluded) {
        if c[6] == 0. {
            let axial = if p[5] > 0. {
                (length - p[2]) / p[5]
            } else if p[5] < 0. {
                -p[2] / p[5]
            } else {
                f64::INFINITY
            };
            if axial >= 0. && axial <= dt {
                time = axial;
                hit = if p[5] > 0. { 2. } else { 3. };
            }
        }
        if !wall_excluded {
            let poly = wall(p, qm, dt, c);
            let derivative = poly.derivative();
            let (wall_roots, other) = scratch.split_at_mut(8192);
            let (stationary, work) = other.split_at_mut(4096);
            let ns = roots(derivative, stationary, work)?;
            let nr = roots(poly, wall_roots, work)?;
            let (mut i, mut j) = (0, 0);
            while i < ns || j < nr {
                if i < ns && !(stationary[i] > 0. && stationary[i] < 1.) {
                    i += 1;
                    continue;
                }
                let is_stationary = i < ns && (j == nr || stationary[i] <= wall_roots[j]);
                let fraction = if is_stationary {
                    let x = stationary[i];
                    i += 1;
                    x
                } else {
                    let x = wall_roots[j];
                    j += 1;
                    x
                };
                if hit != 0. && fraction * dt > time {
                    break;
                }
                if is_stationary {
                    let at = step(p, qm, fraction * dt, c);
                    let r = norm3(at[0], at[1], 0.) / a;
                    if (r - 1.).abs() > 32. * f64::EPSILON {
                        continue;
                    }
                    if r != 1. {
                        return Err(3);
                    }
                } else {
                    if derivative.value(fraction) < 0. {
                        continue;
                    }
                    if fraction == 0.
                        && poly.a[1..poly.len]
                            .iter()
                            .find(|&&x| x != 0.)
                            .is_some_and(|&x| x < 0.)
                    {
                        continue;
                    }
                    let at = step(p, qm, fraction * dt, c);
                    let r = norm3(at[0], at[1], 0.) / a;
                    if (r - 1.).abs() > 128. * f64::EPSILON {
                        return Err(3);
                    }
                }
                // The axial event was inserted first, so it wins an exact tie.
                if hit == 0. || fraction * dt < time {
                    hit = 1.;
                    time = fraction * dt;
                }
                break;
            }
        }
    }
    let mut result = if hit == 0. { end } else { step(p, qm, time, c) };
    if hit == 1. {
        let r = norm3(result[0], result[1], 0.);
        result[0] = result[0] * a / r;
        result[1] = result[1] * a / r;
    } else if hit == 2. {
        result[2] = length;
    } else if hit == 3. {
        result[2] = 0.;
    }
    if !result.iter().all(|x| x.is_finite()) {
        return Err(1);
    }
    out[..6].copy_from_slice(&result);
    out[6] = time;
    out[7] = hit;
    Ok(())
}
/// # Safety
/// Supply aligned, valid, non-overlapping buffers for every declared length.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_contact_advance(
    input: *const f64,
    input_len: usize,
    control: *const f64,
    control_len: usize,
    out: *mut f64,
    out_len: usize,
    scratch: *mut f64,
    scratch_len: usize,
) -> u32 {
    if input.is_null()
        || control.is_null()
        || out.is_null()
        || scratch.is_null()
        || input_len != 8
        || control_len != 7
        || out_len != 8
        || scratch_len < SCRATCH
        || scratch_len > isize::MAX as usize / 8
    {
        return 1;
    }
    unsafe {
        let input = std::slice::from_raw_parts(input, input_len);
        let p: [f64; 6] = input[2..].try_into().unwrap();
        advance(
            &p,
            input[0],
            input[1],
            std::slice::from_raw_parts(control, control_len),
            std::slice::from_raw_parts_mut(out, out_len),
            std::slice::from_raw_parts_mut(scratch, scratch_len),
        )
        .err()
        .unwrap_or(0)
    }
}

#[cfg(test)]
#[path = "contact_ballistic_test.rs"]
mod ballistic_test;
