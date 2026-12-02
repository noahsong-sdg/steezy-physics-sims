//! Coupled 1D depth target PDE solver (IMEX-Euler with step doubling).
//! Self-contained, zero-dependency Rust 2024 port of `src/coupled-target.ts`,
//! `src/target-conduction.ts`, `src/target-isotopes.ts`, `src/target-material.ts`,
//! `src/deuteron-stopping.ts`, and `dtCrossSectionM2` from `src/fusion-reactor.ts`.

const E_CHARGE: f64 = 1.602176634e-19;
const KEV_J: f64 = 1000.0 * E_CHARGE;
const KB_EV: f64 = 8.617333262145e-5;
const Q_KEV: f64 = 17600.0;
const UNIT_KEV_M2: f64 = 1e-22;
const MIN_STOPPING_ENERGY_KEV: f64 = 0.5 / 0.6;
const MAX_STOPPING_ENERGY_KEV: f64 = 500.0;

const MAX_DEPTH_CELLS: usize = 32;
const MAX_BACKING_CELLS: usize = 64;
const MAX_THERMAL_CELLS: usize = MAX_DEPTH_CELLS + MAX_BACKING_CELLS;

pub const PARAMS_LEN: usize = 39;
pub const SUMMARY_LEN: usize = 5;
pub const SAMPLE_SCALARS: usize = 28;

pub const STATUS_OK: i32 = 0;
pub const STATUS_INVALID_INPUT: i32 = 1;
pub const STATUS_FINITE_DOMAIN: i32 = 2;
pub const STATUS_PACKING_ROUNDOFF: i32 = 3;
pub const STATUS_STOPPING_DOMAIN: i32 = 4;
pub const STATUS_RADIATION_DRIFT: i32 = 5;
pub const STATUS_ATTEMPT_BUDGET: i32 = 6;
pub const STATUS_TIMESTEP_UNDERFLOW: i32 = 7;
pub const STATUS_OUTPUT_DOMAIN: i32 = 8;
pub const STATUS_CONDUCTION_DOMAIN: i32 = 9;
pub const STATUS_ISOTOPE_DOMAIN: i32 = 10;

const COEFF_Z1: [f64; 4] = [
    1.440_f32 as f64,
    242.6_f32 as f64,
    12000.0_f32 as f64,
    0.1159_f32 as f64,
];
const COEFF_Z3: [f64; 4] = [
    1.600_f32 as f64,
    725.6_f32 as f64,
    3013.0_f32 as f64,
    0.04578_f32 as f64,
];

const NUCLEAR_TABLE: [(f64, f64); 104] = [
    (1e8, 5.831e-8),
    (8e7, 7.288e-8),
    (6e7, 9.719e-8),
    (5e7, 1.166e-7),
    (4e7, 1.457e-7),
    (3e7, 1.942e-7),
    (2e7, 2.916e-7),
    (1.5e7, 3.887e-7),
    (1e7, 5.833e-7),
    (8e6, 7.287e-7),
    (6e6, 9.712e-7),
    (5e6, 1.166e-6),
    (4e6, 1.457e-6),
    (3e6, 1.941e-6),
    (2e6, 2.911e-6),
    (1.5e6, 3.878e-6),
    (1e6, 5.810e-6),
    (8e5, 7.262e-6),
    (6e5, 9.663e-6),
    (5e5, 1.157e-5),
    (4e5, 1.442e-5),
    (3e5, 1.913e-5),
    (2e5, 2.845e-5),
    (1.5e5, 3.762e-5),
    (1e5, 5.554e-5),
    (8e4, 6.866e-5),
    (6e4, 9.020e-5),
    (5e4, 1.070e-4),
    (4e4, 1.319e-4),
    (3e4, 1.722e-4),
    (2e4, 2.499e-4),
    (1.5e4, 3.248e-4),
    (1e4, 4.688e-4),
    (8e3, 5.729e-4),
    (6e3, 7.411e-4),
    (5e3, 8.718e-4),
    (4e3, 1.063e-3),
    (3e3, 1.370e-3),
    (2e3, 1.955e-3),
    (1.5e3, 2.511e-3),
    (1e3, 3.563e-3),
    (8e2, 4.314e-3),
    (6e2, 5.511e-3),
    (5e2, 6.430e-3),
    (4e2, 7.756e-3),
    (3e2, 9.855e-3),
    (2e2, 1.375e-2),
    (1.5e2, 1.736e-2),
    (1e2, 2.395e-2),
    (8e1, 2.850e-2),
    (6e1, 3.552e-2),
    (5e1, 4.073e-2),
    (4e1, 4.802e-2),
    (3e1, 5.904e-2),
    (1.5e1, 9.426e-2),
    (1e1, 1.210e-1),
    (8.0, 1.377e-1),
    (6.0, 1.611e-1),
    (5.0, 1.768e-1),
    (4.0, 1.968e-1),
    (3.0, 2.235e-1),
    (2.0, 2.613e-1),
    (1.5, 2.871e-1),
    (1.0, 3.199e-1),
    (0.8, 3.354e-1),
    (0.6, 3.523e-1),
    (0.5, 3.609e-1),
    (0.4, 3.693e-1),
    (0.3, 3.766e-1),
    (0.2, 3.803e-1),
    (0.15, 3.788e-1),
    (0.1, 3.711e-1),
    (0.08, 3.644e-1),
    (0.06, 3.530e-1),
    (0.05, 3.444e-1),
    (0.04, 3.323e-1),
    (0.03, 3.144e-1),
    (0.02, 2.854e-1),
    (0.015, 2.629e-1),
    (0.01, 2.298e-1),
    (0.008, 2.115e-1),
    (0.006, 1.883e-1),
    (0.005, 1.741e-1),
    (0.004, 1.574e-1),
    (0.003, 1.372e-1),
    (0.002, 1.116e-1),
    (0.0015, 9.559e-2),
    (0.001, 7.601e-2),
    (0.0008, 6.668e-2),
    (0.0006, 5.605e-2),
    (0.0005, 5.008e-2),
    (0.0004, 4.352e-2),
    (0.0003, 3.617e-2),
    (0.0002, 2.768e-2),
    (0.00015, 2.279e-2),
    (0.0001, 1.723e-2),
    (0.00008, 1.473e-2),
    (0.00006, 1.200e-2),
    (0.00005, 1.052e-2),
    (0.00004, 8.950e-3),
    (0.00003, 7.246e-3),
    (0.00002, 5.358e-3),
    (0.000015, 4.313e-3),
    (0.0, 3.166e-3),
];

#[inline]
fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a >= b {
        a
    } else {
        b
    }
}

#[inline]
fn mean_position(tau: f64) -> f64 {
    if tau < 1e-3 {
        0.5 - tau / 12.0 + (tau * tau * tau) / 720.0
    } else {
        1.0 / tau - 1.0 / tau.exp_m1()
    }
}

#[inline]
fn dt_cross_section_m2(energy_cm_kev: f64) -> Result<f64, i32> {
    if !energy_cm_kev.is_finite() || !(0.5..=550.0).contains(&energy_cm_kev) {
        return Err(STATUS_STOPPING_DOMAIN);
    }
    let e = energy_cm_kev;
    let s = (6.927e4 + e * (7.454e8 + e * (2.050e6 + e * 5.2002e4)))
        / (1.0 + e * (6.38e1 + e * (-9.95e-1 + e * (6.981e-5 + e * 1.728e-4))));
    Ok(s / e * (-34.3827 / e.sqrt()).exp() * 1e-31)
}

#[inline]
fn stopping_for_composition(energy_kev: f64, t: f64, d: f64, cbrt_3: f64) -> Result<f64, i32> {
    if !t.is_finite() || !d.is_finite() || t < 0.0 || d < 0.0 || t + d > 1.0 {
        return Err(STATUS_STOPPING_DOMAIN);
    }
    if !energy_kev.is_finite()
        || !(MIN_STOPPING_ENERGY_KEV..=MAX_STOPPING_ENERGY_KEV).contains(&energy_kev)
    {
        return Err(STATUS_STOPPING_DOMAIN);
    }
    let per_u = energy_kev / 2.0;
    let tt = if per_u > 10.0 { per_u } else { 10.0 };
    let factor = if per_u < 10.0 {
        (per_u / 10.0).sqrt()
    } else {
        1.0
    };
    let tt_pow = tt.powf(0.45);
    let li_e = {
        let [a, b, c, dd] = COEFF_Z3;
        let low = a * tt_pow;
        let high = b / tt * (1.0 + c / tt + dd * tt).ln();
        low * high / (low + high) * factor * UNIT_KEV_M2
    };
    let electronic = if d != 0.0 || t != 0.0 {
        let [a, b, c, dd] = COEFF_Z1;
        let low = a * tt_pow;
        let high = b / tt * (1.0 + c / tt + dd * tt).ln();
        let h_e = low * high / (low + high) * factor * UNIT_KEV_M2;
        li_e + d * h_e + t * h_e
    } else {
        li_e
    };
    let li_n = nuclear_atom_precomp(energy_kev, 3, 7.0, cbrt_3);
    let d_n = if d != 0.0 {
        nuclear_atom_precomp(energy_kev, 1, 2.0, 1.0)
    } else {
        0.0
    };
    let t_n = if t != 0.0 {
        nuclear_atom_precomp(energy_kev, 1, 3.0, 1.0)
    } else {
        0.0
    };
    let nuclear = li_n + d * d_n + t * t_n;
    Ok(electronic + nuclear)
}

#[inline]
fn nuclear_atom_precomp(energy_kev: f64, z: u8, target_mass_u: f64, cbrt_z: f64) -> f64 {
    let zf = z as f64;
    let rm = (2.0 + target_mass_u) * cbrt_z;
    let reduced = 32.536 * target_mass_u * energy_kev / (zf * rm);
    let value = if reduced < NUCLEAR_TABLE[0].0 {
        let mut lo = 0usize;
        let mut hi = NUCLEAR_TABLE.len() - 2;
        while lo < hi {
            let mid = lo + (hi - lo).div_ceil(2);
            if reduced <= NUCLEAR_TABLE[mid].0 {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }
        let (high_x, high_y) = NUCLEAR_TABLE[lo];
        let (low_x, low_y) = NUCLEAR_TABLE[lo + 1];
        (high_y - low_y) * (reduced - low_x) / (high_x - low_x) + low_y
    } else {
        NUCLEAR_TABLE[0].1
    };
    value * 8.462 * zf * 2.0 / rm * UNIT_KEV_M2
}

#[inline]
fn accurate_sum_8(terms: [f64; 8]) -> f64 {
    let mut value = 0.0;
    let mut remainder = 0.0;
    for term in terms {
        let next = value + term;
        let part = next - value;
        remainder += (value - (next - part)) + (term - part);
        value = next;
    }
    value + remainder
}

struct Config {
    n: usize,
    nb: usize,
    m: usize,
    beam_energy_kev: f64,
    beam_current_a: f64,
    beam_area_m2: f64,
    material_column_m2: f64,
    target_column_m2: f64,
    exposure_s: f64,
    alpha_deposited_fraction: f64,
    film_thickness_m: f64,
    film_conductivity_wmk: f64,
    film_heat_capacity_jm3k: f64,
    backing_thickness_m: f64,
    backing_conductivity_wmk: f64,
    backing_heat_capacity_jm3k: f64,
    contact_resistance_m2k_per_w: f64,
    back_heat_transfer_wm2k: f64,
    coolant_k: f64,
    initial_k: f64,
    replacement_probability: f64,
    diffusivity_m2s: f64,
    diffusion_activation_ev: f64,
    release_attempt_rate_s: f64,
    release_activation_ev: f64,
    surface_release_velocity_ms: f64,
    surface_release_activation_ev: f64,
    back_permeation_velocity_ms: f64,
    back_permeation_activation_ev: f64,
    renewal_rate_s: f64,
    renewal_tritium_fraction: f64,
    pulse_period_s: f64,
    pulse_duty: f64,
    cooldown_s: f64,
    relative_tolerance: f64,
    absolute_tolerance: f64,
    max_step_s: f64,
    max_adaptive_attempts: u64,
    has_radiation: bool,
    radiation_total_w: f64,
    weights: [f64; MAX_DEPTH_CELLS],
    radiation_cell_w: [f64; MAX_THERMAL_CELLS],
}

struct ThermalPrecomp {
    capacity: [f64; MAX_THERMAL_CELLS],
    conductance: [f64; MAX_THERMAL_CELLS],
    back_conductance: f64,
    split_left: f64,
    split_right: f64,
    cbrt_3: f64,
}

#[derive(Clone, Copy)]
struct State {
    t: [f64; MAX_DEPTH_CELLS],
    d: [f64; MAX_DEPTH_CELLS],
    v: [f64; MAX_DEPTH_CELLS],
    temperature: [f64; MAX_THERMAL_CELLS],
    t_roundoff: [f64; MAX_DEPTH_CELLS],
    d_roundoff: [f64; MAX_DEPTH_CELLS],
    v_roundoff: [f64; MAX_DEPTH_CELLS],
    fused: f64,
    incident: f64,
    retained: f64,
    unretained: f64,
    released_t: f64,
    released_d: f64,
    added_t: f64,
    added_d: f64,
    beam_on_s: f64,
    incident_energy: f64,
    nuclear_energy: f64,
    deposited_energy: f64,
    transport_energy: f64,
    neutron_energy: f64,
    escaping_alpha_energy: f64,
    coolant_energy: f64,
}

struct BeamPlan {
    reaction: [f64; MAX_DEPTH_CELLS],
    heat: [f64; MAX_THERMAL_CELLS],
    neutron: f64,
    alpha_escape: f64,
    probability: f64,
}

fn parse_config(
    params: &[f64],
    weights_in: &[f64],
    radiation_in: &[f64],
) -> Result<Config, i32> {
    if params.len() != PARAMS_LEN || !params.iter().all(|v| v.is_finite()) {
        return Err(STATUS_INVALID_INPUT);
    }
    let n_f = params[0];
    let nb_f = params[1];
    let max_att_f = params[36];
    if n_f.fract() != 0.0
        || !(2.0..=32.0).contains(&n_f)
        || nb_f.fract() != 0.0
        || !(1.0..=64.0).contains(&nb_f)
        || max_att_f.fract() != 0.0
        || !(1.0..=1_000_000.0).contains(&max_att_f)
    {
        return Err(STATUS_INVALID_INPUT);
    }
    let n = n_f as usize;
    let nb = nb_f as usize;
    let m = n + nb;
    if weights_in.len() != n || radiation_in.len() != m {
        return Err(STATUS_INVALID_INPUT);
    }

    let has_rad_f = params[37];
    if has_rad_f != 0.0 && has_rad_f != 1.0 {
        return Err(STATUS_INVALID_INPUT);
    }
    let has_radiation = has_rad_f == 1.0;

    let cfg = Config {
        n,
        nb,
        m,
        beam_energy_kev: params[2],
        beam_current_a: params[3],
        beam_area_m2: params[4],
        material_column_m2: params[5],
        target_column_m2: params[6],
        exposure_s: params[7],
        alpha_deposited_fraction: params[8],
        film_thickness_m: params[9],
        film_conductivity_wmk: params[10],
        film_heat_capacity_jm3k: params[11],
        backing_thickness_m: params[12],
        backing_conductivity_wmk: params[13],
        backing_heat_capacity_jm3k: params[14],
        contact_resistance_m2k_per_w: params[15],
        back_heat_transfer_wm2k: params[16],
        coolant_k: params[17],
        initial_k: params[18],
        replacement_probability: params[19],
        diffusivity_m2s: params[20],
        diffusion_activation_ev: params[21],
        release_attempt_rate_s: params[22],
        release_activation_ev: params[23],
        surface_release_velocity_ms: params[24],
        surface_release_activation_ev: params[25],
        back_permeation_velocity_ms: params[26],
        back_permeation_activation_ev: params[27],
        renewal_rate_s: params[28],
        renewal_tritium_fraction: params[29],
        pulse_period_s: params[30],
        pulse_duty: params[31],
        cooldown_s: params[32],
        relative_tolerance: params[33],
        absolute_tolerance: params[34],
        max_step_s: params[35],
        max_adaptive_attempts: max_att_f as u64,
        has_radiation,
        radiation_total_w: params[38],
        weights: [0.0; MAX_DEPTH_CELLS],
        radiation_cell_w: [0.0; MAX_THERMAL_CELLS],
    };

    if cfg.material_column_m2 <= 0.0
        || cfg.beam_area_m2 <= 0.0
        || cfg.beam_current_a < 0.0
        || !(20.0..=500.0).contains(&cfg.beam_energy_kev)
        || cfg.target_column_m2 < 0.0
        || cfg.target_column_m2 > cfg.material_column_m2
        || cfg.exposure_s < 0.0
        || !(0.0..=1.0).contains(&cfg.alpha_deposited_fraction)
        || cfg.film_thickness_m <= 0.0
        || cfg.backing_thickness_m <= 0.0
        || cfg.film_conductivity_wmk <= 0.0
        || cfg.backing_conductivity_wmk <= 0.0
        || cfg.film_heat_capacity_jm3k <= 0.0
        || cfg.backing_heat_capacity_jm3k <= 0.0
        || cfg.coolant_k <= 0.0
        || cfg.initial_k <= 0.0
        || cfg.pulse_period_s <= 0.0
        || cfg.max_step_s <= 0.0
        || cfg.contact_resistance_m2k_per_w < 0.0
        || cfg.back_heat_transfer_wm2k < 0.0
        || cfg.diffusivity_m2s < 0.0
        || cfg.diffusion_activation_ev < 0.0
        || cfg.release_attempt_rate_s < 0.0
        || cfg.release_activation_ev < 0.0
        || cfg.surface_release_velocity_ms < 0.0
        || cfg.surface_release_activation_ev < 0.0
        || cfg.back_permeation_velocity_ms < 0.0
        || cfg.back_permeation_activation_ev < 0.0
        || cfg.renewal_rate_s < 0.0
        || cfg.cooldown_s < 0.0
        || !(0.0..=1.0).contains(&cfg.replacement_probability)
        || !(0.0..=1.0).contains(&cfg.renewal_tritium_fraction)
        || !(0.0..=1.0).contains(&cfg.pulse_duty)
        || !(1e-8..=1e-2).contains(&cfg.relative_tolerance)
        || !(1e-12..=1e-4).contains(&cfg.absolute_tolerance)
        || (cfg.exposure_s / cfg.pulse_period_s).ceil() > 4096.0
        || cfg.radiation_total_w < 0.0
    {
        return Err(STATUS_INVALID_INPUT);
    }

    let mut cfg = cfg;
    let mut w_sum = 0.0;
    for i in 0..n {
        let w = weights_in[i];
        if !w.is_finite() || w < 0.0 {
            return Err(STATUS_INVALID_INPUT);
        }
        w_sum += w;
    }
    if !w_sum.is_finite() || w_sum <= 0.0 {
        return Err(STATUS_INVALID_INPUT);
    }
    for i in 0..n {
        cfg.weights[i] = weights_in[i] / w_sum;
    }

    for i in 0..m {
        let p = radiation_in[i];
        if !p.is_finite() || p < 0.0 {
            return Err(STATUS_INVALID_INPUT);
        }
        cfg.radiation_cell_w[i] = p;
    }
    Ok(cfg)
}

fn build_thermal(cfg: &Config) -> Result<ThermalPrecomp, i32> {
    let mut capacity = [0.0; MAX_THERMAL_CELLS];
    let mut half_res = [0.0; MAX_THERMAL_CELLS];
    let mut conductance = [0.0; MAX_THERMAL_CELLS];

    let dz = cfg.film_thickness_m / (cfg.n as f64);
    let nb_sq = (cfg.nb as f64) * (cfg.nb as f64);
    for i in 0..cfg.n {
        let cap = dz * cfg.film_heat_capacity_jm3k;
        let hr = dz / (2.0 * cfg.film_conductivity_wmk);
        if !cap.is_finite() || cap <= 0.0 || !hr.is_finite() || hr <= 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        capacity[i] = cap;
        half_res[i] = hr;
    }
    for i in 0..cfg.nb {
        let w = cfg.backing_thickness_m * ((2 * i + 1) as f64) / nb_sq;
        let cap = w * cfg.backing_heat_capacity_jm3k;
        let hr = w / (2.0 * cfg.backing_conductivity_wmk);
        if !cap.is_finite() || cap <= 0.0 || !hr.is_finite() || hr <= 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        capacity[cfg.n + i] = cap;
        half_res[cfg.n + i] = hr;
    }

    for i in 0..(cfg.m - 1) {
        let r_contact = if i == cfg.n - 1 {
            cfg.contact_resistance_m2k_per_w
        } else {
            0.0
        };
        let g = 1.0 / (half_res[i] + r_contact + half_res[i + 1]);
        if !g.is_finite() || g <= 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        conductance[i] = g;
    }

    let back_resistance = half_res[cfg.m - 1];
    let h = cfg.back_heat_transfer_wm2k;
    let back_conductance = if h == 0.0 {
        0.0
    } else if h * back_resistance < 1.0 {
        h / (1.0 + h * back_resistance)
    } else {
        1.0 / (back_resistance + 1.0 / h)
    };
    if !back_resistance.is_finite() || !back_conductance.is_finite() {
        return Err(STATUS_CONDUCTION_DOMAIN);
    }

    let left_r = half_res[cfg.n - 1] + cfg.contact_resistance_m2k_per_w;
    let right_r = half_res[cfg.n];
    let sum_r = left_r + right_r;
    if !left_r.is_finite()
        || left_r <= 0.0
        || !right_r.is_finite()
        || right_r <= 0.0
        || !sum_r.is_finite()
    {
        return Err(STATUS_CONDUCTION_DOMAIN);
    }

    Ok(ThermalPrecomp {
        capacity,
        conductance,
        back_conductance,
        split_left: right_r / sum_r,
        split_right: left_r / sum_r,
        cbrt_3: 3.0_f64.cbrt(),
    })
}

fn depth_beam(
    cfg: &Config,
    thermal: &ThermalPrecomp,
    state: &State,
    max_packing_roundoff: &mut f64,
) -> Result<BeamPlan, i32> {
    let n = cfg.n;
    let site_step = cfg.material_column_m2 / (n as f64) / 4.0;
    let mut reaction = [0.0; MAX_DEPTH_CELLS];
    let mut heat = [0.0; MAX_THERMAL_CELLS];
    let mut energy = cfg.beam_energy_kev;
    let mut survival = 1.0;
    let mut neutron = 0.0;
    let mut alpha_escape = 0.0;
    let packing_bound = 64.0 * f64::EPSILON * (n as f64);

    for i in 0..n {
        let ti = state.t[i];
        let di = state.d[i];
        let vi = state.v[i];
        let occupied = ti + di;
        let total = occupied + vi;
        let residual = (total - 1.0).abs();
        if !ti.is_finite()
            || ti < 0.0
            || !di.is_finite()
            || di < 0.0
            || !vi.is_finite()
            || vi < 0.0
            || !total.is_finite()
            || total == 0.0
            || residual > packing_bound
        {
            return Err(STATUS_PACKING_ROUNDOFF);
        }
        *max_packing_roundoff = js_max(*max_packing_roundoff, residual);

        let hydrogen = occupied / total;
        let tritium = if occupied == 0.0 {
            0.0
        } else {
            hydrogen * (ti / occupied)
        };
        let deuterium = hydrogen - tritium;

        let mut a = stopping_for_composition(energy, tritium, deuterium, thermal.cbrt_3)?;
        for _ in 0..4 {
            let left = energy;
            let b = stopping_for_composition(
                left - site_step * a / 2.0,
                tritium,
                deuterium,
                thermal.cbrt_3,
            )?;
            let d = stopping_for_composition(
                left - site_step * b / 2.0,
                tritium,
                deuterium,
                thermal.cbrt_3,
            )?;
            let f = stopping_for_composition(
                left - site_step * d,
                tritium,
                deuterium,
                thermal.cbrt_3,
            )?;
            energy = left - site_step * (a + 2.0 * b + 2.0 * d + f) / 6.0;
            a = stopping_for_composition(energy, tritium, deuterium, thermal.cbrt_3)?;
            let tau = site_step * ti * dt_cross_section_m2(0.6 * (left + energy) / 2.0)?;
            let attenuation = -(-tau).exp_m1();
            let reacted = survival * attenuation;
            let stopped = (left - energy)
                * survival
                * if tau == 0.0 {
                    1.0
                } else {
                    attenuation / tau
                };
            let reaction_energy = reacted * (left - (left - energy) * mean_position(tau));
            let alpha = 0.2 * Q_KEV * reacted + 0.44 * reaction_energy;
            reaction[i] += reacted;
            heat[i] += stopped + cfg.alpha_deposited_fraction * alpha;
            neutron += 0.8 * Q_KEV * reacted + 0.56 * reaction_energy;
            alpha_escape += (1.0 - cfg.alpha_deposited_fraction) * alpha;
            survival *= (-tau).exp();
        }
    }

    heat[n - 1] += survival * energy * thermal.split_left;
    heat[n] = survival * energy * thermal.split_right;

    let mut probability = 0.0;
    for i in 0..n {
        probability += reaction[i];
    }

    Ok(BeamPlan {
        reaction,
        heat,
        neutron,
        alpha_escape,
        probability,
    })
}

fn advance_target_isotope(
    n: usize,
    values: &[f64; MAX_DEPTH_CELLS],
    roundoff: &[f64; MAX_DEPTH_CELLS],
    source: &[f64; MAX_DEPTH_CELLS],
    loss: &[f64; MAX_DEPTH_CELLS],
    faces: &[f64; MAX_DEPTH_CELLS],
    dt: f64,
    next_out: &mut [f64; MAX_DEPTH_CELLS],
    rem_out: &mut [f64; MAX_DEPTH_CELLS],
) -> Result<(), i32> {
    let mut reference = f64::INFINITY;
    for i in 0..n {
        let cand = (values[i] + source[i]) / (1.0 + dt * loss[i]);
        if cand.is_nan() {
            reference = f64::NAN;
            break;
        }
        if cand < reference {
            reference = cand;
        }
    }
    if !reference.is_finite() {
        return Err(STATUS_ISOTOPE_DOMAIN);
    }

    let mut pivot = [0.0; MAX_DEPTH_CELLS];
    let mut coupling = [0.0; MAX_DEPTH_CELLS];
    let mut rhs = [0.0; MAX_DEPTH_CELLS];
    let mut fractions = [0.0; MAX_DEPTH_CELLS];

    for i in 0..n {
        pivot[i] = 1.0 + dt * loss[i];
        rhs[i] = (values[i] - reference) + roundoff[i] + source[i] - dt * loss[i] * reference;
        if !pivot[i].is_finite() || !rhs[i].is_finite() {
            return Err(STATUS_ISOTOPE_DOMAIN);
        }
    }
    for i in 0..(n - 1) {
        coupling[i] = dt * faces[i];
        if !coupling[i].is_finite() {
            return Err(STATUS_ISOTOPE_DOMAIN);
        }
    }

    for i in 1..n {
        let denominator = pivot[i - 1] + coupling[i - 1];
        if !denominator.is_finite() {
            return Err(STATUS_ISOTOPE_DOMAIN);
        }
        fractions[i - 1] = coupling[i - 1] / denominator;
        pivot[i] += coupling[i - 1] * (pivot[i - 1] / denominator);
    }

    let solve = |rhs_in: &[f64; MAX_DEPTH_CELLS]| -> [f64; MAX_DEPTH_CELLS] {
        let mut out = *rhs_in;
        for i in 1..n {
            out[i] += fractions[i - 1] * out[i - 1];
        }
        out[n - 1] /= pivot[n - 1];
        for i in (0..(n - 1)).rev() {
            out[i] = (out[i] + coupling[i] * out[i + 1]) / (pivot[i] + coupling[i]);
        }
        out
    };

    let out = solve(&rhs);
    let mut flux = [0.0; MAX_DEPTH_CELLS];
    for i in 0..(n - 1) {
        flux[i] = coupling[i] * (out[i + 1] - out[i]);
    }

    let mut residual = [0.0; MAX_DEPTH_CELLS];
    for i in 0..n {
        residual[i] = accurate_sum_8([
            values[i] - reference,
            roundoff[i],
            source[i],
            -dt * loss[i] * reference,
            -out[i],
            -dt * loss[i] * out[i],
            if i < n - 1 { flux[i] } else { 0.0 },
            if i > 0 { -flux[i - 1] } else { 0.0 },
        ]);
    }
    let correction = solve(&residual);

    for i in 0..n {
        let value = reference + out[i];
        let part = value - reference;
        let low = (reference - (value - part)) + (out[i] - part) + correction[i];
        let corrected = value + low;
        let low_part = corrected - value;
        next_out[i] = corrected;
        rem_out[i] = (value - (corrected - low_part)) + (low - low_part);
    }
    Ok(())
}

fn advance_target_conduction(
    m: usize,
    coolant_k: f64,
    thermal: &ThermalPrecomp,
    temperature_k: &[f64; MAX_THERMAL_CELLS],
    duration_s: f64,
    forcing: &[f64; MAX_THERMAL_CELLS],
    temp_out: &mut [f64; MAX_THERMAL_CELLS],
) -> Result<f64, i32> {
    if !duration_s.is_finite() || duration_s < 0.0 {
        return Err(STATUS_CONDUCTION_DOMAIN);
    }
    let mut old = [0.0; MAX_THERMAL_CELLS];
    let mut coupling = [0.0; MAX_THERMAL_CELLS];
    let mut pivot = [0.0; MAX_THERMAL_CELLS];
    let mut eliminated = [0.0; MAX_THERMAL_CELLS];

    for i in 0..m {
        let t = temperature_k[i];
        let q = forcing[i];
        if !t.is_finite() || t <= 0.0 || !q.is_finite() || q < 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        old[i] = t - coolant_k;
        let rhs_i = thermal.capacity[i] * old[i] + duration_s * q;
        if !rhs_i.is_finite() {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        pivot[i] = thermal.capacity[i];
        eliminated[i] = rhs_i;
    }
    for i in 0..(m - 1) {
        let c = thermal.conductance[i] * duration_s;
        if !c.is_finite() {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        coupling[i] = c;
    }
    let back_coupling = thermal.back_conductance * duration_s;
    if !back_coupling.is_finite() {
        return Err(STATUS_CONDUCTION_DOMAIN);
    }
    pivot[m - 1] += back_coupling;

    for i in 1..m {
        let g = coupling[i - 1];
        let denominator = pivot[i - 1] + g;
        if !denominator.is_finite() || denominator <= 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        let fraction = g / denominator;
        eliminated[i] += fraction * eliminated[i - 1];
        pivot[i] += g * (pivot[i - 1] / denominator);
    }
    for i in 0..m {
        if !pivot[i].is_finite() || pivot[i] <= 0.0 || !eliminated[i].is_finite() {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
    }

    let mut next = [0.0; MAX_THERMAL_CELLS];
    next[m - 1] = eliminated[m - 1] / pivot[m - 1];
    for i in (0..(m - 1)).rev() {
        next[i] = (eliminated[i] + coupling[i] * next[i + 1]) / (pivot[i] + coupling[i]);
    }

    let mut deposited_sum = 0.0;
    let mut stored_change = 0.0;
    for i in 0..m {
        let res_t = if duration_s == 0.0 {
            temperature_k[i]
        } else {
            coolant_k + next[i]
        };
        if !res_t.is_finite() || res_t <= 0.0 {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
        temp_out[i] = res_t;
        deposited_sum += forcing[i];
        if duration_s != 0.0 {
            stored_change += thermal.capacity[i] * (next[i] - old[i]);
        }
    }
    for i in 0..(m - 1) {
        let flux = thermal.conductance[i] * (next[i] - next[i + 1]);
        if !flux.is_finite() {
            return Err(STATUS_CONDUCTION_DOMAIN);
        }
    }
    let back_flux = thermal.back_conductance * next[m - 1];
    let deposited_jm2 = duration_s * deposited_sum;
    let coolant_jm2 = duration_s * back_flux;
    let residual = deposited_jm2 - stored_change - coolant_jm2;
    if !back_flux.is_finite()
        || !deposited_jm2.is_finite()
        || !stored_change.is_finite()
        || !coolant_jm2.is_finite()
        || !residual.is_finite()
    {
        return Err(STATUS_CONDUCTION_DOMAIN);
    }
    Ok(coolant_jm2)
}

#[allow(clippy::too_many_arguments)]
fn advance_state(
    cfg: &Config,
    thermal: &ThermalPrecomp,
    flux: f64,
    dz: f64,
    initial_plan: &BeamPlan,
    s: &State,
    dt: f64,
    on: bool,
    precomputed_plan: Option<&BeamPlan>,
    max_packing_roundoff: &mut f64,
    max_radiation_source_drift: &mut f64,
) -> Result<Option<State>, i32> {
    let n = cfg.n;
    let m = cfg.m;
    let nf = n as f64;
    let column = cfg.material_column_m2;
    let area = cfg.beam_area_m2;

    let owned_plan;
    let plan: &BeamPlan = if on {
        if let Some(p) = precomputed_plan {
            p
        } else {
            owned_plan = depth_beam(cfg, thermal, s, max_packing_roundoff)?;
            &owned_plan
        }
    } else {
        owned_plan = BeamPlan {
            reaction: [0.0; MAX_DEPTH_CELLS],
            heat: [0.0; MAX_THERMAL_CELLS],
            neutron: 0.0,
            alpha_escape: 0.0,
            probability: 0.0,
        };
        &owned_plan
    };

    let j = if on { flux } else { 0.0 };
    let mut fusion = [0.0; MAX_DEPTH_CELLS];
    for i in 0..n {
        fusion[i] = dt * j * plan.reaction[i] * nf / column;
    }

    if cfg.has_radiation && on {
        let mut drift = (plan.neutron / initial_plan.neutron - 1.0).abs();
        for i in 0..n {
            drift = js_max(drift, (plan.reaction[i] / initial_plan.reaction[i] - 1.0).abs());
        }
        *max_radiation_source_drift = js_max(*max_radiation_source_drift, drift);
        if !drift.is_finite() || drift > 1e-6 {
            return Err(STATUS_RADIATION_DRIFT);
        }
    }

    for i in 0..n {
        if fusion[i] > s.t[i] {
            return Ok(None);
        }
    }

    let mut b = [0.0; MAX_DEPTH_CELLS];
    let mut release = [0.0; MAX_DEPTH_CELLS];
    let mut diffusion = [0.0; MAX_DEPTH_CELLS];
    let mut faces = [0.0; MAX_DEPTH_CELLS];
    let mut loss = [0.0; MAX_DEPTH_CELLS];
    let mut vac_loss = [0.0; MAX_DEPTH_CELLS];
    let renewal = cfg.renewal_rate_s;
    let dz_sq = dz * dz;

    for i in 0..n {
        let bi = j * (1.0 - plan.probability) * cfg.replacement_probability * cfg.weights[i] * nf
            / column;
        b[i] = bi;
        let temp = s.temperature[i];
        let mut rel = if cfg.release_attempt_rate_s != 0.0 {
            cfg.release_attempt_rate_s * (-cfg.release_activation_ev / (KB_EV * temp)).exp()
        } else {
            0.0
        };
        if i == 0 && cfg.surface_release_velocity_ms != 0.0 {
            rel += (cfg.surface_release_velocity_ms / dz)
                * (-cfg.surface_release_activation_ev / (KB_EV * temp)).exp();
        }
        if i == n - 1 && cfg.back_permeation_velocity_ms != 0.0 {
            rel += (cfg.back_permeation_velocity_ms / dz)
                * (-cfg.back_permeation_activation_ev / (KB_EV * temp)).exp();
        }
        release[i] = rel;
        diffusion[i] = if cfg.diffusivity_m2s != 0.0 {
            cfg.diffusivity_m2s * (-cfg.diffusion_activation_ev / (KB_EV * temp)).exp()
        } else {
            0.0
        };
        loss[i] = bi + rel + renewal;
        vac_loss[i] = bi + renewal;
    }
    for i in 0..(n - 1) {
        let d_prev = diffusion[i];
        let d_next = diffusion[i + 1];
        faces[i] = if d_next == 0.0 || d_prev == 0.0 {
            0.0
        } else {
            2.0 / (1.0 / d_next + 1.0 / d_prev) / dz_sq
        };
    }

    let mut t_source = [0.0; MAX_DEPTH_CELLS];
    let mut d_source = [0.0; MAX_DEPTH_CELLS];
    for i in 0..n {
        t_source[i] = -fusion[i] + dt * renewal * cfg.renewal_tritium_fraction;
        d_source[i] = dt * (renewal * (1.0 - cfg.renewal_tritium_fraction) + b[i]);
    }

    let mut next_t = [0.0; MAX_DEPTH_CELLS];
    let mut next_t_rem = [0.0; MAX_DEPTH_CELLS];
    advance_target_isotope(
        n,
        &s.t,
        &s.t_roundoff,
        &t_source,
        &loss,
        &faces,
        dt,
        &mut next_t,
        &mut next_t_rem,
    )?;

    let mut next_d = [0.0; MAX_DEPTH_CELLS];
    let mut next_d_rem = [0.0; MAX_DEPTH_CELLS];
    advance_target_isotope(
        n,
        &s.d,
        &s.d_roundoff,
        &d_source,
        &loss,
        &faces,
        dt,
        &mut next_d,
        &mut next_d_rem,
    )?;

    let mut v_source = [0.0; MAX_DEPTH_CELLS];
    for i in 0..n {
        v_source[i] = fusion[i] + dt * release[i] * (next_t[i] + next_d[i]);
    }
    let mut next_v = [0.0; MAX_DEPTH_CELLS];
    let mut next_v_rem = [0.0; MAX_DEPTH_CELLS];
    advance_target_isotope(
        n,
        &s.v,
        &s.v_roundoff,
        &v_source,
        &vac_loss,
        &faces,
        dt,
        &mut next_v,
        &mut next_v_rem,
    )?;

    for i in 0..n {
        if next_t[i] < 0.0
            || !next_t[i].is_finite()
            || next_d[i] < 0.0
            || !next_d[i].is_finite()
            || next_v[i] < 0.0
            || !next_v[i].is_finite()
        {
            return Ok(None);
        }
    }

    let mut primary_sum = 0.0;
    let mut forcing = [0.0; MAX_THERMAL_CELLS];
    for i in 0..m {
        let p = j * plan.heat[i] * KEV_J;
        primary_sum += p;
        forcing[i] = if cfg.has_radiation && on {
            p + cfg.radiation_cell_w[i] / area
        } else {
            p
        };
    }

    let mut next_temp = [0.0; MAX_THERMAL_CELLS];
    let coolant_jm2 = advance_target_conduction(
        m,
        cfg.coolant_k,
        thermal,
        &s.temperature,
        dt,
        &forcing,
        &mut next_temp,
    )?;

    let mut sum_fusion = 0.0;
    let mut sum_b = 0.0;
    let mut sum_rel_t = 0.0;
    let mut sum_rel_d = 0.0;
    for i in 0..n {
        sum_fusion += fusion[i];
        sum_b += b[i];
        sum_rel_t += (b[i] + release[i] + renewal) * next_t[i];
        sum_rel_d += (b[i] + release[i] + renewal) * next_d[i];
    }

    Ok(Some(State {
        t: next_t,
        d: next_d,
        v: next_v,
        temperature: next_temp,
        t_roundoff: next_t_rem,
        d_roundoff: next_d_rem,
        v_roundoff: next_v_rem,
        fused: s.fused + sum_fusion / nf,
        incident: s.incident + dt * j / column,
        retained: s.retained + dt * sum_b / nf,
        unretained: s.unretained
            + dt * j * (1.0 - plan.probability) * (1.0 - cfg.replacement_probability) / column,
        released_t: s.released_t + dt * sum_rel_t / nf,
        released_d: s.released_d + dt * sum_rel_d / nf,
        added_t: s.added_t + dt * renewal * cfg.renewal_tritium_fraction,
        added_d: s.added_d + dt * renewal * (1.0 - cfg.renewal_tritium_fraction),
        beam_on_s: s.beam_on_s + if on { dt } else { 0.0 },
        incident_energy: s.incident_energy + dt * j * cfg.beam_energy_kev * KEV_J,
        nuclear_energy: s.nuclear_energy + dt * j * plan.probability * Q_KEV * KEV_J,
        deposited_energy: s.deposited_energy + dt * primary_sum,
        transport_energy: s.transport_energy
            + if cfg.has_radiation && on {
                dt * cfg.radiation_total_w / area
            } else {
                0.0
            },
        neutron_energy: s.neutron_energy + dt * j * plan.neutron * KEV_J,
        escaping_alpha_energy: s.escaping_alpha_energy + dt * j * plan.alpha_escape * KEV_J,
        coolant_energy: s.coolant_energy + coolant_jm2,
    }))
}

fn state_error(
    cfg: &Config,
    a: &State,
    b: &State,
    fusion_scale: f64,
    atom_scale: f64,
    energy_scale: f64,
) -> f64 {
    let atol = cfg.absolute_tolerance;
    let rtol = cfg.relative_tolerance;
    let mut result = 0.0;

    for i in 0..cfg.n {
        for (av, bv) in [(a.t[i], b.t[i]), (a.d[i], b.d[i]), (a.v[i], b.v[i])] {
            let denom = atol + rtol * js_max(av.abs(), bv.abs());
            result = js_max(result, (av - bv).abs() / denom);
        }
    }
    for i in 0..cfg.m {
        let av = a.temperature[i];
        let bv = b.temperature[i];
        let denom = atol + rtol * js_max((av - cfg.initial_k).abs(), (bv - cfg.initial_k).abs());
        result = js_max(result, (av - bv).abs() / denom);
    }

    let scalars = [
        (a.fused, b.fused, fusion_scale),
        (a.retained, b.retained, atom_scale),
        (a.unretained, b.unretained, atom_scale),
        (a.released_t, b.released_t, atom_scale),
        (a.released_d, b.released_d, atom_scale),
        (a.added_t, b.added_t, atom_scale),
        (a.added_d, b.added_d, atom_scale),
        (a.incident_energy, b.incident_energy, energy_scale),
        (a.nuclear_energy, b.nuclear_energy, energy_scale),
        (a.deposited_energy, b.deposited_energy, energy_scale),
        (a.transport_energy, b.transport_energy, energy_scale),
        (a.neutron_energy, b.neutron_energy, energy_scale),
        (a.escaping_alpha_energy, b.escaping_alpha_energy, energy_scale),
        (a.coolant_energy, b.coolant_energy, energy_scale),
    ];
    for (av, bv, scale) in scalars {
        if av == bv {
            continue;
        }
        let denom = atol * scale + rtol * js_max(av.abs(), bv.abs());
        result = js_max(result, (av - bv).abs() / denom);
    }
    result
}

#[allow(clippy::too_many_arguments)]
fn write_sample(
    cfg: &Config,
    thermal: &ThermalPrecomp,
    f0: f64,
    beam_on: bool,
    s: &State,
    max_packing_roundoff: &mut f64,
    out: &mut [f64],
) -> Result<(), i32> {
    let n = cfg.n;
    let m = cfg.m;
    let nf = n as f64;
    let area = cfg.beam_area_m2;
    let column = cfg.material_column_m2;
    let counts = column * area;
    let rate = if beam_on {
        cfg.beam_current_a / E_CHARGE
    } else {
        0.0
    };

    let plan = if beam_on {
        Some(depth_beam(cfg, thermal, s, max_packing_roundoff)?)
    } else {
        None
    };

    let mut stored = 0.0;
    for i in 0..m {
        stored += thermal.capacity[i] * (s.temperature[i] - cfg.initial_k);
    }

    let probability = plan.as_ref().map_or(0.0, |p| p.probability);
    let neutron_rate_s = rate * probability;
    let neutron_mean_energy_mev = if neutron_rate_s > 0.0 {
        plan.as_ref().map_or(0.0, |p| p.neutron / p.probability / 1000.0)
    } else {
        0.0
    };

    let mut plan_heat_sum = 0.0;
    if let Some(p) = &plan {
        for i in 0..m {
            plan_heat_sum += p.heat[i];
        }
    }
    let radiation_heat_w = if beam_on && cfg.has_radiation {
        cfg.radiation_total_w
    } else {
        0.0
    };
    let assembly_heat_w = rate * plan_heat_sum * KEV_J + radiation_heat_w;

    let incident_beam_j = s.incident_energy * area;
    let nuclear_j = s.nuclear_energy * area;
    let deposited_j = (s.deposited_energy + s.transport_energy) * area;
    let primary_deposited_j = s.deposited_energy * area;
    let transport_deposited_j = s.transport_energy * area;
    let neutron_j = s.neutron_energy * area;
    let escaping_alpha_j = s.escaping_alpha_energy * area;
    let stored_change_j = stored * area;
    let coolant_j = s.coolant_energy * area;
    let beam_residual_j =
        (s.incident_energy + s.nuclear_energy - s.deposited_energy - s.neutron_energy - s.escaping_alpha_energy)
            * area;
    let thermal_residual_j = (s.deposited_energy + s.transport_energy - stored - s.coolant_energy) * area;

    let mut sum_t = 0.0;
    let mut sum_d = 0.0;
    let mut max_site_err = 0.0;
    for i in 0..n {
        sum_t += s.t[i];
        sum_d += s.d[i];
        max_site_err = js_max(max_site_err, (s.t[i] + s.d[i] + s.v[i] - 1.0).abs());
    }

    let scalars: [f64; SAMPLE_SCALARS] = [
        neutron_rate_s,
        neutron_mean_energy_mev,
        assembly_heat_w,
        radiation_heat_w,
        s.fused * counts,
        s.beam_on_s,
        s.incident * counts,
        s.released_t * counts,
        s.released_d * counts,
        s.added_t * counts,
        s.added_d * counts,
        s.retained * counts,
        s.unretained * counts,
        incident_beam_j,
        nuclear_j,
        deposited_j,
        primary_deposited_j,
        transport_deposited_j,
        neutron_j,
        escaping_alpha_j,
        stored_change_j,
        coolant_j,
        beam_residual_j,
        thermal_residual_j,
        (f0 + s.added_t - sum_t / nf - s.fused - s.released_t) * counts,
        (1.0 - f0 + s.added_d + s.retained - sum_d / nf - s.released_d) * counts,
        max_site_err * counts,
        (s.incident - s.fused - s.retained - s.unretained) * counts,
    ];

    for v in scalars {
        if !v.is_finite() {
            return Err(STATUS_OUTPUT_DOMAIN);
        }
    }

    let mut pos = 0usize;
    out[pos..pos + SAMPLE_SCALARS].copy_from_slice(&scalars);
    pos += SAMPLE_SCALARS;

    out[pos..pos + m].copy_from_slice(&s.temperature[..m]);
    pos += m;

    out[pos..pos + n].copy_from_slice(&s.t[..n]);
    pos += n;

    out[pos..pos + n].copy_from_slice(&s.d[..n]);
    pos += n;

    out[pos..pos + n].copy_from_slice(&s.v[..n]);
    pos += n;

    for i in 0..n {
        let cell_n = rate * plan.as_ref().map_or(0.0, |p| p.reaction[i]);
        if !cell_n.is_finite() {
            return Err(STATUS_OUTPUT_DOMAIN);
        }
        out[pos + i] = cell_n;
    }
    pos += n;

    for i in 0..m {
        let cell_p = rate * plan.as_ref().map_or(0.0, |p| p.heat[i]) * KEV_J
            + if beam_on && cfg.has_radiation {
                cfg.radiation_cell_w[i]
            } else {
                0.0
            };
        if !cell_p.is_finite() {
            return Err(STATUS_OUTPUT_DOMAIN);
        }
        out[pos + i] = cell_p;
    }

    Ok(())
}

pub fn solve_coupled_target_slices(
    params: &[f64],
    weights_in: &[f64],
    radiation_in: &[f64],
    schedule: &[f64],
    summary: &mut [f64],
    history_out: &mut [f64],
) -> Result<(), i32> {
    if summary.len() != SUMMARY_LEN {
        return Err(STATUS_INVALID_INPUT);
    }
    let cfg = parse_config(params, weights_in, radiation_in)?;
    let n = cfg.n;
    let m = cfg.m;

    if schedule.len() < 3 || schedule.len() % 3 != 0 || !schedule.iter().all(|v| v.is_finite()) {
        return Err(STATUS_INVALID_INPUT);
    }
    let k_count = schedule.len() / 3;
    let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
    let expected_len = k_count.checked_mul(stride).ok_or(STATUS_INVALID_INPUT)?;
    if history_out.len() != expected_len {
        return Err(STATUS_INVALID_INPUT);
    }

    if schedule[0] != 0.0 {
        return Err(STATUS_INVALID_INPUT);
    }
    for k in 0..k_count {
        let t = schedule[3 * k];
        let s_on = schedule[3 * k + 1];
        let i_on = schedule[3 * k + 2];
        if (s_on != 0.0 && s_on != 1.0) || (i_on != 0.0 && i_on != 1.0) {
            return Err(STATUS_INVALID_INPUT);
        }
        if k > 0 && t <= schedule[3 * (k - 1)] {
            return Err(STATUS_INVALID_INPUT);
        }
    }

    let thermal = build_thermal(&cfg)?;

    let flux = cfg.beam_current_a / E_CHARGE / cfg.beam_area_m2;
    let dz = cfg.film_thickness_m / (n as f64);
    let total_s = cfg.exposure_s + cfg.cooldown_s;
    let f0 = cfg.target_column_m2 / cfg.material_column_m2;

    let mut state = State {
        t: [0.0; MAX_DEPTH_CELLS],
        d: [0.0; MAX_DEPTH_CELLS],
        v: [0.0; MAX_DEPTH_CELLS],
        temperature: [0.0; MAX_THERMAL_CELLS],
        t_roundoff: [0.0; MAX_DEPTH_CELLS],
        d_roundoff: [0.0; MAX_DEPTH_CELLS],
        v_roundoff: [0.0; MAX_DEPTH_CELLS],
        fused: 0.0,
        incident: 0.0,
        retained: 0.0,
        unretained: 0.0,
        released_t: 0.0,
        released_d: 0.0,
        added_t: 0.0,
        added_d: 0.0,
        beam_on_s: 0.0,
        incident_energy: 0.0,
        nuclear_energy: 0.0,
        deposited_energy: 0.0,
        transport_energy: 0.0,
        neutron_energy: 0.0,
        escaping_alpha_energy: 0.0,
        coolant_energy: 0.0,
    };
    for i in 0..n {
        state.t[i] = f0;
        state.d[i] = 1.0 - f0;
    }
    for i in 0..m {
        state.temperature[i] = cfg.initial_k;
    }

    let mut max_packing_roundoff = 0.0;
    let mut max_radiation_source_drift = 0.0;

    let initial_plan = depth_beam(&cfg, &thermal, &state, &mut max_packing_roundoff)?;
    let reference_probability =
        -(-cfg.material_column_m2 * dt_cross_section_m2(0.6 * cfg.beam_energy_kev)?).exp_m1();
    let fusion_scale = flux * cfg.exposure_s / cfg.material_column_m2
        * js_max(initial_plan.probability, reference_probability);
    let atom_scale = js_max(1.0, flux * cfg.exposure_s / cfg.material_column_m2);
    let energy_scale = js_max(
        1.0,
        flux * cfg.exposure_s * cfg.beam_energy_kev * KEV_J,
    );
    let counts = cfg.material_column_m2 * cfg.beam_area_m2;
    if ![flux, total_s, fusion_scale, atom_scale, energy_scale, counts]
        .iter()
        .all(|v| v.is_finite())
    {
        return Err(STATUS_FINITE_DOMAIN);
    }

    let mut accepted_steps: u64 = 0;
    let mut rejected_steps: u64 = 0;
    let mut max_error_ratio: f64 = 0.0;

    write_sample(
        &cfg,
        &thermal,
        f0,
        schedule[1] == 1.0,
        &state,
        &mut max_packing_roundoff,
        &mut history_out[0..stride],
    )?;

    let mut time = 0.0;
    let mut step = if cfg.max_step_s < total_s {
        cfg.max_step_s
    } else {
        total_s
    };

    for k in 1..k_count {
        let target = schedule[3 * k];
        let sample_on = schedule[3 * k + 1] == 1.0;
        let on = schedule[3 * k + 2] == 1.0;

        while time < target {
            if accepted_steps + rejected_steps >= cfg.max_adaptive_attempts {
                return Err(STATUS_ATTEMPT_BUDGET);
            }
            let remaining = target - time;
            let dt = if step < remaining { step } else { remaining };
            if time + dt == time {
                return Err(STATUS_TIMESTEP_UNDERFLOW);
            }
            let state_plan = if on {
                Some(depth_beam(
                    &cfg,
                    &thermal,
                    &state,
                    &mut max_packing_roundoff,
                )?)
            } else {
                None
            };
            let coarse = advance_state(
                &cfg,
                &thermal,
                flux,
                dz,
                &initial_plan,
                &state,
                dt,
                on,
                state_plan.as_ref(),
                &mut max_packing_roundoff,
                &mut max_radiation_source_drift,
            )?;
            let half = advance_state(
                &cfg,
                &thermal,
                flux,
                dz,
                &initial_plan,
                &state,
                dt / 2.0,
                on,
                state_plan.as_ref(),
                &mut max_packing_roundoff,
                &mut max_radiation_source_drift,
            )?;
            let fine = match &half {
                Some(h) => advance_state(
                    &cfg,
                    &thermal,
                    flux,
                    dz,
                    &initial_plan,
                    h,
                    dt / 2.0,
                    on,
                    None,
                    &mut max_packing_roundoff,
                    &mut max_radiation_source_drift,
                )?,
                None => None,
            };

            let estimate = match (&coarse, &fine) {
                (Some(c_st), Some(f_st)) => {
                    state_error(&cfg, c_st, f_st, fusion_scale, atom_scale, energy_scale)
                }
                _ => f64::INFINITY,
            };

            if let Some(f_st) = fine
                && estimate <= 1.0
            {
                state = f_st;
                time = if dt == remaining { target } else { time + dt };
                accepted_steps += 1;
                max_error_ratio = js_max(max_error_ratio, estimate);
                let factor = if estimate == 0.0 {
                    2.0
                } else {
                    let s_fac = 0.9 / estimate.sqrt();
                    if s_fac < 2.0 { s_fac } else { 2.0 }
                };
                let next_step = dt * factor;
                step = if cfg.max_step_s < next_step {
                    cfg.max_step_s
                } else {
                    next_step
                };
            } else {
                rejected_steps += 1;
                let factor = if estimate.is_finite() {
                    let s_fac = 0.9 / estimate.sqrt();
                    if s_fac > 0.1 { s_fac } else { 0.1 }
                } else {
                    0.2
                };
                step = dt * factor;
            }
        }

        let offset = k * stride;
        write_sample(
            &cfg,
            &thermal,
            f0,
            sample_on,
            &state,
            &mut max_packing_roundoff,
            &mut history_out[offset..offset + stride],
        )?;
    }

    summary[0] = accepted_steps as f64;
    summary[1] = rejected_steps as f64;
    summary[2] = max_error_ratio;
    summary[3] = max_packing_roundoff;
    summary[4] = max_radiation_source_drift;
    Ok(())
}

#[unsafe(no_mangle)]
pub extern "C" fn coupled_target_alloc(len: usize) -> *mut f64 {
    Box::into_raw(vec![0.0_f64; len].into_boxed_slice()) as *mut f64
}

/// # Safety
/// Supply the original pointer and length returned by `coupled_target_alloc`. Free once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn coupled_target_free(pointer: *mut f64, len: usize) {
    if !pointer.is_null() {
        unsafe {
            drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(
                pointer, len,
            )));
        }
    }
}

/// # Safety
/// Supply valid, aligned, non-overlapping `f64` buffers matching the declared lengths.
/// Returns `0` on success or a positive status code (`1..=10`) on validation/domain error.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn coupled_target_solve(
    params: *const f64,
    params_len: usize,
    weights: *const f64,
    weights_len: usize,
    radiation_cell_w: *const f64,
    radiation_len: usize,
    schedule: *const f64,
    schedule_len: usize,
    summary: *mut f64,
    summary_len: usize,
    history_out: *mut f64,
    history_out_len: usize,
) -> i32 {
    if params.is_null()
        || weights.is_null()
        || radiation_cell_w.is_null()
        || schedule.is_null()
        || summary.is_null()
        || history_out.is_null()
        || [
            params_len,
            weights_len,
            radiation_len,
            schedule_len,
            summary_len,
            history_out_len,
        ]
        .iter()
        .any(|len| *len > isize::MAX as usize / 8)
    {
        return STATUS_INVALID_INPUT;
    }

    let (p, w, r, sched, sum, hist) = unsafe {
        (
            std::slice::from_raw_parts(params, params_len),
            std::slice::from_raw_parts(weights, weights_len),
            std::slice::from_raw_parts(radiation_cell_w, radiation_len),
            std::slice::from_raw_parts(schedule, schedule_len),
            std::slice::from_raw_parts_mut(summary, summary_len),
            std::slice::from_raw_parts_mut(history_out, history_out_len),
        )
    };

    match solve_coupled_target_slices(p, w, r, sched, sum, hist) {
        Ok(()) => STATUS_OK,
        Err(code) => code,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn default_params() -> [f64; PARAMS_LEN] {
        [
            8.0,      // [0] depth_cells
            4.0,      // [1] backing_cells
            100.0,    // [2] beam_energy_kev
            0.01,     // [3] beam_current_a
            0.01,     // [4] beam_area_m2
            1e21,     // [5] material_column_m2
            1e21,     // [6] target_column_m2
            10.0,     // [7] exposure_s
            1.0,      // [8] alpha_deposited_fraction
            1e-6,     // [9] film_thickness_m
            5.0,      // [10] film_conductivity_wmk
            2e6,      // [11] film_heat_capacity_jm3k
            0.001,    // [12] backing_thickness_m
            100.0,    // [13] backing_conductivity_wmk
            3e6,      // [14] backing_heat_capacity_jm3k
            0.0,      // [15] contact_resistance_m2k_per_w
            5000.0,   // [16] back_heat_transfer_wm2k
            293.15,   // [17] coolant_k
            293.15,   // [18] initial_k
            0.0,      // [19] replacement_probability
            0.0,      // [20] diffusivity_m2s
            0.0,      // [21] diffusion_activation_ev
            0.0,      // [22] release_attempt_rate_s
            0.0,      // [23] release_activation_ev
            0.0,      // [24] surface_release_velocity_ms
            0.0,      // [25] surface_release_activation_ev
            0.0,      // [26] back_permeation_velocity_ms
            0.0,      // [27] back_permeation_activation_ev
            0.0,      // [28] renewal_rate_s
            1.0,      // [29] renewal_tritium_fraction
            1.0,      // [30] pulse_period_s
            1.0,      // [31] pulse_duty
            5.0,      // [32] cooldown_s
            1e-4,     // [33] relative_tolerance
            1e-8,     // [34] absolute_tolerance
            0.2,      // [35] max_step_s
            50_000.0, // [36] max_adaptive_attempts
            0.0,      // [37] has_radiation
            0.0,      // [38] radiation_total_w
        ]
    }

    fn build_uniform_schedule(
        exposure_s: f64,
        cooldown_s: f64,
        samples: usize,
        beam_current_a: f64,
        pulse_period_s: f64,
        pulse_duty: f64,
    ) -> Vec<f64> {
        let total_s = exposure_s + cooldown_s;
        let mut times = vec![0.0, exposure_s, total_s];
        for i in 0..=samples {
            times.push(total_s * (i as f64) / (samples as f64));
        }
        let mut switches: Vec<(f64, bool)> = Vec::new();
        if pulse_duty > 0.0 {
            let mut k = 0usize;
            while (k as f64) * pulse_period_s < exposure_s {
                let start = (k as f64) * pulse_period_s;
                let end = exposure_s.min(start + pulse_duty * pulse_period_s);
                times.push(start);
                times.push(end);
                switches.push((start, true));
                switches.push((end, false));
                k += 1;
            }
        }
        switches.push((exposure_s, false));
        times.sort_by(|a, b| a.total_cmp(b));
        times.dedup();

        let is_on = |t: f64| -> bool {
            if !(beam_current_a > 0.0 && t < exposure_s && pulse_duty > 0.0) {
                return false;
            }
            if let Some((_, on)) = switches.iter().rev().find(|(ts, _)| *ts == t) {
                return *on;
            }
            (t % pulse_period_s) < pulse_duty * pulse_period_s
        };

        let mut sched = Vec::with_capacity(times.len() * 3);
        for (idx, &t) in times.iter().enumerate() {
            let s_on = if is_on(t) { 1.0 } else { 0.0 };
            let i_on = if idx > 0 && is_on((times[idx - 1] + t) / 2.0) {
                1.0
            } else {
                0.0
            };
            sched.push(t);
            sched.push(s_on);
            sched.push(i_on);
        }
        sched
    }

    #[test]
    fn nuclear_table_binary_search_matches_linear_scan() {
        for i in 0..NUCLEAR_TABLE.len() {
            let x = NUCLEAR_TABLE[i].0;
            let probes = if i + 1 < NUCLEAR_TABLE.len() {
                vec![x, 0.5 * (x + NUCLEAR_TABLE[i + 1].0)]
            } else {
                vec![x]
            };
            for reduced in probes {
                let linear = {
                    let mut val = NUCLEAR_TABLE[0].1;
                    if reduced < NUCLEAR_TABLE[0].0 {
                        for j in (0..NUCLEAR_TABLE.len() - 1).rev() {
                            let (hx, hy) = NUCLEAR_TABLE[j];
                            let (lx, ly) = NUCLEAR_TABLE[j + 1];
                            if reduced <= hx {
                                val = (hy - ly) * (reduced - lx) / (hx - lx) + ly;
                                break;
                            }
                        }
                    }
                    val
                };
                let binary = if reduced < NUCLEAR_TABLE[0].0 {
                    let mut lo = 0usize;
                    let mut hi = NUCLEAR_TABLE.len() - 2;
                    while lo < hi {
                        let mid = lo + (hi - lo).div_ceil(2);
                        if reduced <= NUCLEAR_TABLE[mid].0 {
                            lo = mid;
                        } else {
                            hi = mid - 1;
                        }
                    }
                    let (hx, hy) = NUCLEAR_TABLE[lo];
                    let (lx, ly) = NUCLEAR_TABLE[lo + 1];
                    (hy - ly) * (reduced - lx) / (hx - lx) + ly
                } else {
                    NUCLEAR_TABLE[0].1
                };
                assert_eq!(linear.to_bits(), binary.to_bits());
            }
        }
    }

    #[test]
    fn zero_beam_zero_diffusion_preserves_state() {
        let mut params = default_params();
        params[0] = 4.0;
        params[1] = 4.0;
        params[3] = 0.0; // beam_current_a = 0
        params[5] = 1e22;
        params[6] = 3e21; // f0 = 0.3
        params[7] = 1.0;
        params[32] = 0.0; // cooldown = 0
        let n = 4usize;
        let m = 8usize;
        let weights = vec![1.0; n];
        let rad = vec![0.0; m];
        let sched = build_uniform_schedule(1.0, 0.0, 10, 0.0, 1.0, 1.0);
        let k_count = sched.len() / 3;
        let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
        let mut summary = [0.0; SUMMARY_LEN];
        let mut hist = vec![0.0; k_count * stride];

        solve_coupled_target_slices(&params, &weights, &rad, &sched, &mut summary, &mut hist)
            .unwrap();

        for k in 0..k_count {
            let s = &hist[k * stride..(k + 1) * stride];
            assert_eq!(s[4], 0.0); // cumulativeNeutrons
            assert_eq!(s[5], 0.0); // beamOnS
            assert_eq!(s[6], 0.0); // incidentD
            for i in 0..m {
                assert_eq!(s[SAMPLE_SCALARS + i], 293.15);
            }
            for i in 0..n {
                assert_eq!(s[SAMPLE_SCALARS + m + i], 0.3);
                assert_eq!(s[SAMPLE_SCALARS + m + n + i], 0.7);
                assert_eq!(s[SAMPLE_SCALARS + m + 2 * n + i], 0.0);
            }
        }
    }

    #[test]
    fn steady_state_analytic_heat_conduction() {
        // Long exposure with constant heat flux Q / area -> steady-state temperature profile:
        // At back face (depth L_film + L_back): T_back_face = T_coolant + q / h
        // Across backing (thickness L_b, k_b): delta_T_backing = q * L_b / k_b (for interface flux)
        // With fuel-free thin film (target_column = 0, very small material_column = 1e16 so almost
        // all beam energy lands at the film/backing interface) and long exposure = 200 s:
        let mut params = default_params();
        params[0] = 4.0;
        params[1] = 8.0;
        params[3] = 0.01; // 10 mA * 100 keV = 1000 W -> q = 1000 / 0.01 = 1e5 W/m^2
        params[4] = 0.01;
        params[5] = 1e16; // negligible film stopping
        params[6] = 0.0; // no fusion
        params[7] = 100.0; // exposure = 100 s (tau_thermal ~ 0.6 s -> >> 100 time constants)
        params[15] = 1e-5; // contact resistance R_c
        params[16] = 5000.0; // h = 5000 W/m^2/K
        params[32] = 0.0; // no cooldown
        params[35] = 1.0;

        let n = 4usize;
        let nb = 8usize;
        let m = n + nb;
        let weights = vec![1.0; n];
        let rad = vec![0.0; m];
        let sched = build_uniform_schedule(100.0, 0.0, 20, 0.01, 1.0, 1.0);
        let k_count = sched.len() / 3;
        let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
        let mut summary = [0.0; SUMMARY_LEN];
        let mut hist = vec![0.0; k_count * stride];

        solve_coupled_target_slices(&params, &weights, &rad, &sched, &mut summary, &mut hist)
            .unwrap();

        let last = &hist[(k_count - 1) * stride..k_count * stride];
        let q = 1000.0 / 0.01; // 1e5 W/m^2
        // Expected steady-state temperature at the backing side of the interface:
        // T_coolant + q * (1/h + L_b / k_b) = 293.15 + 1e5 * (2e-4 + 1e-5) = 314.15 K
        // First backing cell center is at depth_b = 0.5 * L_b / nb^2, so remaining backing thickness is L_b - depth_b.
        let t_film_surface = last[SAMPLE_SCALARS];
        let expected_interface = 293.15 + q * (1.0 / 5000.0 + 0.001 / 100.0);
        assert!(
            (t_film_surface - expected_interface).abs() < 1e-2,
            "surface T={t_film_surface} expected~{expected_interface}"
        );
        // Energy conservation residuals:
        let beam_residual = last[22];
        let thermal_residual = last[23];
        let incident_j = last[13];
        assert!(beam_residual.abs() < 1e-9 * incident_j);
        assert!(thermal_residual.abs() < 1e-9 * incident_j);
    }

    #[test]
    fn energy_and_atom_conservation_with_diffusion_and_release() {
        let mut params = default_params();
        params[0] = 4.0;
        params[1] = 4.0;
        params[3] = 0.1;
        params[4] = 0.001;
        params[5] = 1e22;
        params[6] = 6e21;
        params[7] = 1.0;
        params[19] = 0.6; // replacementProbability
        params[20] = 1e-13; // diffusivityM2S
        params[22] = 0.02; // releaseAttemptRateS
        params[28] = 0.01; // renewalRateS
        params[32] = 0.0;
        params[35] = 0.1;

        let n = 4usize;
        let m = 8usize;
        let weights = vec![1.0; n];
        let rad = vec![0.0; m];
        let sched = build_uniform_schedule(1.0, 0.0, 10, 0.1, 1.0, 1.0);
        let k_count = sched.len() / 3;
        let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
        let mut summary = [0.0; SUMMARY_LEN];
        let mut hist = vec![0.0; k_count * stride];

        solve_coupled_target_slices(&params, &weights, &rad, &sched, &mut summary, &mut hist)
            .unwrap();

        assert!(summary[2] <= 1.0);
        assert!(summary[3] <= 64.0 * f64::EPSILON * (n as f64));
        let last = &hist[(k_count - 1) * stride..k_count * stride];
        let incident_j = last[13];
        let nuclear_j = last[14];
        let deposited_j = last[15];
        let beam_res = last[22];
        let thermal_res = last[23];
        let t_res = last[24];
        let d_res = last[25];
        let site_res = last[26];
        let proj_res = last[27];
        assert!(beam_res.abs() < 1e-9 * (incident_j + nuclear_j));
        assert!(thermal_res.abs() < 1e-9 * deposited_j);
        let scale = last[6].max(1e19);
        assert!(t_res.abs() < 1e-9 * scale);
        assert!(d_res.abs() < 1e-9 * scale);
        assert!(site_res.abs() < 1e-9 * scale);
        assert!(proj_res.abs() < 1e-9 * scale);
    }

    #[test]
    fn radiation_deposition_adds_exact_transport_energy() {
        let mut params = default_params();
        params[0] = 4.0;
        params[1] = 8.0;
        params[37] = 1.0; // has_radiation
        let n = 4usize;
        let m = 12usize;
        let weights = vec![1.0; n];
        let mut rad = vec![0.0; m];
        for (i, slot) in rad.iter_mut().enumerate() {
            *slot = if i < n { 2.5e-9 } else { 2.0e-5 };
        }
        let total_w: f64 = rad.iter().sum();
        params[38] = total_w;

        let sched = build_uniform_schedule(10.0, 5.0, 10, 0.01, 1.0, 1.0);
        let k_count = sched.len() / 3;
        let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
        let mut summary = [0.0; SUMMARY_LEN];
        let mut hist = vec![0.0; k_count * stride];

        solve_coupled_target_slices(&params, &weights, &rad, &sched, &mut summary, &mut hist)
            .unwrap();

        assert!(summary[4] < 1e-6); // maxRadiationSourceDrift
        let last = &hist[(k_count - 1) * stride..k_count * stride];
        let transport_j = last[17];
        assert!((transport_j - 10.0 * total_w).abs() < 1e-12);
        let deposited_j = last[15];
        let primary_j = last[16];
        assert!((deposited_j - (primary_j + transport_j)).abs() < 1e-11);
        assert!(last[23].abs() < 1e-9 * deposited_j);
    }

    #[test]
    fn c_abi_roundtrip_and_invalid_inputs() {
        let params = default_params();
        let n = 8usize;
        let m = 12usize;
        let weights = vec![1.0; n];
        let rad = vec![0.0; m];
        let sched = build_uniform_schedule(1.0, 0.0, 10, 0.01, 1.0, 1.0);
        let k_count = sched.len() / 3;
        let stride = SAMPLE_SCALARS + 2 * m + 4 * n;
        let mut summary = [0.0; SUMMARY_LEN];
        let mut hist = vec![0.0; k_count * stride];

        let mut p = params;
        p[7] = 1.0;
        p[32] = 0.0;

        let code = unsafe {
            coupled_target_solve(
                p.as_ptr(),
                p.len(),
                weights.as_ptr(),
                weights.len(),
                rad.as_ptr(),
                rad.len(),
                sched.as_ptr(),
                sched.len(),
                summary.as_mut_ptr(),
                summary.len(),
                hist.as_mut_ptr(),
                hist.len(),
            )
        };
        assert_eq!(code, STATUS_OK);
        assert!(summary[0] >= 1.0);

        let err_code = unsafe {
            coupled_target_solve(
                std::ptr::null(),
                0,
                weights.as_ptr(),
                weights.len(),
                rad.as_ptr(),
                rad.len(),
                sched.as_ptr(),
                sched.len(),
                summary.as_mut_ptr(),
                summary.len(),
                hist.as_mut_ptr(),
                hist.len(),
            )
        };
        assert_eq!(err_code, STATUS_INVALID_INPUT);
    }
}
