//! Small-strain J2 material response and Q4 element assembly in SI units.
mod thermal;
const INPUT: usize = 163;
const OUTPUT: usize = 94;
const SOURCES: &str = concat!(
    include_str!("lib.rs"),
    include_str!("thermal.rs"),
    include_str!("../Cargo.toml"),
    include_str!("../rust-toolchain.toml")
);

#[derive(Clone, Copy)]
struct Material {
    e: f64,
    nu: f64,
    alpha: f64,
    hardening: f64,
}
struct Response {
    stress: [f64; 4],
    plastic: f64,
    tangent: [[f64; 4]; 4],
    dissipation: f64,
    stored: f64,
}

fn yield_at(table: &[f64], temperature: f64) -> Result<f64, ()> {
    if table.len() < 4 || table.len() % 2 != 0 || !temperature.is_finite() {
        return Err(());
    }
    for (i, pair) in table.chunks_exact(2).enumerate() {
        if !pair[0].is_finite()
            || !pair[1].is_finite()
            || pair[0] <= 0.
            || pair[1] <= 0.
            || (i > 0 && pair[0] <= table[2 * i - 2])
        {
            return Err(());
        }
    }
    if temperature < table[0] || temperature > table[table.len() - 2] {
        return Err(());
    }
    for i in (2..table.len()).step_by(2) {
        if temperature <= table[i] {
            return Ok(table[i - 1]
                + (table[i + 1] - table[i - 1]) * (temperature - table[i - 2])
                    / (table[i] - table[i - 2]));
        }
    }
    Err(())
}

fn update(
    m: Material,
    old: [f64; 4],
    plastic: f64,
    increment: [f64; 4],
    dt: f64,
    strength: f64,
) -> Result<Response, ()> {
    if ![m.e, m.nu, m.alpha, m.hardening, plastic, dt, strength]
        .iter()
        .all(|v| v.is_finite())
        || m.e <= 0.
        || m.nu <= -1.
        || m.nu >= 0.5
        || m.alpha < 0.
        || m.hardening < 0.
        || plastic < 0.
        || strength <= 0.
        || !old.iter().chain(increment.iter()).all(|v| v.is_finite())
    {
        return Err(());
    }
    let mu = m.e / (2. * (1. + m.nu));
    let lam = m.e * m.nu / ((1. + m.nu) * (1. - 2. * m.nu));
    let mut tensor = [[0.; 4]; 4];
    for (i, row) in tensor.iter_mut().enumerate().take(3) {
        for (j, v) in row.iter_mut().enumerate().take(3) {
            *v = lam + if i == j { 2. * mu } else { 0. };
        }
    }
    tensor[3][3] = mu;
    let elastic: [f64; 4] =
        std::array::from_fn(|i| increment[i] - if i < 3 { m.alpha * dt } else { 0. });
    let trial: [f64; 4] =
        std::array::from_fn(|i| old[i] + (0..4).map(|j| tensor[i][j] * elastic[j]).sum::<f64>());
    let pressure = (trial[0] + trial[1] + trial[2]) / 3.;
    let deviator: [f64; 4] = std::array::from_fn(|i| trial[i] - if i < 3 { pressure } else { 0. });
    let equivalent = (1.5
        * (deviator[..3].iter().map(|v| v * v).sum::<f64>() + 2. * deviator[3] * deviator[3]))
        .sqrt();
    let multiplier =
        (equivalent - strength - m.hardening * plastic).max(0.) / (3. * mu + m.hardening);
    let mut stress = trial;
    let mut tangent = tensor;
    if multiplier > 0. {
        let beta = 1. - 3. * mu * multiplier / equivalent;
        let bulk = m.e / (3. * (1. - 2. * m.nu));
        let normal: [f64; 4] = std::array::from_fn(|i| 1.5 * deviator[i] / equivalent);
        for i in 0..4 {
            stress[i] = if i < 3 { pressure } else { 0. } + beta * deviator[i];
            for j in 0..4 {
                let unit = if i < 3 && j < 3 { 1. } else { 0. };
                let projector = if i == j {
                    if i == 3 { 0.5 } else { 1. }
                } else {
                    0.
                } - unit / 3.;
                tangent[i][j] = bulk * unit + 2. * mu * beta * projector
                    - 4. * mu
                        * mu
                        * (1. / (3. * mu + m.hardening) - multiplier / equivalent)
                        * normal[i]
                        * normal[j];
            }
        }
    }
    let next = plastic + multiplier;
    let result = Response {
        stress,
        plastic: next,
        tangent,
        dissipation: strength * multiplier,
        stored: 0.5 * m.hardening * (next * next - plastic * plastic),
    };
    if !result
        .stress
        .iter()
        .chain(result.tangent.iter().flatten())
        .chain([result.plastic, result.dissipation, result.stored].iter())
        .all(|v| v.is_finite())
    {
        return Err(());
    }
    Ok(result)
}

fn assemble(
    input: &[f64],
    output: &mut [f64],
    count: usize,
    n0: usize,
    n1: usize,
) -> Result<(), ()> {
    let header = 8usize
        .checked_add(n0.checked_add(n1).ok_or(())?.checked_mul(2).ok_or(())?)
        .ok_or(())?;
    if count == 0
        || n0 < 2
        || n1 < 2
        || input.len()
            != header
                .checked_add(count.checked_mul(INPUT).ok_or(())?)
                .ok_or(())?
        || output.len() != count.checked_mul(OUTPUT).ok_or(())?
        || !input.iter().all(|v| v.is_finite())
    {
        return Err(());
    }
    let materials: [Material; 2] = std::array::from_fn(|i| Material {
        e: input[4 * i],
        nu: input[4 * i + 1],
        alpha: input[4 * i + 2],
        hardening: input[4 * i + 3],
    });
    let tables = [&input[8..8 + 2 * n0], &input[8 + 2 * n0..header]];
    for e in 0..count {
        let x = &input[header + e * INPUT..header + (e + 1) * INPUT];
        let mut local = [0.; OUTPUT];
        let out = &mut local;
        if x[0] != 0. && x[0] != 1. {
            return Err(());
        }
        let material = x[0] as usize;
        let strength = yield_at(tables[material], x[1])?;
        for g in 0..4 {
            let b = &x[31 + 32 * g..31 + 32 * (g + 1)];
            let weight = x[159 + g];
            if weight <= 0. {
                return Err(());
            }
            let increment = std::array::from_fn(|i| (0..8).map(|j| b[8 * i + j] * x[3 + j]).sum());
            let result = update(
                materials[material],
                std::array::from_fn(|i| x[11 + 4 * g + i]),
                x[27 + g],
                increment,
                x[2],
                strength,
            )?;
            let mut db = [[0.; 8]; 4];
            for i in 0..4 {
                for j in 0..8 {
                    db[i][j] = (0..4).map(|k| result.tangent[i][k] * b[8 * k + j]).sum();
                }
            }
            for i in 0..8 {
                out[64 + i] +=
                    weight * (0..4).map(|k| b[8 * k + i] * result.stress[k]).sum::<f64>();
                for j in 0..8 {
                    out[8 * i + j] += weight * (0..4).map(|k| b[8 * k + i] * db[k][j]).sum::<f64>();
                }
            }
            out[72 + 4 * g..76 + 4 * g].copy_from_slice(&result.stress);
            out[88 + g] = result.plastic;
            out[92] += weight * result.dissipation;
            out[93] += weight * result.stored;
        }
        if !out.iter().all(|v| v.is_finite()) {
            return Err(());
        }
        for (offset, width) in [(0, 64), (64, 8), (72, 16), (88, 4), (92, 2)] {
            output[offset * count + width * e..offset * count + width * (e + 1)]
                .copy_from_slice(&out[offset..offset + width]);
        }
    }
    Ok(())
}

#[unsafe(no_mangle)]
pub extern "C" fn mass_kernel_sources_len() -> usize {
    SOURCES.len()
}
#[unsafe(no_mangle)]
pub extern "C" fn mass_kernel_sources_data() -> *const u8 {
    SOURCES.as_ptr()
}

/// Assemble one batch. Return zero on success; do not accept partial output on error.
///
/// # Safety
/// The caller supplies aligned, valid buffers of the declared lengths.
/// Input and output buffers must not overlap or change during this call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_assemble(
    input: *const f64,
    input_len: usize,
    output: *mut f64,
    output_len: usize,
    count: usize,
    n0: usize,
    n1: usize,
) -> i32 {
    if input.is_null()
        || output.is_null()
        || input_len > isize::MAX as usize / 8
        || output_len > isize::MAX as usize / 8
    {
        return 1;
    }
    // The caller owns both buffers and guarantees the documented memory boundary.
    let (source, destination) = unsafe {
        (
            std::slice::from_raw_parts(input, input_len),
            std::slice::from_raw_parts_mut(output, output_len),
        )
    };
    if assemble(source, destination, count, n0, n1).is_ok() {
        0
    } else {
        1
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn material() -> Material {
        Material {
            e: 200e9,
            nu: 0.3,
            alpha: 1e-5,
            hardening: 1e9,
        }
    }
    #[test]
    fn shear_return_and_tangent() {
        let m = material();
        let strain = [0.004, -0.001, 0.002, 0.005];
        let r = update(m, [0.; 4], 0., strain, 0., 175e6).unwrap();
        assert!(r.plastic > 0. && r.dissipation > 0.);
        for j in 0..4 {
            let mut a = strain;
            let mut b = strain;
            a[j] += 1e-7;
            b[j] -= 1e-7;
            let plus = update(m, [0.; 4], 0., a, 0., 175e6).unwrap();
            let minus = update(m, [0.; 4], 0., b, 0., 175e6).unwrap();
            for i in 0..4 {
                let numerical = (plus.stress[i] - minus.stress[i]) / 2e-7;
                assert!((numerical - r.tangent[i][j]).abs() < 10. + 1e-7 * r.tangent[i][j].abs());
            }
        }
    }
    #[test]
    fn free_expansion_and_hydrostatic_loading() {
        let r = update(
            material(),
            [0.; 4],
            0.,
            [0.001, 0.001, 0.001, 0.],
            100.,
            175e6,
        )
        .unwrap();
        assert!(r.stress.iter().all(|v| v.abs() < 1e-6));
        assert_eq!(r.plastic, 0.);
        assert_eq!(
            update(material(), [0.; 4], 0., [0.02, 0.02, 0.02, 0.], 0., 175e6)
                .unwrap()
                .plastic,
            0.
        );
    }
    #[test]
    fn data_boundaries() {
        assert!(yield_at(&[200., 2e8, 600., 1e8], 601.).is_err());
        assert!(yield_at(&[600., 2e8, 200., 1e8], 300.).is_err());
        assert!(update(material(), [0.; 4], -1., [0.; 4], 0., 1e8).is_err());
        assert!(assemble(&[], &mut [], 1, 2, 2).is_err());
    }
}
