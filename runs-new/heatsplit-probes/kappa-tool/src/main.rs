//! Prints the replay crate's own neutral transport coefficients (Bruno/Wilke,
//! `discharge_neutral_diffusion::coefficients`) for every row of a profile CSV.
//! Read-only diagnostic: the frozen replay itself never applies these.
use plasma_kinetic::discharge_neutral_diffusion::coefficients;
use plasma_kinetic::discharge_state::{Cell, Neutral};
fn main() {
    let path = std::env::args().nth(1).expect("profile csv");
    let text = std::fs::read_to_string(path).unwrap();
    let mut lines = text.lines();
    let head: Vec<&str> = lines.next().unwrap().split(',').collect();
    let col = |k: &str| head.iter().position(|h| *h == k).unwrap();
    println!("cell,r_m,z_m,kappa_H_W_mK,kappa_D_W_mK,mu_H_Pa_s,mu_D_Pa_s,lambda_m");
    for (i, l) in lines.enumerate() {
        let v: Vec<f64> = l.split(',').map(|x| x.parse().unwrap()).collect();
        let g = |k: &str| v[col(k)];
        let nt = |s: &str| Neutral {
            number_density_m3: g(&format!("n{s}_m3")),
            velocity_m_s: [g(&format!("u{s}_r")), g(&format!("u{s}_theta")), g(&format!("u{s}_z"))],
            temperature_ev: g(&format!("T{s}_eV")),
        };
        let cell = Cell {
            electron_density_m3: g("ne_m3"),
            electron_temperature_ev: g("Te_eV"),
            ion_temperature_ev: g("Ti_eV"),
            ion_azimuthal_velocity_m_s: g("ui_theta_m_s"),
            neutrals: [nt("H"), nt("D")],
        };
        let c = coefficients(&cell).unwrap();
        println!("{i},{},{},{:e},{:e},{:e},{:e},{:e}", g("r_m"), g("z_m"),
            c.conductivity_w_m_k[0], c.conductivity_w_m_k[1], c.viscosity_pa_s[0], c.viscosity_pa_s[1],
            c.mixture_mean_free_path_m);
    }
}
