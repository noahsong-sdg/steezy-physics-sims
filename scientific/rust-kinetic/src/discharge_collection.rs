//! Instantaneous geometric batch collection after a closed H/D discharge.
//!
//! Piecewise-constant cell densities are integrated over exact cylindrical
//! overlap volumes, excluding the electrode. Collection has no flow dynamics.
use crate::{
    discharge::Grid,
    discharge_state::{Cell, MASSES},
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Inventory {
    /// H and D nuclei; ionization does not change these species identities.
    pub neutral: [f64; 2],
    pub ion: [f64; 2],
}
impl Inventory {
    pub fn nuclei(self) -> [f64; 2] {
        std::array::from_fn(|s| self.neutral[s] + self.ion[s])
    }
    pub fn mass_kg(self) -> f64 {
        self.nuclei().iter().zip(MASSES).map(|(n, m)| n * m).sum()
    }
    pub fn h_atom_fraction(self) -> Option<f64> {
        let n = self.nuclei();
        ratio(n[0], n.iter().sum())
    }
}
fn ratio(a: f64, b: f64) -> Option<f64> {
    if b > 0. { Some(a / b) } else { None }
}

#[derive(Clone, Copy, Debug)]
pub enum AuxiliaryEnergy {
    /// Energy supplied over exactly the stated discharge interval. This is a
    /// scenario input, not an inferred magnet/pump/facility measurement.
    DeclaredJ(f64),
    /// An unresolved nonnegative supply; report electrical-only energy, not a total.
    Unbounded,
}
#[derive(Clone, Copy, Debug)]
pub struct EnergyWindow {
    pub start_s: f64,
    pub end_s: f64,
    pub source_electrical_j: f64,
    pub auxiliary: AuxiliaryEnergy,
}
#[derive(Clone, Debug)]
pub struct Batch {
    pub product: Inventory,
    pub tails: Inventory,
    pub final_inventory: Inventory,
    pub initial_inventory: Inventory,
    pub product_volume_m3: f64,
    pub tails_volume_m3: f64,
    /// Product H / initial H. Not stationary feed recovery.
    pub h_recovery: Option<f64>,
    /// Product nuclei / initial nuclei. Not an open-process yield.
    pub batch_yield: f64,
    /// Separate evolution error from the exact product/tails partition.
    pub isotope_inventory_change: [f64; 2],
    pub partition_relative_error: [f64; 2],
    pub product_mass_kg: f64,
    pub h_product_mass_kg: f64,
    pub average_batch_mass_kg_s: f64,
    pub source_energy_per_h_kg: Option<f64>,
    pub declared_energy_per_h_kg: Option<f64>,
}
fn inventory(grid: &Grid, cells: &[Cell], cut: f64) -> Result<(Inventory, f64), String> {
    if cells.len() != grid.centers.len() {
        return Err("collection grid/state length mismatch".into());
    }
    let mut out = Inventory {
        neutral: [0.; 2],
        ion: [0.; 2],
    };
    let mut volume = 0.;
    for (i, c) in cells.iter().enumerate() {
        c.validate()?;
        let r = grid.centers[i][0];
        let lo = (r - grid.dr / 2.).max(0.);
        let hi = (r + grid.dr / 2.).min(cut);
        let v = if hi > lo {
            std::f64::consts::PI * (hi * hi - lo * lo) * grid.dz
        } else {
            0.
        };
        volume += v;
        let ions = c.ion_densities();
        for s in 0..2 {
            out.neutral[s] += v * c.neutrals[s].number_density_m3;
            out.ion[s] += v * ions[s];
        }
    }
    if out
        .neutral
        .iter()
        .chain(out.ion.iter())
        .any(|x| !x.is_finite())
        || !volume.is_finite()
    {
        return Err("nonfinite integrated collection inventory".into());
    }
    Ok((out, volume))
}
/// Collect r < core_radius_m into product and its complement into tails.
/// Both neutral and singly charged ions follow this declared ideal partition.
/// No electrode capture, valve delay, recombination heat or extraction work is solved.
pub fn collect(
    grid: &Grid,
    initial: &[Cell],
    final_cells: &[Cell],
    core_radius_m: f64,
    energy: EnergyWindow,
) -> Result<Batch, String> {
    if !core_radius_m.is_finite() || core_radius_m <= 0. || core_radius_m >= grid.geometry.radius {
        return Err("core radius must be strictly inside vessel".into());
    }
    if !energy.start_s.is_finite()
        || !energy.end_s.is_finite()
        || energy.start_s < 0.
        || energy.end_s <= energy.start_s
        || !energy.source_electrical_j.is_finite()
        || energy.source_electrical_j < 0.
    {
        return Err("invalid common collection energy window".into());
    }
    let declared = match energy.auxiliary {
        AuxiliaryEnergy::DeclaredJ(j) if j.is_finite() && j >= 0. => {
            Some(j + energy.source_electrical_j)
        }
        AuxiliaryEnergy::DeclaredJ(_) => return Err("invalid declared auxiliary energy".into()),
        AuxiliaryEnergy::Unbounded => None,
    };
    if declared.is_some_and(|x| !x.is_finite()) {
        return Err("nonfinite supplied energy".into());
    }
    let (initial_inventory, _) = inventory(grid, initial, grid.geometry.radius)?;
    let (final_inventory, total_volume) = inventory(grid, final_cells, grid.geometry.radius)?;
    let (product, product_volume_m3) = inventory(grid, final_cells, core_radius_m)?;
    let tails = Inventory {
        neutral: std::array::from_fn(|s| final_inventory.neutral[s] - product.neutral[s]),
        ion: std::array::from_fn(|s| final_inventory.ion[s] - product.ion[s]),
    };
    let start = initial_inventory.nuclei();
    let end = final_inventory.nuclei();
    let p = product.nuclei();
    let t = tails.nuclei();
    let h_product_mass_kg = p[0] * MASSES[0];
    let product_mass_kg = product.mass_kg();
    Ok(Batch {
        product,
        tails,
        final_inventory,
        initial_inventory,
        product_volume_m3,
        tails_volume_m3: total_volume - product_volume_m3,
        h_recovery: ratio(p[0], start[0]),
        batch_yield: p.iter().sum::<f64>() / start.iter().sum::<f64>(),
        isotope_inventory_change: std::array::from_fn(|s| end[s] - start[s]),
        partition_relative_error: std::array::from_fn(|s| (p[s] + t[s] - end[s]) / end[s]),
        product_mass_kg,
        h_product_mass_kg,
        average_batch_mass_kg_s: product_mass_kg / (energy.end_s - energy.start_s),
        source_energy_per_h_kg: ratio(energy.source_electrical_j, h_product_mass_kg),
        declared_energy_per_h_kg: declared.and_then(|j| ratio(j, h_product_mass_kg)),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::discharge::Geometry;
    fn grid() -> Grid {
        Grid::new(
            Geometry {
                radius: 1.,
                length: 2.,
                cathode_radius: 0.25,
                cathode_length: 0.5,
            },
            4,
            4,
        )
        .unwrap()
    }
    fn window(auxiliary: AuxiliaryEnergy) -> EnergyWindow {
        EnergyWindow {
            start_s: 0.,
            end_s: 2.,
            source_electrical_j: 4.,
            auxiliary,
        }
    }
    fn near(a: f64, b: f64) {
        assert!(
            (a - b).abs() < 1e-12 * a.abs().max(b.abs()).max(1e-200),
            "{a} != {b}"
        );
    }
    #[test]
    fn uniform_composition_exact_partial_cell_and_electrode_volume() {
        let g = grid();
        let cells = vec![Cell::published_cold(); g.centers.len()];
        let cut = 0.4;
        let b = collect(
            &g,
            &cells,
            &cells,
            cut,
            window(AuxiliaryEnergy::DeclaredJ(2.)),
        )
        .unwrap();
        let volume = std::f64::consts::PI * (cut * cut * 2. - 0.25f64.powi(2) * 0.5);
        let total = std::f64::consts::PI * (2. - 0.25f64.powi(2) * 0.5);
        near(b.product_volume_m3, volume);
        near(b.tails_volume_m3, total - volume);
        near(b.product.h_atom_fraction().unwrap(), 0.5);
        near(b.h_recovery.unwrap(), volume / total);
        near(b.batch_yield, volume / total);
        near(
            b.product.mass_kg() + b.tails.mass_kg(),
            b.final_inventory.mass_kg(),
        );
        near(
            b.declared_energy_per_h_kg.unwrap(),
            6. / b.h_product_mass_kg,
        );
        assert_eq!(b.isotope_inventory_change, [0.; 2]);
        for x in b.partition_relative_error {
            assert!(x.abs() < 1e-15);
        }
    }
    #[test]
    fn cuts_inside_and_across_cathode_radius_exclude_solid_exactly() {
        let g = grid();
        let c = vec![Cell::published_cold(); g.centers.len()];
        for cut in [0.2_f64, 0.249, 0.251, 0.499, 0.501] {
            let b = collect(&g, &c, &c, cut, window(AuxiliaryEnergy::Unbounded)).unwrap();
            let expected = std::f64::consts::PI * (2. * cut.powi(2) - 0.5 * cut.min(0.25).powi(2));
            near(b.product_volume_m3, expected);
            near(b.product.h_atom_fraction().unwrap(), 0.5);
        }
    }
    #[test]
    fn isotope_and_ion_account_not_total_particle_only() {
        let g = grid();
        let initial = vec![Cell::published_cold(); g.centers.len()];
        let mut end = initial.clone();
        for c in &mut end {
            c.ion_h_fraction = 0.2;
            c.neutrals[0].number_density_m3 *= 0.9;
            c.neutrals[1].number_density_m3 *= 1.1;
        }
        let b = collect(&g, &initial, &end, 0.4, window(AuxiliaryEnergy::Unbounded)).unwrap();
        assert!(b.isotope_inventory_change[0] < 0. && b.isotope_inventory_change[1] > 0.);
        assert!(b.declared_energy_per_h_kg.is_none());
        near(b.product.ion[0] / b.product.ion.iter().sum::<f64>(), 0.2);
        near(b.average_batch_mass_kg_s, b.product_mass_kg / 2.);
    }
    #[test]
    fn larger_cut_increases_recovery_and_uniform_purity_is_unchanged() {
        let g = grid();
        let c = vec![Cell::published_cold(); g.centers.len()];
        let a = collect(&g, &c, &c, 0.2, window(AuxiliaryEnergy::Unbounded)).unwrap();
        let b = collect(&g, &c, &c, 0.8, window(AuxiliaryEnergy::Unbounded)).unwrap();
        assert!(b.h_recovery > a.h_recovery);
        near(
            a.product.h_atom_fraction().unwrap(),
            b.product.h_atom_fraction().unwrap(),
        );
    }
    #[test]
    fn enriched_core_cut_trades_purity_for_recovery() {
        let g = grid();
        let mut c = vec![Cell::published_cold(); g.centers.len()];
        for (i, state) in c.iter_mut().enumerate() {
            let h = if g.centers[i][0] < 0.5 { 0.8 } else { 0.2 };
            let n = state.neutral_density();
            state.neutrals[0].number_density_m3 = n * h;
            state.neutrals[1].number_density_m3 = n * (1. - h);
            state.ion_h_fraction = h;
        }
        let a = collect(&g, &c, &c, 0.4, window(AuxiliaryEnergy::Unbounded)).unwrap();
        let b = collect(&g, &c, &c, 0.8, window(AuxiliaryEnergy::Unbounded)).unwrap();
        assert!(a.product.h_atom_fraction() > b.product.h_atom_fraction());
        assert!(a.h_recovery < b.h_recovery);
        near(a.product.h_atom_fraction().unwrap(), 0.8);
    }
    #[test]
    fn rejects_invalid_geometry_state_and_energy() {
        let g = grid();
        let c = vec![Cell::published_cold(); g.centers.len()];
        let w = window(AuxiliaryEnergy::Unbounded);
        for r in [0., 1., f64::NAN] {
            assert!(collect(&g, &c, &c, r, w).is_err());
        }
        assert!(collect(&g, &c[..1], &c, 0.4, w).is_err());
        assert!(collect(&g, &c, &c, 0.4, window(AuxiliaryEnergy::DeclaredJ(-1.))).is_err());
        assert!(collect(&g, &c, &c, 0.4, EnergyWindow { end_s: 0., ..w }).is_err());
    }
}
