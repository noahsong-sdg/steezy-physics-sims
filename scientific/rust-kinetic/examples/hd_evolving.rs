//! Evolving shared-source discharge runner. Retains only accepted states and ledgers.
#[path = "support/discharge_profile.rs"]
mod discharge_profile;
use plasma_kinetic::{
    discharge::{Geometry, Grid},
    discharge_electrons::ElasticTable,
    discharge_evolving::{self, Options, StepModel},
    discharge_lookup::Lookup,
    discharge_state::{Cell, EV_J, KB, MASSES},
    discharge_transient::{self, SharedReport},
};
use std::{error::Error, fs, io::Write, path::Path};

const SCHEMA: &str = "hd-evolving-isotope-angular-1";
const USAGE: &str = "usage: hd_evolving PRIVATE_MORGAN cold|CHECKPOINT NR NZ DURATION_S INITIAL_DT_S RTOL ABS_K ABS_V ABS_DENSITY PEAK_A|default NEW_OUTPUT_DIR";

fn step_model()->Result<StepModel,String> {
    match std::env::var("HD_STEP_MODEL").as_deref() {
        Ok("spatial")=>Ok(StepModel::Spatial),Ok("coupled")=>Ok(StepModel::Coupled),
        Ok("shared")|Err(std::env::VarError::NotPresent)=>Ok(StepModel::Shared),
        _=>Err("HD_STEP_MODEL must be shared, coupled or spatial".into()),
    }
}
fn check_wall_budget(elapsed:std::time::Duration,limit:f64)->Result<(),String> {
    if elapsed.as_secs_f64()>limit {Err("resource budget exceeded while evaluating discharge coefficients".into())} else {Ok(())}
}
fn model_name()->&'static str {match step_model().unwrap_or(StepModel::Shared) {
    StepModel::Shared=>"shared-source-evolving",StepModel::Coupled=>"coupled-endpoint-evolving",StepModel::Spatial=>"spatial-endpoint-evolving",
}}
fn status(dir: &Path, state: &str, accepted_time: f64, error: Option<&str>) -> std::io::Result<()> {
    let model=model_name();
    let profile_state = if state == "completed" {
        "completed"
    } else {
        "partial_accepted"
    };
    let detail = error.unwrap_or("").replace(['\n', '\r'], " ");
    fs::write(
        dir.join("status.tmp"),
        format!(
            "schema={SCHEMA}\nmodel={model}\nstate={state}\nprofile_state={profile_state}\naccepted_time_s={accepted_time:.17e}\nerror={detail}\n"
        ),
    )?;
    fs::rename(dir.join("status.tmp"), dir.join("status.txt"))
}

fn checkpoint(dir: &Path, grid: &Grid, cells: &[Cell], time: f64) -> Result<(), Box<dyn Error>> {
    let pending = dir.join("profile.tmp");
    discharge_profile::write_profile(&pending, grid, cells, time)?;
    fs::rename(pending, dir.join("profile.csv"))?;
    Ok(())
}

fn angular_inventory(grid:&Grid,cells:&[Cell])->f64 {
    cells.iter().enumerate().map(|(i,c)|grid.volume(i)*grid.centers[i][0]*(
        c.electron_density_m3*c.ion_mass()*c.ion_azimuthal_velocity_m_s
        +c.neutrals.iter().zip(MASSES).map(|(n,m)|n.number_density_m3*m*n.velocity_m_s[1]).sum::<f64>())).sum()
}
#[derive(Default)]
struct Ledger {
    steps: usize,
    boundary: f64,
    heat: [f64; 4],
    source_be: f64,
    radiation: f64,
    sheath: f64,
    wall: f64,
    recombination_thermal: f64,
    ion_viscosity_be: f64,
    max_cell_current: f64,
    max_junction_current: f64,
    max_current_relative: f64,
    max_error: f64,
    reaction_storage: f64,
    density_transport: f64,
    electron_local_loss: f64,
    plasma_ledger_residual: f64,
    thermal_force_work: f64,
    source_energy_residual: f64,
    applied_angular_impulse:f64,
    source_wall_angular:f64,
    population_wall_angular:f64,
    ion_viscosity_wall_angular:f64,
    total_wall_angular:f64,
}
impl Ledger {
    fn add(&mut self, reports: [&SharedReport; 2], error: f64, dt:f64) {
        self.steps += 1;
        self.max_error = self.max_error.max(error);
        for r in reports {
            self.applied_angular_impulse+=0.5*dt*r.source.torque_nm;
            self.source_wall_angular+=r.source.angular_wall_momentum_outflow_kg_m2_s;
            self.population_wall_angular+=r.population.wall_angular_momentum_out_kg_m2_s;
            self.ion_viscosity_wall_angular+=r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s;
            // Neutral diffusion reports the shared angular-wall term on the
            // new path and its separately applied wall term on the legacy path.
            self.total_wall_angular+=r.neutral_diffusion.wall_angular_momentum_kg_m2_s
                +r.population.wall_angular_momentum_out_kg_m2_s+r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s;
            self.boundary += r.source.boundary_energy_j;
            self.reaction_storage += r.plasma.reaction_storage_energy_change_j;
            self.density_transport += r.plasma.density_transport_energy_change_j;
            self.electron_local_loss += r.plasma.electron_local_loss_j;
            self.plasma_ledger_residual += r.plasma.energy_ledger_residual_j;
            self.thermal_force_work += r.neutral.thermal_force_work_j+r.source.neutral_thermal_force_work_j;
            self.source_energy_residual += r.source.energy_residual_j;
            for (sum, q) in self.heat.iter_mut().zip(r.source.heat_j) {
                *sum += q;
            }
            self.source_be += r.source.numerical_damping_j;
            self.radiation += r.plasma.radiation_source_j;
            self.sheath += r.plasma.sheath_heat_j;
            self.wall +=
                r.neutral_diffusion.wall_conductive_heat_j + r.neutral_diffusion.wall_slip_energy_j + r.population_wall_energy_j;
            self.recombination_thermal += r.plasma.recombination_electron_thermal_removal_j;
            self.ion_viscosity_be += r.ion_viscosity.numerical_damping_j;
            self.max_cell_current = self
                .max_cell_current
                .max(r.source.max_cell_current_residual_a);
            self.max_junction_current = self
                .max_junction_current
                .max(r.source.max_junction_current_residual_a);
            self.max_current_relative = self.max_current_relative.max(r.source.relative_residual);
        }
    }
    fn row(
        &self,
        time: f64,
        dt: f64,
        error: f64,
        current: f64,
        initial: (f64, f64),
        inventory: (f64, f64),
        angular: (f64,f64),
    ) -> String {
        // Raw inventory defect deliberately does not compensate BE damping or
        // recombination removal: those are separate measured ledger columns.
        let stored = inventory.1 - initial.1;
        let defect = stored - self.boundary + self.radiation + self.sheath + self.wall;
        let values = [
            time,
            dt,
            error,
            self.max_error,
            current,
            self.boundary,
            self.heat[0],
            self.heat[1],
            self.heat[2],
            self.heat[3],
            self.source_be,
            self.radiation,
            self.sheath,
            self.wall,
            self.recombination_thermal,
            self.ion_viscosity_be,
            stored,
            defect,
            inventory.0,
            (inventory.0 - initial.0) / initial.0,
            self.max_cell_current,
            self.max_junction_current,
            self.max_current_relative,
            self.reaction_storage,
            self.density_transport,
            self.electron_local_loss,
            self.plasma_ledger_residual,
            self.thermal_force_work,
            self.source_energy_residual,
            self.applied_angular_impulse,self.source_wall_angular,self.population_wall_angular,
            self.ion_viscosity_wall_angular,self.total_wall_angular,angular.0,angular.1,
            angular.1-angular.0,angular.1-angular.0+self.total_wall_angular-self.applied_angular_impulse,
        ];
        format!(
            "{},{}\n",
            self.steps,
            values
                .iter()
                .map(|v| format!("{v:.17e}"))
                .collect::<Vec<_>>()
                .join(",")
        )
    }
}
const HEADER: &str = "accepted_steps,time_s,dt_s,scaled_error,max_scaled_error,current_A,boundary_J,physical_heat_e_J,physical_heat_i_J,physical_heat_H_J,physical_heat_D_J,source_BE_J,radiation_J,sheath_J,wall_J,recombination_thermal_removal_J,ion_viscosity_BE_J,stored_energy_change_J,raw_inventory_defect_J,heavy_count,heavy_count_relative_defect,max_cell_current_residual_A,max_junction_current_residual_A,max_source_relative_residual,reaction_storage_energy_change_J,density_transport_energy_change_J,electron_local_loss_J,plasma_energy_ledger_residual_J,neutral_thermal_force_work_J,source_energy_residual_J,applied_angular_impulse_kg_m2_s,source_wall_angular_outflow_kg_m2_s,population_wall_angular_outflow_kg_m2_s,ion_viscosity_wall_angular_outflow_kg_m2_s,total_wall_angular_outflow_kg_m2_s,initial_total_angular_momentum_kg_m2_s,total_angular_momentum_kg_m2_s,angular_momentum_change_kg_m2_s,whole_window_angular_residual_kg_m2_s\n";

const OBSERVATIONS_HEADER: &str = "time_s,alpha_midplane,rotation_midplane_peak_m_s,ne_mean_m3,gas_Tmax_K,TH_volume_mean_K,TD_volume_mean_K,Te_volume_mean_eV,neutral_H_count,neutral_D_count\n";

fn observations(grid: &Grid, cells: &[Cell], time: f64) -> Result<[f64; 10], String> {
    let alpha = discharge_transient::separation(grid, cells)?;
    let mut volume = 0.;
    let mut ne = 0.;
    let mut temperatures = [0.; 3];
    let mut counts = [0.; 2];
    let mut gas_max: f64 = 0.;
    for (i, cell) in cells.iter().enumerate() {
        let v = grid.volume(i);
        volume += v;
        ne += v * cell.electron_density_m3;
        temperatures[2] += v * cell.electron_temperature_ev;
        for species in 0..2 {
            let gas = cell.neutrals[species];
            let temperature = gas.temperature_ev * EV_J / KB;
            temperatures[species] += v * temperature;
            counts[species] += v * gas.number_density_m3;
            gas_max = gas_max.max(temperature);
        }
    }
    let rotation = (0..grid.nr)
        .filter_map(|r| grid.index(r, grid.nz - 1))
        .map(|i| cells[i].gas_velocity()[1].abs())
        .fold(0., f64::max);
    let values = [
        time,
        alpha,
        rotation,
        ne / volume,
        gas_max,
        temperatures[0] / volume,
        temperatures[1] / volume,
        temperatures[2] / volume,
        counts[0],
        counts[1],
    ];
    if values.iter().any(|x| !x.is_finite()) {
        return Err("nonfinite discharge observation".into());
    }
    Ok(values)
}

fn record_observations(
    writer: &mut impl Write,
    grid: &Grid,
    cells: &[Cell],
    time: f64,
) -> Result<(), String> {
    let values = observations(grid, cells, time)?;
    writeln!(
        writer,
        "{}",
        values
            .iter()
            .map(|v| format!("{v:.17e}"))
            .collect::<Vec<_>>()
            .join(",")
    )
    .map_err(|e| e.to_string())?;
    writer.flush().map_err(|e| e.to_string())
}

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<_> = std::env::args().collect();
    if args.len() != 13 {
        return Err(USAGE.into());
    }
    let dir = Path::new(&args[12]);
    // Refuse to overwrite an earlier run, including failed runs.
    fs::create_dir(dir)?;
    let mut accepted_time = 0.;
    status(dir, "running", accepted_time, None)?;
    let began = std::time::Instant::now();
    let result = study(&args, dir, &mut accepted_time);
    let message = result.as_ref().err().map(ToString::to_string);
    status(
        dir,
        if result.is_ok() {
            "completed"
        } else {
            "failed"
        },
        accepted_time,
        message.as_deref(),
    )?;
    if let Some(error) = message {
        fs::write(
            dir.join("failure.txt"),
            format!(
                "schema={SCHEMA}\naccepted_time_s={accepted_time:.17e}\nwall_seconds={:.6}\nerror={}\n",
                began.elapsed().as_secs_f64(),
                error.replace(['\n', '\r'], " ")
            ),
        )?;
    }
    result
}

fn study(a: &[String], dir: &Path, accepted_time: &mut f64) -> Result<(), Box<dyn Error>> {
    let selected_model=step_model()?;
    let coupled=!matches!(selected_model,StepModel::Shared);
    let model=model_name();
    let nr = a[3].parse()?;
    let nz = a[4].parse()?;
    let grid = Grid::new(Geometry::PUBLISHED, nr, nz)?;
    let (start, mut cells) = if a[2] == "cold" {
        (0., vec![Cell::published_cold(); grid.centers.len()])
    } else {
        match std::env::var("HD_LEGACY_ION_COMPOSITION") {
            Err(std::env::VarError::NotPresent)=>discharge_profile::read_profile(Path::new(&a[2]), &grid)?,
            Ok(value)=> {
                let composition=if value=="local-neutral" {discharge_profile::LegacyIonComposition::LocalNeutralFraction}
                    else {discharge_profile::LegacyIonComposition::Uniform(value.parse()?)};
                let converted=discharge_profile::read_legacy_profile(Path::new(&a[2]),&grid,composition)?;
                fs::write(dir.join("checkpoint-conversion.txt"),format!("legacy17column source={}\nion_H_fraction initialization={value}\nCharged composition was absent; this explicit initialization is not measured or conserved historical ion data.\n",a[2]))?;
                converted
            },
            Err(error)=>return Err(error.into()),
        }
    };
    *accepted_time = start;
    checkpoint(dir, &grid, &cells, start)?;
    status(dir, "running", start, None)?;
    let max_trials = std::env::var("HD_MAX_TRIALS")
        .unwrap_or_else(|_| "20000".into())
        .parse()?;
    let max_wall_seconds: f64 = std::env::var("HD_MAX_WALL_SECONDS")
        .unwrap_or_else(|_| "900".into())
        .parse()?;
    if !max_wall_seconds.is_finite() || max_wall_seconds <= 0. {
        return Err("HD_MAX_WALL_SECONDS must be finite and positive".into());
    }
    let options = Options {
        start_time_s: start,
        duration_s: a[5].parse()?,
        initial_dt_s: a[6].parse()?,
        relative_tolerance: a[7].parse()?,
        temperature_absolute_k: a[8].parse()?,
        velocity_absolute_m_s: a[9].parse()?,
        density_absolute_m3: a[10].parse()?,
        peak_current_a: if a[11] == "default" {
            960.
        } else {
            a[11].parse()?
        },
        magnetic_field_t: 0.5,
        mixture_slip_walls: false,
        max_trials,
    };
    fs::write(
        dir.join("config.txt"),
        format!(
            "schema={SCHEMA}\nmodel={model}\ninitial_state={}\nelastic_table={}\nnr={nr}\nnz={nz}\nstart_time_s={start:.17e}\nduration_s={:.17e}\ninitial_dt_s={:.17e}\nrelative_tolerance={:.17e}\ntemperature_absolute_k={:.17e}\nvelocity_absolute_m_s={:.17e}\ndensity_absolute_m3={:.17e}\npeak_current_a={:.17e}\nmagnetic_field_t=0.5\nmixture_slip_walls=false\nmax_trials={max_trials}\nmax_wall_seconds={max_wall_seconds}\nprofile_cadence=100 accepted steps or 5 percent duration\nledger=accepted steps only; cumulative energies; raw inventory defect excludes damping compensation\nobservations=initial and every accepted state; volume means over active cells\nalpha_midplane=(nD/nH at r=0.17m)/(nD/nH at r=0.08m); species densities linearly interpolated radially on last axial cell row\nrotation_midplane_peak_m_s=max absolute gas-mixture azimuthal velocity on last axial cell row\nneutral_temperatures=volume means and maximum in K; electron volume mean in eV\n",
            a[2],
            a[1],
            options.duration_s,
            options.initial_dt_s,
            options.relative_tolerance,
            options.temperature_absolute_k,
            options.velocity_absolute_m_s,
            options.density_absolute_m3,
            options.peak_current_a
        ),
    )?;
    let table = ElasticTable::read(Path::new(&a[1]))?;
    let lookup = Lookup::with_temperature_sum_bounds_ev([100. * KB / EV_J, 1000.])?;
    let initial = discharge_transient::inventory(&grid, &cells);
    let mut trace = std::io::BufWriter::new(
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(dir.join("ledger.csv"))?,
    );
    trace.write_all(HEADER.as_bytes())?;
    trace.flush()?;
    let mut sampled = std::io::BufWriter::new(
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(dir.join("observations.csv"))?,
    );
    sampled.write_all(OBSERVATIONS_HEADER.as_bytes())?;
    record_observations(&mut sampled, &grid, &cells, start)?;
    let mut ledger = Ledger::default();
    let mut saved_time = start;
    let duration = options.duration_s;
    let began = std::time::Instant::now();
    let mut last_accepted = cells.clone();
    let initial_angular=angular_inventory(&grid,&cells);
    let mut previous_angular=initial_angular;
    fs::write(dir.join("step-model.txt"),if matches!(selected_model,StepModel::Spatial) {
        "spatial: conservative spatial/common-source endpoint; isotope-explicit reaction and population transport; ion viscosity remains staged; thermal-force work external with Dufour closure omitted; local300K isotope-resolved wall recycling; projected reaction impulse reported\n"
    } else if coupled {
        "coupled: common fixed-population momentum/thermal endpoint; conservative chemistry and population energy; split ion viscosity and source-free pressure/advection; thermal-force work is an explicit external channel with Dufour closure omitted; local300K wall recycling; explicit charged isotope fraction transported and reacted independently of neutrals; reaction meridional momentum projection is recorded explicitly\n"
    } else {"shared: historical legacy split model; isotope reaction/transport accounting is not supported or admitted for collection qualification\n"})?;
    if coupled {
        let sources=dir.join("executed-source");fs::create_dir(&sources)?;
        fs::write(sources.join("hd_evolving.rs"),include_str!("hd_evolving.rs"))?;
        for (name,source) in [
            ("discharge_coupled.rs",include_str!("../src/discharge_coupled.rs")),
            ("discharge_spatial.rs",include_str!("../src/discharge_spatial.rs")),
            ("discharge_state.rs",include_str!("../src/discharge_state.rs")),
            ("discharge_coefficients.rs",include_str!("../src/discharge_coefficients.rs")),
            ("discharge_profile.rs",include_str!("support/discharge_profile.rs")),
            ("discharge_coupled_thermal.rs",include_str!("../src/discharge_coupled_thermal.rs")),
            ("discharge_coupled_momentum.rs",include_str!("../src/discharge_coupled_momentum.rs")),
            ("discharge_dynamic_grid.rs",include_str!("../src/discharge_dynamic_grid.rs")),
            ("discharge_plasma.rs",include_str!("../src/discharge_plasma.rs")),
            ("discharge_population_transport.rs",include_str!("../src/discharge_population_transport.rs")),
            ("discharge_evolving.rs",include_str!("../src/discharge_evolving.rs")),
            ("discharge_transient.rs",include_str!("../src/discharge_transient.rs")),
            ("discharge_transport.rs",include_str!("../src/discharge_transport.rs")),
            ("discharge_neutral.rs",include_str!("../src/discharge_neutral.rs")),
            ("Cargo.lock",include_str!("../Cargo.lock")),
        ] {fs::write(sources.join(name),source)?;}
    }
    let mut coupled_trace=if coupled {
        let mut file=fs::File::create(dir.join("coupled-ledger.csv"))?;
        writeln!(file,"time_s,dt_s,nonlinear_iterations,thermal_residual_J,chemistry_source_residual_J,population_wall_J,population_ledger_residual_J,population_mixing_heat_J,reaction_constraint_radial_kg_m_s,reaction_constraint_axial_kg_m_s,population_H_inventory_change,population_D_inventory_change,population_mass_change_kg,angular_wall_energy_J,angular_wall_momentum_kg_m2_s,thermal_force_work_J,declared_model_energy_residual_J,whole_stage_H_inventory_change,whole_stage_D_inventory_change,whole_stage_mass_change_kg,spatial_continuity_residual,spatial_momentum_residual,spatial_energy_residual,source_base_BE_J,actual_BE_J,spatial_momentum_work_J,spatial_angular_impulse_kg_m2_s,spatial_energy_J,spatial_H_number_change,spatial_D_number_change,applied_angular_impulse_kg_m2_s,source_wall_angular_outflow_kg_m2_s,population_wall_angular_outflow_kg_m2_s,ion_viscosity_wall_angular_outflow_kg_m2_s,total_wall_angular_outflow_kg_m2_s,initial_step_angular_momentum_kg_m2_s,final_step_angular_momentum_kg_m2_s,whole_step_angular_residual_kg_m2_s")?;
        Some(file)
    } else {None};
    let result = discharge_evolving::run_with_step_model(
        &grid,
        &mut cells,
        options,
        selected_model,
        |cell| {
            check_wall_budget(began.elapsed(),max_wall_seconds)?;
            lookup.evaluate(cell.coefficients_state(0.5), &table)
        },
        |time, dt, state, reports, error| {
            *accepted_time = time;
            last_accepted.copy_from_slice(state);
            let current = reports[1].current_a;
            let angular=angular_inventory(&grid,state);
            if let Some(file)=&mut coupled_trace {
                let sum=|f:fn(&SharedReport)->f64|reports.iter().map(|r|f(r)).sum::<f64>();
                let max=|f:fn(&SharedReport)->f64|reports.iter().map(|r|f(r)).fold(0.0_f64,f64::max);
                writeln!(file,"{time:.17e},{dt:.17e},{},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}",
                    reports.iter().map(|r|r.nonlinear_iterations).sum::<usize>(),
                    sum(|r|r.coupled_thermal_residual_j),sum(|r|r.chemistry_source_residual_j),
                    sum(|r|r.population_wall_energy_j),sum(|r|r.population.energy_ledger_residual_j),
                    sum(|r|r.population.induced_mixing_heat_j),sum(|r|r.plasma.reaction_constraint_impulse_kg_m_s[0]),
                    sum(|r|r.plasma.reaction_constraint_impulse_kg_m_s[1]),
                    sum(|r|r.population.isotope_inventory_change_particles[0]),sum(|r|r.population.isotope_inventory_change_particles[1]),
                    sum(|r|r.population.mass_change_kg),sum(|r|r.source.angular_wall_loss_j),
                    sum(|r|r.source.angular_wall_momentum_outflow_kg_m2_s),
                    sum(|r|r.source.neutral_thermal_force_work_j+r.neutral.thermal_force_work_j),
                    sum(|r|r.modeled_energy_residual_j),sum(|r|r.isotope_inventory_change_particles[0]),
                    sum(|r|r.isotope_inventory_change_particles[1]),sum(|r|r.mass_change_kg),
                    max(|r|r.spatial.continuity_residual),max(|r|r.spatial.momentum_residual),max(|r|r.spatial.energy_residual),
                    sum(|r|r.spatial.source_base_numerical_damping_j),sum(|r|r.spatial.actual_numerical_damping_j),
                    sum(|r|r.spatial.spatial_momentum_work_j),sum(|r|r.spatial.spatial_angular_impulse_kg_m2_s),
                    sum(|r|r.spatial.spatial_energy_j),sum(|r|r.spatial.species_number_change[0]),sum(|r|r.spatial.species_number_change[1]),
                    0.5*dt*sum(|r|r.source.torque_nm),sum(|r|r.source.angular_wall_momentum_outflow_kg_m2_s),
                    sum(|r|r.population.wall_angular_momentum_out_kg_m2_s),sum(|r|r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s),
                    sum(|r|r.neutral_diffusion.wall_angular_momentum_kg_m2_s+r.population.wall_angular_momentum_out_kg_m2_s+r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s),
                    previous_angular,angular,angular-previous_angular
                        +sum(|r|r.neutral_diffusion.wall_angular_momentum_kg_m2_s+r.population.wall_angular_momentum_out_kg_m2_s+r.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s)
                        -0.5*dt*sum(|r|r.source.torque_nm)).map_err(|e|e.to_string())?;
                file.flush().map_err(|e|e.to_string())?;
            }
            ledger.add(reports, error, dt);
            previous_angular=angular;
            trace
                .write_all(
                    ledger
                        .row(
                            time,
                            dt,
                            error,
                            current,
                            initial,
                            discharge_transient::inventory(&grid, state),
                            (initial_angular,angular),
                        )
                        .as_bytes(),
                )
                .map_err(|e| e.to_string())?;
            trace.flush().map_err(|e| e.to_string())?;
            record_observations(&mut sampled, &grid, state, time)?;
            if ledger.steps % 100 == 0 || time - saved_time >= duration / 20. {
                checkpoint(dir, &grid, state, time).map_err(|e| e.to_string())?;
                status(dir, "running", time, None).map_err(|e| e.to_string())?;
                saved_time = time;
            }
            if began.elapsed().as_secs_f64() >= max_wall_seconds {
                return Err(format!(
                    "HD_MAX_WALL_SECONDS={max_wall_seconds} reached at accepted observer boundary"
                ));
            }
            Ok(())
        },
    );
    // The controller commits caller state only when the full window succeeds.
    // The observer-owned copy retains the last accepted state on any failure.
    checkpoint(dir, &grid, &last_accepted, *accepted_time)?;
    trace.flush()?;
    let report = result?;
    fs::write(
        dir.join("summary.txt"),
        format!(
            "schema={SCHEMA}\naccepted_steps={}\nrejected_steps={}\naccepted_time_s={:.17e}\nmax_accepted_error={:.17e}\nwall_seconds={:.6}\n",
            report.accepted_steps,
            report.rejected_steps,
            *accepted_time,
            report.max_accepted_error,
            began.elapsed().as_secs_f64()
        ),
    )?;
    println!(
        "completed accepted_steps={} rejected_steps={} accepted_time_s={:.9e}",
        report.accepted_steps, report.rejected_steps, *accepted_time
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    fn resource_budget_is_checked_even_without_an_accepted_step() {
        assert!(super::check_wall_budget(std::time::Duration::from_secs(2),1.0).is_err());
        assert!(super::check_wall_budget(std::time::Duration::from_millis(500),1.0).is_ok());
    }

    use super::*;
    #[test]
    fn cold_observations_preserve_equal_composition_and_volume_means() {
        let grid = Grid::new(Geometry::PUBLISHED, 72, 17).unwrap();
        let cold = Cell::published_cold();
        let mut cells = vec![cold; grid.centers.len()];
        let initial = observations(&grid, &cells, 0.).unwrap();
        assert!((initial[1] - 1.).abs() < 1e-14);
        assert_eq!(initial[2], 0.);
        assert!((initial[3] / cold.electron_density_m3 - 1.).abs() < 1e-13);
        assert!((initial[5] / (cold.neutrals[0].temperature_ev * EV_J / KB) - 1.).abs() < 1e-13);
        assert!((initial[8] / initial[9] - 1.).abs() < 1e-13);
        let volume: f64 = (0..cells.len()).map(|i| grid.volume(i)).sum();
        assert!((initial[8] / (volume * cold.neutrals[0].number_density_m3) - 1.).abs() < 1e-13);
        let probe = grid.index(grid.nr - 1, grid.nz - 1).unwrap();
        for gas in &mut cells[probe].neutrals {
            gas.velocity_m_s[1] = -123.;
        }
        cells[probe].electron_density_m3 *= 2.;
        let sampled = observations(&grid, &cells, 0.001).unwrap();
        assert!((sampled[2] - 123.).abs() < 1e-12);
        let expected = cold.electron_density_m3 * (1. + grid.volume(probe) / volume);
        assert!((sampled[3] / expected - 1.).abs() < 1e-13);
        assert_eq!(sampled.len(), OBSERVATIONS_HEADER.trim().split(',').count());
    }
    #[test]
    fn ledger_is_cumulative_and_keeps_damping_separate() {
        let mut r = SharedReport::default();
        r.source.boundary_energy_j = 10.;
        r.source.heat_j = [1., 2., 3., 4.];
        r.source.numerical_damping_j = 0.5;
        r.plasma.radiation_source_j = 1.;
        r.plasma.sheath_heat_j = 2.;
        r.plasma.recombination_electron_thermal_removal_j = 0.3;
        r.ion_viscosity.numerical_damping_j = 0.2;
        let mut ledger = Ledger::default();
        ledger.add([&r, &r], 0.4, 0.1);
        let row = ledger.row(1., 0.1, 0.4, 960., (100., 20.), (100., 33.), (0.,0.));
        let numbers: Vec<f64> = row.trim().split(',').map(|v| v.parse().unwrap()).collect();
        assert_eq!(numbers.len(), HEADER.trim().split(',').count());
        assert_eq!(numbers[6], 20.);
        assert_eq!(numbers[11], 1.);
        assert_eq!(numbers[17], 13.);
        assert_eq!(numbers[18], -1.);
        assert_eq!(numbers[20], 0.);
        ledger.add([&r, &r], 0.2, 0.2);
        assert_eq!(ledger.boundary, 40.);
        assert_eq!(ledger.max_error, 0.4);
    }
    #[test]
    fn angular_ledger_integrates_each_half_duration_and_all_wall_channels_once() {
        let mut a=SharedReport::default();let mut b=SharedReport::default();
        a.source.torque_nm=2.0;b.source.torque_nm=6.0;
        a.source.angular_wall_momentum_outflow_kg_m2_s=0.1;b.source.angular_wall_momentum_outflow_kg_m2_s=-0.2;
        a.neutral_diffusion.wall_angular_momentum_kg_m2_s=0.1;b.neutral_diffusion.wall_angular_momentum_kg_m2_s=-0.2;
        a.population.wall_angular_momentum_out_kg_m2_s=0.2;b.population.wall_angular_momentum_out_kg_m2_s=0.3;
        a.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s=0.05;b.ion_viscosity.wall_angular_momentum_outflow_kg_m2_s=0.15;
        let mut ledger=Ledger::default();ledger.add([&a,&b],0.1,0.2);
        assert!((ledger.applied_angular_impulse-0.8).abs()<1e-15);
        assert!((ledger.total_wall_angular-0.6).abs()<1e-15);
        let read=|row:String,name:&str| {
            let index=HEADER.trim().split(',').position(|s|s==name).unwrap();
            row.trim().split(',').nth(index).unwrap().parse::<f64>().unwrap()
        };
        let row=ledger.row(0.2,0.2,0.1,0.0,(1.0,1.0),(1.0,1.0),(1.0,1.2));
        assert!(read(row,"whole_window_angular_residual_kg_m2_s").abs()<1e-15);
        ledger.add([&a,&b],0.1,0.4);
        let row=ledger.row(0.6,0.4,0.1,0.0,(1.0,1.0),(1.0,1.0),(1.0,2.2));
        assert!(read(row,"whole_window_angular_residual_kg_m2_s").abs()<1e-15);
        assert!((ledger.population_wall_angular-1.0).abs()<1e-15);
        assert!((ledger.ion_viscosity_wall_angular-0.4).abs()<1e-15);
        assert!((ledger.source_wall_angular+0.2).abs()<1e-15);
    }
    #[test]
    fn rolling_checkpoint_and_failed_status_retain_accepted_time() {
        let dir = std::env::temp_dir().join(format!("hd-evolving-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let grid = Grid::new(Geometry::PUBLISHED, 72, 17).unwrap();
        let cells = vec![Cell::published_cold(); grid.centers.len()];
        checkpoint(&dir, &grid, &cells, 0.).unwrap();
        checkpoint(&dir, &grid, &cells, 0.001).unwrap();
        let (time, restored) =
            discharge_profile::read_profile(&dir.join("profile.csv"), &grid).unwrap();
        assert_eq!(time, 0.001);
        assert_eq!(restored.len(), cells.len());
        status(
            &dir,
            "failed",
            time,
            Some("trial failed\nlast state preserved"),
        )
        .unwrap();
        let text = fs::read_to_string(dir.join("status.txt")).unwrap();
        assert!(text.contains("state=failed\n"));
        assert!(text.contains(&format!("accepted_time_s={time:.17e}\n")));
        assert!(!dir.join("profile.tmp").exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
