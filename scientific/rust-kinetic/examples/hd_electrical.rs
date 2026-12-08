//! Electrical component verification on the published electrode geometry.
//! Conductivities below are declared synthetic inputs, not discharge predictions.
use plasma_kinetic::discharge::{Electrical, Geometry, Grid};
fn main() {
    println!(
        "nr,nz,cells,parallel_to_pedersen,current_a,voltage_v,power_w,torque_nm,relative_residual,iterations"
    );
    for ratio in [1., 10., 100.] {
        for level in [1, 2, 4, 8] {
            let g = Grid::new(Geometry::PUBLISHED, 72 * level, 34 * level).unwrap();
            let n = g.centers.len();
            let p = Electrical::assemble(
                g,
                &vec![2.; n],
                &vec![2. * ratio; n],
                &vec![0.; n],
                0.5,
                760.,
            )
            .unwrap();
            let s = p.solve(1e-10, 100000).unwrap();
            assert!((s.anode_current_a + 760.).abs() < 1e-5);
            assert!((s.boundary_power_w / s.joule_power_w - 1.).abs() < 1e-7);
            println!(
                "{},{},{},{},{},{:.12e},{:.12e},{:.12e},{:.4e},{}",
                72 * level,
                34 * level,
                n,
                ratio,
                s.cathode_current_a,
                s.boundary_power_w / s.cathode_current_a,
                s.boundary_power_w,
                s.torque_nm,
                s.relative_residual,
                s.iterations
            );
        }
    }
}
