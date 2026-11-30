//! Conditional charge evolution with electron and heavy thermal reservoirs.
#[allow(dead_code)]
#[path = "lithium_closed.rs"]
mod chemistry;
#[allow(dead_code)]
#[path = "thermal_exchange.rs"]
mod thermal;

const GAS: f64 = 0.0430866663;

#[derive(Clone, Copy)]
struct State {
    fractions: [f64; 4],
    electron_energy: f64,
    heavy_energy: f64,
}

impl State {
    fn temperatures(self) -> Result<(f64, f64), String> {
        let electron = chemistry::temperature(self.fractions, self.electron_energy)?;
        let heavy = self.heavy_energy / 1.5;
        if !heavy.is_finite() || heavy <= 0.0 {
            return Err("Heavy thermal energy must remain positive.".into());
        }
        Ok((electron, heavy))
    }
}

fn advance(state: State, c: [[f64; 3]; 4], heat: f64, exchange: f64, dt: f64)
    -> Result<(State, f64), String>
{
    state.temperatures()?;
    if !heat.is_finite() || heat < 0.0 || !exchange.is_finite()
        || c.iter().flatten().any(|v| !v.is_finite() || *v < 0.0)
    {
        return Err("Use finite heating, exchange, and nonnegative coefficients.".into());
    }
    let fractions = chemistry::transient::step(state.fractions, c[1], c[0], dt)?;
    let radiation = dt * chemistry::radiation(fractions, c);
    let transfer = exchange * dt;
    let next = State {
        fractions,
        electron_energy: state.electron_energy + heat * dt - radiation - transfer,
        heavy_energy: state.heavy_energy + transfer,
    };
    next.temperatures()?;
    Ok((next, radiation))
}

fn run(tables: &[chemistry::balance::Table; 4], elastic: &thermal::cold::tensor::Table,
    initial: [f64; 4], initial_te: f64, heat: f64, duration: f64, steps: usize,
    enabled: bool) -> Result<(State, f64, f64, f64), String>
{
    if steps == 0 || !duration.is_finite() || duration <= 0.0 {
        return Err("Use a positive finite duration and step count.".into());
    }
    let mut state = State {
        fractions: initial,
        electron_energy: chemistry::potential(initial) + 1.5 * chemistry::mean_charge(initial) * initial_te,
        heavy_energy: 1.5 * GAS,
    };
    let initial_energy = state.electron_energy + state.heavy_energy;
    let dt = duration / steps as f64;
    let (mut emitted, mut inventory_residual, mut energy_residual) = (0.0_f64, 0.0_f64, 0.0_f64);
    for i in 0..steps {
        let (te, th) = state.temperatures()?;
        let c = chemistry::coefficients(tables, state.fractions, state.electron_energy)?;
        let exchange = if enabled {
            chemistry::NUCLEI_CM3 * 1e6 * chemistry::mean_charge(state.fractions)
                * state.fractions[0] * thermal::exchange(elastic, te, th, true, 128)?
        } else { 0.0 };
        let (next, radiation) = advance(state, c, heat, exchange, dt)?;
        state = next;
        emitted += radiation;
        chemistry::coefficients(tables, state.fractions, state.electron_energy)?;
        inventory_residual = inventory_residual.max((state.fractions.iter().sum::<f64>() - 1.0).abs());
        let supplied = heat * dt * (i + 1) as f64;
        energy_residual = energy_residual.max(
            (state.electron_energy + state.heavy_energy + emitted - initial_energy - supplied).abs()
                / (initial_energy + supplied + emitted));
    }
    Ok((state, emitted, inventory_residual, energy_residual))
}

fn main() -> Result<(), String> {
    let paths: Vec<_> = std::env::args().skip(1).collect();
    if paths.len() != 5 {
        return Err("Supply verified ACD, SCD, PLT, PRB, and momentum-transfer files.".into());
    }
    let text = paths.iter().map(std::fs::read_to_string)
        .collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?;
    let tables = [chemistry::balance::parse(&text[0])?, chemistry::balance::parse(&text[1])?,
        chemistry::balance::parse_line_power(&text[2])?, chemistry::balance::parse(&text[3])?];
    if tables.iter().any(|t| t.density_log_cm3 != tables[0].density_log_cm3
        || t.temperature_log_ev != tables[0].temperature_log_ev)
    {
        return Err("Atomic-data grids differ.".into());
    }
    let elastic = thermal::cold::tensor::Table::parse(&text[4])?;
    println!("initial_te,initial_fraction,heat_factor,scaled_duration,steps,elastic_enabled,duration_s,heat_ev_per_li_s,te,th,ne_m3,f0,f1,f2,f3,radiated_ev_per_li,max_inventory_residual,max_energy_residual,zero_exchange_control_error");
    for te in [1.0, 5.0, 20.0] {
        for fraction in [0.01, 0.1] {
            let initial = [1.0 - fraction, fraction, 0.0, 0.0];
            let c = chemistry::coefficients(&tables, initial, chemistry::potential(initial) + 1.5 * fraction * te)?;
            let loss = chemistry::radiation(initial, c);
            let flux: [f64; 3] = std::array::from_fn(|z| c[1][z] * initial[z] - c[0][z] * initial[z+1]);
            let potential_power: f64 = (0..3).map(|z| chemistry::ION[z] * flux[z]).sum();
            let scale = 1.5 * fraction * te
                / (loss + potential_power.abs() + 1.5 * te * flux.iter().sum::<f64>().abs());
            for factor in [0.0, 1.0] {
                for scaled in [0.1, 1.0] {
                    for steps in [512, 1024, 2048] {
                        for enabled in [true, false] {
                            if !enabled && steps != 2048 { continue; }
                            let heat = factor * loss;
                            let (state, emitted, inventory, energy) = run(&tables, &elastic, initial, te, heat, scaled * scale, steps, enabled)?;
                            let (te_final, th) = state.temperatures()?;
                            let mut control_error = 0.0_f64;
                            if !enabled {
                                let (f, t, rad, _, _) = chemistry::run(&tables, initial, te, heat, scaled * scale, steps)?;
                                control_error = (te_final / t - 1.0).abs().max((emitted / rad - 1.0).abs());
                                for z in 0..4 { control_error = control_error.max((f[z] - state.fractions[z]).abs()); }
                            }
                            let f = state.fractions;
                            println!("{te},{fraction},{factor},{scaled},{steps},{},{:.17e},{heat:.17e},{te_final:.17e},{th:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{emitted:.17e},{inventory:.17e},{energy:.17e},{control_error:.17e}",
                                usize::from(enabled), scaled * scale, chemistry::NUCLEI_CM3 * 1e6 * chemistry::mean_charge(f), f[0], f[1], f[2], f[3]);
                        }
                    }
                }
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn state() -> State {
        State { fractions: [0.9, 0.1, 0.0, 0.0],
            electron_energy: chemistry::potential([0.9, 0.1, 0.0, 0.0]) + 1.5,
            heavy_energy: 0.75 }
    }
    #[test]
    fn elastic_exchange_has_opposite_reservoir_signs() {
        let before = state();
        for exchange in [-0.2, 0.0, 0.2] {
            let (after, radiation) = advance(before, [[0.0; 3]; 4], 0.0, exchange, 1.0).unwrap();
            assert_eq!(radiation, 0.0);
            assert!((after.electron_energy - before.electron_energy + exchange).abs() < 1e-14);
            assert!((after.heavy_energy - before.heavy_energy - exchange).abs() < 1e-14);
        }
    }
    #[test]
    fn reactions_change_electron_heat_capacity_without_double_counting_potential() {
        let before = state();
        let mut c = [[0.0; 3]; 4];
        c[1][0] = 0.01;
        let (after, _) = advance(before, c, 0.0, 0.0, 1.0).unwrap();
        assert_eq!(after.electron_energy, before.electron_energy);
        assert_eq!(after.heavy_energy, before.heavy_energy);
        assert!(after.fractions[1] > before.fractions[1]);
        assert!(after.temperatures().unwrap().0 < before.temperatures().unwrap().0);
    }
    #[test]
    fn radiation_and_heating_close_the_combined_energy() {
        let before = state();
        let mut c = [[0.0; 3]; 4];
        c[2][0] = 0.2;
        let (after, radiation) = advance(before, c, 0.1, 0.05, 1.0).unwrap();
        assert!((after.electron_energy + after.heavy_energy + radiation
            - before.electron_energy - before.heavy_energy - 0.1).abs() < 1e-14);
    }
    #[test]
    fn invalid_reservoirs_fail_without_clamps() {
        for exchange in [-1.0, 2.0, f64::NAN] {
            assert!(advance(state(), [[0.0; 3]; 4], 0.0, exchange, 1.0).is_err());
        }
        assert!(advance(state(), [[0.0; 3]; 4], 0.0, 0.0, 0.0).is_err());
    }
}
