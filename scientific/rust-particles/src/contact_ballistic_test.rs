//! Independent ensemble reference for the production contact path.
use super::{advance, SCRATCH};
use crate::random::mass_random_fill;
use std::f64::consts::TAU;

// Independent SciPy overlap quadrature; see S-01-BALLISTIC-PARTICLES.md.
const CASES: [(f64, f64, f64, f64); 6] = [
    (1., 0.1, 0.8468812365569406, 1.1970337108589582),
    (1., 1., 0.12033299784668343, 0.05260875943846127),
    (1., 2., 0.021665935637915266, 0.0029315019892668867),
    (20./3., 0.1, 0.9092969330079481, 1.3191696478440937),
    (20./3., 1., 0.2872739294937372, 0.22835573167923912),
    (20./3., 2., 0.0843391763788645, 0.03865635723142674),
];

#[test]
fn first_contact_matches_collisionless_survival_and_energy() {
    let mut scratch = vec![0.; SCRATCH];
    for (ell, q, expected_s, expected_e) in CASES {
        for seed in [17., 193.] {
            let mut coarse_errors = [0.; 2];
            for n in [8192, 32768, 131072] {
            let mut state = [seed, 0., 0., 0., 0., 0., 0.];
            let mut sums = [0.; 3];
            let mut hits = [0usize; 4];
            for _ in 0..n {
                let mut u = [0.; 8];
                // Both buffers are valid and disjoint. Eight is a full block count.
                let written = unsafe {
                    mass_random_fill(state.as_mut_ptr(), 7, u.as_mut_ptr(), 8)
                };
                assert_eq!(written, 8);
                // Open midpoint uniforms avoid log(0) without clipping the distribution.
                for value in &mut u { *value += 0.5 / 4294967296.; }
                let radius = u[0].sqrt();
                let angle = TAU * u[1];
                let speed = (-2. * u[3].ln()).sqrt();
                let phase = TAU * u[4];
                let vz = (-2. * u[5].ln()).sqrt() * (TAU * u[6]).cos();
                let p = [radius*angle.cos(), radius*angle.sin(), ell*u[2],
                         speed*phase.cos(), speed*phase.sin(), vz];
                let controls = [q, 1., ell, 0., 0., 0., 0.];
                let mut out = [0.; 8];
                advance(&p, 7., 1., &controls, &mut out, &mut scratch).unwrap();
                let hit = out[7] as usize;
                hits[hit] += 1;
                let endpoint_inside = (p[0]+q*p[3]).hypot(p[1]+q*p[4]) < 1.
                    && p[2]+q*p[5] > 0. && p[2]+q*p[5] < ell;
                assert_eq!(hit == 0, endpoint_inside);
                if hit == 0 {
                    let energy = (p[3]*p[3]+p[4]*p[4]+p[5]*p[5])/2.;
                    sums[0] += 1.; sums[1] += energy; sums[2] += energy*energy;
                }
                assert!(out[6] >= 0. && out[6] <= q);
            }
            let s = sums[0]/n as f64; let e = sums[1]/n as f64;
            let se_s = (s*(1.-s)/(n-1) as f64).sqrt();
            let se_e = ((sums[2]/n as f64-e*e)/(n-1) as f64).sqrt();
            assert!((s-expected_s).abs() <= 6.*se_s+1e-4);
            assert!((e-expected_e).abs() <= 6.*se_e+1e-4);
            assert!(hits[1] > 0 && hits[2] > 0 && hits[3] > 0);
            if n == 8192 { coarse_errors = [se_s, se_e]; }
            if n == 131072 {
                // A sixteen-fold count increase should reduce standard errors by four.
                for (fine, coarse) in [se_s, se_e].into_iter().zip(coarse_errors) {
                    assert!((0.20..0.30).contains(&(fine/coarse)));
                }
            }
            println!("ell={ell} q={q} seed={seed} n={n} S={s:.9} E={e:.9} seS={se_s:.9} seE={se_e:.9}");
            }
        }
    }
}

#[test]
fn collisionless_contact_is_invariant_under_time_partition() {
    let mut scratch = vec![0.; SCRATCH];
    for ell in [1., 20./3.] {
        for radius in [0., 0.3, 0.9] {
            for fraction in [0.1, 0.5, 0.9] {
                for vx in [-1., 0., 1.] {
                    for vy in [-1., 0., 1.] {
                        for vz in [-1., 0., 1.] {
                            let initial = [radius, 0., fraction*ell, vx, vy, vz];
                            let mut reference = [0.; 8];
                            advance(&initial, 7., 1., &[2., 1., ell, 0., 0., 0., 0.],
                                    &mut reference, &mut scratch).unwrap();
                            for steps in [4, 16] {
                                let dt = 2./steps as f64;
                                let mut p = initial;
                                let mut out = [0.; 8];
                                let mut elapsed = 0.;
                                for _ in 0..steps {
                                    advance(&p, 7., 1., &[dt, 1., ell, 0., 0., 0., 0.],
                                            &mut out, &mut scratch).unwrap();
                                    elapsed += out[6];
                                    p.copy_from_slice(&out[..6]);
                                    if out[7] != 0. { break; }
                                }
                                assert_eq!(out[7], reference[7]);
                                assert!((elapsed-reference[6]).abs() < 2e-12);
                                for (actual, expected) in p.iter().zip(&reference[..6]) {
                                    assert!((actual-expected).abs() < 2e-12);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
