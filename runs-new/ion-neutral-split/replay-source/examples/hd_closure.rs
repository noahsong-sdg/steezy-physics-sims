//! Independent linear two-fluid Fourier closures; no kinetic-data fits.
//! Input b_s is the lab number-flux sine amplitude divided by species mean density.
//! Legacy isothermal modes omit temperature evolution. Extended energy/stress
//! modes evolve second moments with zero central third Gaussian closure.
use plasma_kinetic::hydrogen::Maxwell;
use std::{fs::OpenOptions, io::Write};
const KT: f64 = 1.602176634e-19;
const KB: f64 = 1.380649e-23;
const MH: f64 = 1.6735575e-27;
const MD: f64 = 3.3435838e-27;
const N: f64 = 1.414213562373095e21;
const K: f64 = 100.0;
fn end_time() -> f64 { 0.02 / (KT / MH).sqrt() }
type State = [f64; 4];
#[derive(Clone, Copy)]
struct Closure { k: f64, ch: f64, cd: f64, nh: f64, nd: f64, diffusion: f64 }
impl Closure {
    fn physical() -> Self {
        Self::from_density(N).unwrap()
    }
    fn from_density(n: f64) -> Result<Self, String> {
        if !n.is_finite() || n <= 0.0 { return Err("Density must be positive and finite".into()); }
        let maxwell = Maxwell::new(KT / KB, [MH, MD]).unwrap();
        let mu = MH * MD / (MH + MD);
        let drag = mu * n * maxwell.pair_kernel(0, 1) * 2.0 / (maxwell.alpha() + 1.0);
        Ok(Self { k: K, ch: KT / MH, cd: KT / MD,
            nh: drag / (2.0 * MH), nd: drag / (2.0 * MD), diffusion: KT / drag })
    }
    fn rhs(self, y: State) -> State {
        let slip = y[2] - y[3];
        [-self.k*y[2], -self.k*y[3],
            self.k*self.ch*y[0] - self.nh*slip,
            self.k*self.cd*y[1] + self.nd*slip]
    }
    fn advance(self, mut y: State, duration: f64, steps: usize) -> State {
        let dt = duration / steps as f64;
        let add = |y: State, v: State, scale: f64| std::array::from_fn(|i| y[i] + scale*v[i]);
        for _ in 0..steps {
            let a = self.rhs(y);
            let b = self.rhs(add(y, a, dt/2.0));
            let c = self.rhs(add(y, b, dt/2.0));
            let d = self.rhs(add(y, c, dt));
            y = std::array::from_fn(|i| y[i] + dt*(a[i]+2.0*b[i]+2.0*c[i]+d[i])/6.0);
        }
        y
    }
}
fn parse(csv: &str) -> Result<Vec<(f64, State)>, String> {
    let mut lines = csv.lines();
    if lines.next() != Some("time,a_h,a_d,b_h,b_d") { return Err("Expected time,a_h,a_d,b_h,b_d header".into()); }
    let mut rows = Vec::new();
    for line in lines {
        let values: Vec<f64> = line.split(',').map(|s| s.parse::<f64>()
            .map_err(|_| "Invalid CSV number".to_string())).collect::<Result<_,_>>()?;
        if values.len()!=5 || values.iter().any(|v| !v.is_finite()) { return Err("Expected five finite numbers".into()); }
        let t = values[0];
        if t<0.0 || rows.last().is_some_and(|(previous, _)| t<=*previous) { return Err("Times must be nonnegative and strictly increasing".into()); }
        rows.push((t, [values[1], values[2], values[3], values[4]]));
    }
    if rows.len()!=21 || rows.iter().enumerate().any(|(i,(t,_))|
        (t-end_time()*i as f64/20.0).abs()>end_time()*1e-10) {
        return Err("Expected all 21 observations from zero through 0.02/sqrt(kT/mH)".into());
    }
    if (rows[0].1[0]-rows[0].1[1]).abs()<1e-14 { return Err("Initial composition amplitude must be nonzero".into()); }
    Ok(rows)
}
fn output(rows: &[(f64, State)], model: Closure, steps: usize, matched: bool) -> Result<String,String> {
    output_initial(rows, model, steps, matched, [0.35, -0.35])
}
fn output_initial(rows: &[(f64, State)], model: Closure, steps: usize, matched: bool, initial: [f64; 2]) -> Result<String,String> {
    if steps==0 { return Err("Substeps must be positive".into()); }
    let amplitude = |y: State| (y[0]-y[1])/2.0;
    let density = |y: State| (y[0]+y[1])/2.0;
    let derivative = |y: State| -model.k*(y[2]-y[3])/2.0;
    let mut y = if matched { rows[0].1 } else { [initial[0], initial[1], 0.0, 0.0] };
    let a0 = amplitude(y);
    let mut result = String::from("time,kinetic_a,kinetic_density,kinetic_derivative,fluid_a,fluid_density,fluid_derivative,fick_a,fick_derivative,kinetic_net_over_a0,fluid_net_over_a0,fick_net_over_a0\n");
    for (i, &(t, kinetic)) in rows.iter().enumerate() {
        if i>0 { y = model.advance(y, t-rows[i-1].0, steps); }
        if y.iter().any(|v| !v.is_finite()) { return Err("Nonfinite closure state; refine substeps".into()); }
        // Overdamped reference: it cannot reproduce arbitrary sampled initial flux.
        let fick = a0*(-model.diffusion*model.k*model.k*t).exp();
        result.push_str(&format!("{t:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{fick:.17e},{:.17e},{:.17e},{:.17e},{:.17e}\n",
            amplitude(kinetic), density(kinetic), derivative(kinetic), amplitude(y), density(y), derivative(y),
            -model.diffusion*model.k*model.k*fick, (amplitude(rows[0].1)-amplitude(kinetic))/a0, (a0-amplitude(y))/a0, (a0-fick)/a0));
    }
    Ok(result)
}
// Extended moments are total second-moment cosine amplitudes per species mean.
type Moments = [f64; 8];
const EXT_HEADER: &str = "time,a_h,a_d,b_h,b_d,p_hx,p_ht,p_dx,p_dt";
#[derive(Clone, Copy)]
struct MomentClosure { fluid: Closure, kernels: [f64; 3], d: f64, e: f64, energy: bool, density: f64 }
impl MomentClosure {
    fn physical(energy: bool) -> Self {
        Self::from_density(energy, N).unwrap()
    }
    fn from_density(energy: bool, density: f64) -> Result<Self, String> {
        let fluid = Closure::from_density(density)?;
        let q = Maxwell::new(KT / KB, [MH, MD]).unwrap();
        let alpha = q.alpha();
        Ok(Self { fluid, kernels: [q.pair_kernel(0,0), q.pair_kernel(0,1), q.pair_kernel(1,1)],
            d: 2.0/(alpha+1.0), e: 6.0*alpha/((alpha+1.0)*(alpha+2.0)), energy, density })
    }
    fn collisions(self, y: Moments) -> [f64; 4] {
        let z = [y[4]-self.fluid.ch*y[0], y[5]-self.fluid.ch*y[0],
            y[6]-self.fluid.cd*y[1], y[7]-self.fluid.cd*y[1]];
        let means = [(z[0]+2.0*z[1])/3.0, (z[2]+2.0*z[3])/3.0];
        std::array::from_fn(|i| {
            let species = i/2;
            let other = 1-species;
            let j = 2*other+i%2;
            let fa = if species==0 { MH/(MH+MD) } else { MD/(MH+MD) };
            let fb = 1.0-fa;
            let cross = -2.0*fb*self.d*(fa*z[i]-fb*z[j])
                -fb*fb*self.e*(z[i]+z[j]-means[species]-means[other]);
            self.density/2.0*(self.kernels[1]*cross-self.kernels[2*species]*self.e/2.0*(z[i]-means[species]))
        })
    }
    fn rhs(self, y: Moments) -> Moments {
        let m = self.fluid;
        let slip = y[2]-y[3];
        let mut r = [-m.k*y[2], -m.k*y[3], m.k*y[4]-m.nh*slip,
            m.k*y[6]+m.nd*slip, 0.0, 0.0, 0.0, 0.0];
        let c = self.collisions(y);
        for species in 0..2 {
            let i = 2*species;
            let streaming = -m.k*[m.ch,m.cd][species]*y[2+species];
            if self.energy {
                let scalar = 5.0/3.0*streaming+(c[i]+2.0*c[i+1])/3.0;
                r[4+i] = scalar;
                r[5+i] = scalar;
            } else {
                r[4+i] = 3.0*streaming+c[i];
                r[5+i] = streaming+c[i+1];
            }
        }
        r
    }
    fn advance(self, mut y: Moments, duration: f64, steps: usize) -> Moments {
        let dt = duration/steps as f64;
        let add = |y: Moments, r: Moments, h: f64| std::array::from_fn(|i| y[i]+h*r[i]);
        for _ in 0..steps {
            let a = self.rhs(y);
            let b = self.rhs(add(y,a,dt/2.0));
            let c = self.rhs(add(y,b,dt/2.0));
            let d = self.rhs(add(y,c,dt));
            y = std::array::from_fn(|i| y[i]+dt*(a[i]+2.0*b[i]+2.0*c[i]+d[i])/6.0);
        }
        y
    }
}
fn parse_moments(csv: &str) -> Result<Vec<(f64, Moments)>, String> {
    let mut lines = csv.lines();
    if lines.next()!=Some(EXT_HEADER) { return Err(format!("Expected {EXT_HEADER} header")); }
    let mut legacy = String::from("time,a_h,a_d,b_h,b_d\n");
    let mut rows = Vec::new();
    for line in lines {
        let v = line.split(',').map(|s| s.parse::<f64>().map_err(|_| "Invalid CSV number".to_string()))
            .collect::<Result<Vec<_>,_>>()?;
        if v.len()!=9 || v.iter().any(|x| !x.is_finite()) { return Err("Expected nine finite numbers".into()); }
        legacy.push_str(&line.split(',').take(5).collect::<Vec<_>>().join(","));
        legacy.push('\n');
        rows.push((v[0], std::array::from_fn(|i| v[i+1])));
    }
    parse(&legacy)?; // Apply the same observation-time and composition invariants.
    Ok(rows)
}
fn output_moments(rows: &[(f64, Moments)], model: MomentClosure, steps: usize, matched: bool) -> Result<String,String> {
    output_moments_initial(rows, model, steps, matched, [0.35, -0.35])
}
fn output_moments_initial(rows: &[(f64, Moments)], model: MomentClosure, steps: usize, matched: bool, initial: [f64; 2]) -> Result<String,String> {
    if steps==0 { return Err("Substeps must be positive".into()); }
    let mut y = if matched { rows[0].1 } else {
        [initial[0],initial[1],0.0,0.0,model.fluid.ch*initial[0],model.fluid.ch*initial[0],model.fluid.cd*initial[1],model.fluid.cd*initial[1]]
    };
    // The scalar energy closure has no anisotropic initial-state degree of freedom.
    if model.energy {
        for i in [4,6] { let scalar = (y[i]+2.0*y[i+1])/3.0; y[i]=scalar; y[i+1]=scalar; }
    }
    let a0 = (y[0]-y[1])/2.0;
    let mut result = String::from("time,kinetic_a,kinetic_density,kinetic_derivative,fluid_a,fluid_density,fluid_derivative,fick_a,fick_derivative,kinetic_net_over_a0,fluid_net_over_a0,fick_net_over_a0,kinetic_p_hx,kinetic_p_ht,kinetic_p_dx,kinetic_p_dt,fluid_p_hx,fluid_p_ht,fluid_p_dx,fluid_p_dt\n");
    let amplitude = |v: Moments| (v[0]-v[1])/2.0;
    let density = |v: Moments| (v[0]+v[1])/2.0;
    let derivative = |v: Moments| -model.fluid.k*(v[2]-v[3])/2.0;
    for (i, &(t,kinetic)) in rows.iter().enumerate() {
        if i>0 { y=model.advance(y,t-rows[i-1].0,steps); }
        if y.iter().any(|v| !v.is_finite()) { return Err("Nonfinite closure state; refine substeps".into()); }
        let fick_rate = model.fluid.diffusion*model.fluid.k*model.fluid.k;
        let fick = a0*(-fick_rate*t).exp();
        result.push_str(&format!("{t:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{fick:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e},{:.17e}\n",
            amplitude(kinetic),density(kinetic),derivative(kinetic),amplitude(y),density(y),derivative(y),
            -fick_rate*fick,(amplitude(rows[0].1)-amplitude(kinetic))/a0,(a0-amplitude(y))/a0,(a0-fick)/a0,
            kinetic[4],kinetic[5],kinetic[6],kinetic[7],y[4],y[5],y[6],y[7]));
    }
    Ok(result)
}
struct LocalContract { density: f64, initial: [f64; 2] }
impl LocalContract {
    fn validate_initial(&self, initial: [f64; 2]) -> Result<(), String> {
        // Native cosine-CDF inversion leaves small initialization roundoff;
        // use the same amplitude invariant tolerance as transport validation.
        if initial.iter().zip(self.initial).any(|(actual, expected)|
            !actual.is_finite() || (actual-expected).abs()>1e-8) {
            return Err("Initial species amplitudes do not match local contract".into());
        }
        Ok(())
    }
    fn parse(csv: &str) -> Result<Self, String> {
        let expected = [
            ("peak_current","9.600000000000000e2","A","published_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("radius","8.000000000000000e-2","m","published_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("time","3.000000000000000e-3","s","published_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("lambda_viscosity","2.400000000000000e-3","m","published_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("Ln","2.696629213483146e-2","m","derived_rounded_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("Lx","5.333333333333333e-2","m","derived_rounded_Table3","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("kT","1.000000000000000e0","eV","conditional","declared_local_scenario"),
            ("H_mean_fraction","5.000000000000000e-1","1","conditional","declared_local_scenario"),
            ("D_mean_fraction","5.000000000000000e-1","1","conditional","declared_local_scenario"),
            ("wavenumber","1.000000000000000e2","m^-1","conditional","declared_local_scenario"),
            ("reference_density","1.414213562373095e21","m^-3","conditional","declared_local_scenario"),
            ("mixture_viscosity","1.315827378355708e-4","Pa_s","Maxwell_mixture_derived","https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario"),
            ("reference_lambda_viscosity","5.816684310530998e-3","m","Maxwell_mixture_derived","https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario"),
            ("matched_total_density","3.427514099998222e21","m^-3","conditional_lambda_match","https://arxiv.org/html/2611.37058v1#S7.T3;https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario"),
            ("epsilon_density","3.708333333333333e-1","1","local_gradient_match","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("epsilon_composition","1.875000000000000e-1","1","local_gradient_match","https://arxiv.org/html/2611.37058v1#S7.T3"),
            ("a_H","1.833333333333333e-1","1","conditional_joint_cosine","declared_local_scenario;https://arxiv.org/html/2611.37058v1#S7.T3 gradient_lengths"),
            ("a_D","5.583333333333333e-1","1","conditional_joint_cosine","declared_local_scenario;https://arxiv.org/html/2611.37058v1#S7.T3 gradient_lengths"),
        ];
        let mut lines = csv.lines();
        if lines.next()!=Some("quantity,value,unit,status,provenance") { return Err("Invalid local contract header".into()); }
        let mut values = std::collections::BTreeMap::new();
        for line in lines {
            let fields: Vec<_> = line.split(',').collect();
            if fields.len()!=5 { return Err("Expected five local contract columns".into()); }
            let Some(row) = expected.iter().find(|r| r.0==fields[0]) else { return Err("Unknown local contract quantity".into()); };
            let value: f64 = fields[1].parse().map_err(|_| "Invalid contract number")?;
            let frozen: f64 = row.1.parse().unwrap();
            if !value.is_finite() || (value-frozen).abs()>frozen.abs()*1e-12 || fields[2]!=row.2 || fields[3]!=row.3 || fields[4]!=row.4 {
                return Err(format!("Unsupported or stale local contract quantity: {}",fields[0]));
            }
            if values.insert(fields[0],value).is_some() { return Err("Duplicate local contract quantity".into()); }
        }
        if values.len()!=expected.len() { return Err("Missing local contract quantity".into()); }
        let near = |a: f64,b: f64| (a-b).abs()<=b.abs()*1e-12;
        let density = values["matched_total_density"];
        let initial = [values["a_H"],values["a_D"]];
        if density<=0.0 || initial.iter().any(|a| a.abs()>=1.0) ||
            !near(density*values["lambda_viscosity"],values["reference_density"]*values["reference_lambda_viscosity"]) ||
            !near((initial[0]+initial[1])/2.0,values["epsilon_density"]) ||
            !near((initial[1]-initial[0])/2.0,values["epsilon_composition"]) ||
            !near(values["wavenumber"]*values["epsilon_density"]*values["Ln"],1.0) ||
            !near(values["wavenumber"]*values["epsilon_composition"]*values["Lx"],1.0) {
            return Err("Inconsistent local contract algebra".into());
        }
        Ok(Self { density, initial })
    }
}
fn write_new(path: &std::path::Path, content: &str) -> Result<(), String> {
    OpenOptions::new().write(true).create_new(true).open(path)
        .and_then(|mut f| f.write_all(content.as_bytes())).map_err(|e| e.to_string())
}
fn local_options(args: &[String]) -> Result<(Option<&str>, f64), String> {
    let mut path = None;
    let mut scale = None;
    let mut options = args.chunks_exact(2);
    for pair in &mut options {
        match pair[0].as_str() {
            "--local-contract" if path.is_none() => path = Some(pair[1].as_str()),
            "--amplitude-scale" if scale.is_none() => {
                let value = pair[1].parse::<f64>().map_err(|_| "Invalid amplitude scale")?;
                if ![1.0,0.5,0.25].contains(&value) { return Err("Amplitude scale must be 1, 0.5 or 0.25".into()); }
                scale = Some(value);
            }
            _ => return Err("Unknown or duplicate local option".into()),
        }
    }
    if !options.remainder().is_empty() { return Err("Missing local option value".into()); }
    if scale.is_some() && path.is_none() { return Err("Amplitude scale requires --local-contract".into()); }
    Ok((path,scale.unwrap_or(1.0)))
}
fn run() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    if args.len()<3 { return Err("Usage: hd_closure INPUT.csv OUTPUT.csv [substeps=32] [mode=nominal] [--local-contract PATH] [--amplitude-scale 1|0.5|0.25]".into()); }
    let option_start = args.iter().position(|s| s.starts_with("--")).unwrap_or(args.len());
    if !(3..=5).contains(&option_start) { return Err("Expected input, output, optional substeps and mode before options".into()); }
    let (path, amplitude_scale) = local_options(&args[option_start..])?;
    let contract = path.map(|p| {
        let mut c = LocalContract::parse(&std::fs::read_to_string(p).map_err(|e| e.to_string())?)?;
        c.initial = c.initial.map(|a| a*amplitude_scale);
        Ok::<_,String>(c)
    }).transpose()?;
    let steps = args[..option_start].get(3).map_or(Ok(32), |s| s.parse::<usize>().map_err(|e| e.to_string()))?;
    let mode = args[..option_start].get(4).map(String::as_str).unwrap_or("nominal");
    let matched = match mode {
        "nominal" | "energy" | "stress" => false, "matched" | "matched-energy" | "matched-stress" => true, _ => return Err("Mode must be nominal, matched, energy, stress, matched-energy or matched-stress".into())
    };
    let input = std::fs::read_to_string(&args[1]).map_err(|e| e.to_string())?;
    let density = contract.as_ref().map_or(N, |c| c.density);
    let initial = contract.as_ref().map_or([0.35, -0.35], |c| c.initial);
    let model = if contract.is_some() { Closure::from_density(density)? } else { Closure::physical() };
    let content = if mode=="nominal" || mode=="matched" {
        let rows = parse(&input)?;
        if let Some(c) = &contract { c.validate_initial([rows[0].1[0], rows[0].1[1]])?; }
        if contract.is_some() { output_initial(&rows, model, steps, matched, initial)? }
        else { output(&rows, model, steps, matched)? }
    } else {
        let rows = parse_moments(&input)?;
        if let Some(c) = &contract { c.validate_initial([rows[0].1[0], rows[0].1[1]])?; }
        if contract.is_some() {
            output_moments_initial(&rows, MomentClosure::from_density(mode.ends_with("energy"), density)?, steps, matched, initial)?
        } else { output_moments(&rows, MomentClosure::physical(mode.ends_with("energy")), steps, matched)? }
    };
    write_new(std::path::Path::new(&args[2]), &content)?;
    if contract.is_some() { eprintln!("amplitude_scale={amplitude_scale:.17e}"); }
    eprintln!("D={:.17e} m^2/s; nuH={:.17e} s^-1; nuD={:.17e} s^-1; substeps={steps}", model.diffusion, model.nh, model.nd);
    Ok(())
}
fn main() { if let Err(error)=run() { eprintln!("{error}"); std::process::exit(1); } }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn amplitude_scale_options_and_linear_moment_response() {
        let options = |items: &[&str]| local_options(&items.iter().map(|x|x.to_string()).collect::<Vec<_>>()).map(|(p,s)| (p.map(str::to_string),s));
        assert_eq!(options(&[]).unwrap(),(None,1.0));
        for scale in ["1","0.5","0.25"] { assert!(options(&["--local-contract","contract.csv","--amplitude-scale",scale]).is_ok()); }
        for items in [vec!["--amplitude-scale","0.5"],vec!["--local-contract","c","--amplitude-scale","NaN"],
            vec!["--local-contract","c","--amplitude-scale","0.3"],vec!["--local-contract","c","--amplitude-scale","0.5","--amplitude-scale","0.25"],
            vec!["--local-contract","c","--local-contract","d"],vec!["--local-contract"]] { assert!(options(&items).is_err()); }
        let initial = [0.1833333333333333,0.5583333333333333];
        for energy in [false,true] {
            let model = MomentClosure::from_density(energy,3.427514099998222e21).unwrap();
            let rows: Vec<_> = (0..21).map(|i| (end_time()*i as f64/20.0,
                [initial[0],initial[1],0.0,0.0,model.fluid.ch*initial[0],model.fluid.ch*initial[0],model.fluid.cd*initial[1],model.fluid.cd*initial[1]])).collect();
            let base = output_moments_initial(&rows,model,64,false,initial).unwrap();
            for scale in [0.5,0.25,1.0] {
                let scaled_initial = initial.map(|a|a*scale);
                let scaled_rows: Vec<_> = rows.iter().map(|&(t,y)| (t,y.map(|a|a*scale))).collect();
                let c = LocalContract { density: model.density, initial: scaled_initial };
                c.validate_initial([scaled_rows[0].1[0],scaled_rows[0].1[1]]).unwrap();
                let scaled = output_moments_initial(&scaled_rows,model,64,false,scaled_initial).unwrap();
                assert_eq!(base.lines().next(),scaled.lines().next());
                for (a,b) in base.lines().skip(1).zip(scaled.lines().skip(1)) {
                    let a: Vec<f64> = a.split(',').map(|v|v.parse().unwrap()).collect();
                    let b: Vec<f64> = b.split(',').map(|v|v.parse().unwrap()).collect();
                    for i in 0..a.len() {
                        let expected = if i==0 || (9..=11).contains(&i) { a[i] } else { a[i]*scale };
                        assert!((b[i]-expected).abs()<=1e-12*expected.abs().max(1.0));
                    }
                }
            }
        }
    }
    #[test]
    fn local_contract_and_stale_parameters() {
        let csv = r#"quantity,value,unit,status,provenance
peak_current,9.600000000000000e2,A,published_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
radius,8.000000000000000e-2,m,published_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
time,3.000000000000000e-3,s,published_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
lambda_viscosity,2.400000000000000e-3,m,published_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
Ln,2.696629213483146e-2,m,derived_rounded_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
Lx,5.333333333333333e-2,m,derived_rounded_Table3,https://arxiv.org/html/2611.37058v1#S7.T3
kT,1.000000000000000e0,eV,conditional,declared_local_scenario
H_mean_fraction,5.000000000000000e-1,1,conditional,declared_local_scenario
D_mean_fraction,5.000000000000000e-1,1,conditional,declared_local_scenario
wavenumber,1.000000000000000e2,m^-1,conditional,declared_local_scenario
reference_density,1.414213562373095e21,m^-3,conditional,declared_local_scenario
mixture_viscosity,1.315827378355708e-4,Pa_s,Maxwell_mixture_derived,https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario
reference_lambda_viscosity,5.816684310530998e-3,m,Maxwell_mixture_derived,https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario
matched_total_density,3.427514099998222e21,m^-3,conditional_lambda_match,https://arxiv.org/html/2611.37058v1#S7.T3;https://doi.org/10.1063/1.3495980 Eq11_TableI;hydrogen.rs Maxwell;declared_local_scenario
epsilon_density,3.708333333333333e-1,1,local_gradient_match,https://arxiv.org/html/2611.37058v1#S7.T3
epsilon_composition,1.875000000000000e-1,1,local_gradient_match,https://arxiv.org/html/2611.37058v1#S7.T3
a_H,1.833333333333333e-1,1,conditional_joint_cosine,declared_local_scenario;https://arxiv.org/html/2611.37058v1#S7.T3 gradient_lengths
a_D,5.583333333333333e-1,1,conditional_joint_cosine,declared_local_scenario;https://arxiv.org/html/2611.37058v1#S7.T3 gradient_lengths
"#;
        let local = LocalContract::parse(csv).unwrap();
        close(local.density/3.427514099998222e21,1.0,1e-14);
        for bad in [csv.replace("1.000000000000000e0,eV","2.000000000000000e0,eV"),
            csv.replace("3.427514099998222e21","1.414213562373095e21"),
            csv.replace("5.583333333333333e-1","NaN"),
            csv.lines().take(18).collect::<Vec<_>>().join("\n"),
            format!("{csv}{}\n",csv.lines().nth(1).unwrap())] {
            assert!(LocalContract::parse(&bad).is_err());
        }
    }
    #[test]
    fn local_density_scales_collision_rhs_and_preserves_streaming() {
        let m = MomentClosure::physical(false);
        let local = MomentClosure::from_density(false,2.5*N).unwrap();
        let y = [0.2,-0.1,7.0,-3.0,3.0,1.0,-2.0,4.0];
        for (a,b) in local.collisions(y).iter().zip(m.collisions(y)) { close(a/b,2.5,1e-14); }
        close(local.fluid.nh/m.fluid.nh,2.5,1e-14);
        close(local.fluid.nd/m.fluid.nd,2.5,1e-14);
        close(local.fluid.diffusion/m.fluid.diffusion,0.4,1e-14);
        assert_eq!(local.rhs(y)[..2],m.rhs(y)[..2]);
        for n in [0.0,-1.0,f64::NAN,f64::INFINITY] { assert!(Closure::from_density(n).is_err()); }
    }
    #[test]
    fn local_nominal_initial_pressure_and_negative_amplitude_progress() {
        let initial = [0.1833333333333333,0.5583333333333333];
        let local = LocalContract { density: 3.427514099998222e21, initial };
        let stale = parse(&csv()).unwrap();
        assert!(local.validate_initial([stale[0].1[0],stale[0].1[1]]).is_err());
        let rows = parse(&csv().replace("0.1,-0.1", "0.1833333333333333,0.5583333333333333")).unwrap();
        local.validate_initial([rows[0].1[0],rows[0].1[1]]).unwrap();
        local.validate_initial([initial[0]+1.2e-12,initial[1]+3.7e-12]).unwrap();
        assert!(local.validate_initial([initial[0],initial[1]+1e-6]).is_err());
        let m = Closure::from_density(local.density).unwrap();
        let out = output_initial(&rows,m,64,false,initial).unwrap();
        let first: Vec<f64> = out.lines().nth(1).unwrap().split(',').map(|x|x.parse().unwrap()).collect();
        close(first[4],-0.1875,1e-14);
        let last: Vec<f64> = out.lines().last().unwrap().split(',').map(|x|x.parse().unwrap()).collect();
        close(last[10],(first[4]-last[4])/first[4],1e-14);
        assert!(last[10]>0.0);
        let moments: Vec<_> = rows.iter().map(|&(t,y)| (t,[y[0],y[1],y[2],y[3],0.0,0.0,0.0,0.0])).collect();
        local.validate_initial([moments[0].1[0],moments[0].1[1]]).unwrap();
        let stale_moments = [stale[0].1[0],stale[0].1[1],0.0,0.0,0.0,0.0,0.0,0.0];
        assert!(local.validate_initial([stale_moments[0],stale_moments[1]]).is_err());
        assert!(local.validate_initial([initial[0],f64::NAN]).is_err());
        for energy in [false,true] {
            let model = MomentClosure::from_density(energy,3.427514099998222e21).unwrap();
            let out = output_moments_initial(&moments,model,64,false,initial).unwrap();
            let first: Vec<f64> = out.lines().nth(1).unwrap().split(',').map(|x|x.parse().unwrap()).collect();
            assert_eq!(&first[16..],&[model.fluid.ch*initial[0],model.fluid.ch*initial[0],model.fluid.cd*initial[1],model.fluid.cd*initial[1]]);
            assert_eq!(output_moments(&moments,MomentClosure::physical(energy),32,false).unwrap(),
                output_moments_initial(&moments,MomentClosure::from_density(energy,N).unwrap(),32,false,[0.35,-0.35]).unwrap());
        }
        assert_eq!(output(&rows,Closure::physical(),32,false).unwrap(),output_initial(&rows,Closure::from_density(N).unwrap(),32,false,[0.35,-0.35]).unwrap());
    }
    fn close(a: f64, b: f64, tol: f64) { assert!((a-b).abs()<tol, "{a} != {b}"); }
    fn oscillator() -> Closure { Closure { k: 1.0, ch: 1.0, cd: 1.0, nh: 0.0, nd: 0.0, diffusion: 1.0 } }
    fn csv() -> String {
        let mut s = "time,a_h,a_d,b_h,b_d\n".to_string();
        for i in 0..21 { s.push_str(&format!("{:.17e},0.1,-0.1,0,0\n", end_time()*i as f64/20.0)); }
        s
    }
    #[test]
    fn extended_schema_and_matched_stress() {
        let input: String = csv().replacen("time,a_h,a_d,b_h,b_d",EXT_HEADER,1).lines().enumerate()
            .map(|(i,l)| if i==0 {format!("{l}\n")} else {format!("{l},1,2,3,4\n")}).collect();
        let rows = parse_moments(&input).unwrap();
        assert!(parse_moments(&csv()).is_err());
        assert!(parse(&input).is_err());
        for bad in [input.replace(",1,2,3,4",",1,2,3"),input.replace(",1,2,3,4",",NaN,2,3,4"),
            input.lines().take(20).collect::<Vec<_>>().join("\n")] { assert!(parse_moments(&bad).is_err()); }
        let out = output_moments(&rows,MomentClosure::physical(false),32,true).unwrap();
        let first: Vec<f64> = out.lines().nth(1).unwrap().split(',').map(|v|v.parse().unwrap()).collect();
        assert_eq!(&first[12..],&[1.0,2.0,3.0,4.0,1.0,2.0,3.0,4.0]);
    }
    #[test]
    fn moment_collision_invariants_and_rates() {
        let mut m = MomentClosure::physical(false);
        let y = [0.2,-0.3,0.0,0.0,m.fluid.ch*0.2,m.fluid.ch*0.2,-m.fluid.cd*0.3,-m.fluid.cd*0.3];
        assert_eq!(m.collisions(y),[0.0;4]);
        let c = m.collisions([0.0,0.0,0.0,0.0,3.0,1.0,-2.0,4.0]);
        let h = MH*(c[0]+2.0*c[1]);
        close((h+MD*(c[2]+2.0*c[3]))/h.abs(),0.0,1e-14);
        let hot = [0.0,0.0,0.0,0.0,m.fluid.ch,m.fluid.ch,0.0,0.0];
        let c = m.collisions(hot);
        let fa=MH/(MH+MD);
        let expected = -N*m.kernels[1]*(1.0-fa)*m.d*fa*m.fluid.ch;
        close(c[0]/expected,1.0,1e-14);
        close(c[1]/expected,1.0,1e-14);
        assert!(c[0]<0.0 && c[2]>0.0);
        m.kernels[1]=0.0;
        let c = m.collisions([0.0,0.0,0.0,0.0,3.0,0.0,0.0,0.0]);
        let rate = N/2.0*m.kernels[0]*m.e/2.0;
        close(c[0]/rate,-2.0,1e-14);
        close(c[1]/rate,1.0,1e-14);
        close((c[0]+2.0*c[1])/rate,0.0,1e-14);
    }
    #[test]
    fn common_temperature_and_arbitrary_density_collision_nullspace() {
        let m=MomentClosure::physical(false);
        let dt=0.13;
        let (ah,ad)=(0.21,-0.32);
        let y=[ah,ad,0.0,0.0,m.fluid.ch*(ah+dt),m.fluid.ch*(ah+dt),
            m.fluid.cd*(ad+dt),m.fluid.cd*(ad+dt)];
        let scale=N*m.kernels[1]*m.fluid.ch;
        for c in m.collisions(y) { assert!(c.abs()/scale<1e-15); }
    }
    #[test]
    fn self_relaxation_recovers_q22_viscosity() {
        let m=MomentClosure::physical(false);
        let q=Maxwell::new(KT/KB,[MH,MD]).unwrap();
        let pi=std::f64::consts::PI;
        for (mass,kernel) in [(MH,m.kernels[0]),(MD,m.kernels[2])] {
            let rate=N/2.0*kernel*m.e/2.0;
            let expected=16.0*(N/2.0)*q.transport.q22*(KT/mass).sqrt()/(5.0*pi.sqrt());
            close(rate/expected,1.0,1e-14);
            let viscosity=(N/2.0)*KT/rate;
            close(viscosity/(5.0*(pi*mass*KT).sqrt()/(16.0*q.transport.q22)),1.0,1e-14);
        }
    }
    #[test]
    fn maxwell_angular_quadrature_matches_drag_and_stress_moments() {
        let m = MomentClosure::physical(false);
        let alpha=2.0/m.d-1.0;
        // For inverse-CDF sampling cos(theta)=2*u^(1/alpha)-1.
        // Integrate in x=u^(1/alpha), whose density is alpha*x^(alpha-1).
        let n=100000;
        let mut d=0.0;
        let mut e=0.0;
        for i in 0..n {
            let x=(i as f64+0.5)/n as f64;
            let mu=2.0*x-1.0;
            let weight=alpha*x.powf(alpha-1.0)/n as f64;
            d+=weight*(1.0-mu);
            e+=weight*1.5*(1.0-mu*mu);
        }
        close(d/m.d,1.0,1e-8);
        close(e/m.e,1.0,1e-8);
    }
    #[test]
    fn gaussian_third_moments_and_extended_rk4() {
        let mut m = MomentClosure::physical(false);
        m.fluid=oscillator(); m.kernels=[0.0;3];
        let y=[1.0,0.0,2.0,0.0,1.0,1.0,0.0,0.0];
        assert_eq!(m.rhs(y)[4],-6.0);
        assert_eq!(m.rhs(y)[5],-2.0);
        m.energy=true;
        close(m.rhs(y)[4],-10.0/3.0,1e-14);
        assert_eq!(m.rhs(y)[4],m.rhs(y)[5]);
        m.energy=false;
        let y=[1.0,0.0,0.0,0.0,1.0,1.0,0.0,0.0];
        // Gaussian third-moment truncation gives p_x=3a-2, hence a''=2-3a.
        let exact=2.0/3.0+3.0_f64.sqrt().cos()/3.0;
        let err=|n| (m.advance(y,1.0,n)[0]-exact).abs();
        assert!(err(10)/err(20)>14.0); assert!(err(20)/err(40)>14.0);
        assert!((exact-(-0.5_f64).exp()).abs()>0.005);
    }
    #[test]
    fn collisionless_equal_mass_cosine() {
        let y = oscillator().advance([1.0,-1.0,0.0,0.0], 1.3, 100);
        close(y[0], 1.3_f64.cos(), 1e-9);
        close(y[2], 1.3_f64.sin(), 1e-9);
        close(y[1], -y[0], 1e-14);
    }
    #[test]
    fn zero_k_drag_conserves_momentum() {
        let m = Closure { k: 0.0, nh: 2.0, nd: 1.0, ..oscillator() };
        let y = m.advance([0.1,-0.1,3.0,-1.0], 0.8, 100);
        close(y[2]+2.0*y[3], 1.0, 1e-13);
        close(y[2]-y[3], 4.0*(-2.4_f64).exp(), 1e-8);
    }
    #[test]
    fn exact_diffusion_normalization() {
        let m = Closure::physical();
        let mu = MH*MD/(MH+MD);
        let h = Maxwell::new(KT/KB, [MH,MD]).unwrap();
        close(m.diffusion*mu*N*h.pair_kernel(0,1)*2.0/(h.alpha()+1.0)/KT, 1.0, 1e-14);
        close(m.nh*MH/(m.nd*MD), 1.0, 1e-14);
    }
    #[test]
    fn fourth_order_refinement() {
        let error = |n| (oscillator().advance([1.0,0.0,0.0,0.0], 1.0, n)[0]-1.0_f64.cos()).abs();
        assert!(error(10)/error(20)>14.0);
        assert!(error(20)/error(40)>14.0);
    }
    #[test]
    fn reject_stale_and_invalid_csv() {
        assert!(parse(&csv()).is_ok());
        for s in [csv().replace("b_h,b_d", "flux"), csv().replace("0.1", "NaN"),
            csv().lines().take(20).collect::<Vec<_>>().join("\n"),
            csv().replacen("0.00000000000000000e0", "-1", 1)] { assert!(parse(&s).is_err()); }
        let mut duplicate = csv();
        duplicate.push_str("0,0.1,-0.1,0,0\n");
        assert!(parse(&duplicate).is_err());
        assert!(output(&parse(&csv()).unwrap(), Closure::physical(), 0, true).is_err());
    }
    #[test]
    fn quadratic_energy_dissipates_by_slip() {
        let m = Closure::physical();
        let y = [0.3, -0.2, 21.0, -7.0];
        let r = m.rhs(y);
        let derivative = KT*(y[0]*r[0]+y[1]*r[1]) + MH*y[2]*r[2]+MD*y[3]*r[3];
        let expected = -MH*m.nh*(y[2]-y[3]).powi(2);
        close(derivative/expected, 1.0, 1e-12);
        assert!(derivative<=0.0);
    }
    #[test]
    fn nominal_and_matched_initial_conditions() {
        let rows = parse(&csv()).unwrap();
        for matched in [false, true] {
            let result = output(&rows, Closure::physical(), 32, matched).unwrap();
            let first: Vec<f64> = result.lines().nth(1).unwrap().split(',')
                .map(|v| v.parse().unwrap()).collect();
            close(first[4], if matched { 0.1 } else { 0.35 }, 1e-14);
            close(first[9], 0.0, 1e-14);
            close(first[10], 0.0, 1e-14);
        }
    }
    #[test]
    fn preserve_existing_output() {
        let path = std::env::temp_dir().join(format!("hd-closure-{}.csv", std::process::id()));
        write_new(&path, "original").unwrap();
        assert!(write_new(&path, "replacement").is_err());
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "original");
        std::fs::remove_file(path).unwrap();
    }
}
