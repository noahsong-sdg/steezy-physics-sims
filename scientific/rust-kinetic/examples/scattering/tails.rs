//! Necessary moment budgets for positive scattering in omitted endpoint cones.
use super::{INTEGRALS, Integral, Node, distribution, number};
use std::{error::Error, f64::consts::PI, fs, path::Path};

fn rounding(s: &str) -> Result<f64,Box<dyn Error>> {
    let (mantissa,exponent) = s.split_once(['E','e']).unwrap_or((s,"0"));
    let decimals = mantissa.split_once('.').map_or(0,|(_,s)| s.len()) as i32;
    Ok(0.5*10_f64.powi(exponent.parse::<i32>()?-decimals))
}

// All omitted angles lie within delta of 0 or pi: 0<=1-cos(theta)<=2
// and 0<=sin²(theta)<=sin²(delta). These are necessary, not sufficient,
// constraints on the residual cross-section vector.
fn budget(raw: [f64;3], interior: [f64;3], margin: [f64;3], delta: f64) -> (&'static str,f64) {
    assert!(delta > 0.0 && delta < PI/2.0);
    let residual: [f64;3] = std::array::from_fn(|k| raw[k]-interior[k]);
    let total_cap = residual[0]+margin[0];
    let viscosity_cap = delta.sin().powi(2)*total_cap.max(0.0);
    let status = if total_cap < 0.0 { "negative_total_residual" }
        else if residual[1]+margin[1]<0.0 || residual[1]-margin[1]>2.0*total_cap { "momentum_outside_tail_budget" }
        else if residual[2]+margin[2]<0.0 || residual[2]-margin[2]>viscosity_cap { "viscosity_outside_tail_budget" }
        else { "compatible_necessary_only" };
    (status,viscosity_cap)
}

pub(super) fn audit(dir: &Path, nodes: &[Node], rows: &[Integral]) -> Result<(),Box<dyn Error>> {
    let mut out = String::from("pair,energy_ev,cutoff_rad,relative_refinement,total_residual_au,momentum_residual_au,viscosity_residual_au,max_tail_viscosity_au,status\n");
    for r in rows {
        let fields: Vec<_> = INTEGRALS.lines().skip(1).find_map(|line| {
            let f: Vec<_> = line.split(',').collect();
            (f[0]==r.pair && number(f[1]).ok()==Some(r.energy)).then_some(f)
        }).ok_or("missing original precision metadata")?;
        let precision = [rounding(fields[2])?,rounding(fields[3])?,rounding(fields[4])?];
        for delta in [1e-3,1e-4,1e-5,1e-6] {
            let coarse = distribution(nodes,&r.pair,r.energy,delta,4096);
            let fine = distribution(nodes,&r.pair,r.energy,delta,16384);
            match (coarse,fine) {
                (Ok(coarse),Ok(fine)) => {
                    let difference: [f64;3] = std::array::from_fn(|k| (fine.moments[k]-coarse.moments[k]).abs());
                    let refinement = (0..3).map(|k| difference[k]/r.moments[k]).fold(0.0,f64::max);
                    // Observed refinement is a numerical margin, not a rigorous
                    // quadrature error bound; status is an audit diagnostic.
                    let margin = std::array::from_fn(|k| precision[k]+difference[k]+32.0*f64::EPSILON*r.moments[k]);
                    let (status,cap) = budget(r.moments,fine.moments,margin,delta);
                    let status = if refinement>1e-5 { "quadrature_unresolved" } else {status};
                    out.push_str(&format!("{},{},{delta},{refinement:.12e},{:.12e},{:.12e},{:.12e},{cap:.12e},{status}\n",r.pair,r.energy,
                        r.moments[0]-fine.moments[0],r.moments[1]-fine.moments[1],r.moments[2]-fine.moments[2]));
                }
                (_,Err(e)) | (Err(e),_) => out.push_str(&format!("{},{},{delta},,,,,,\"fit_rejected: {e}\"\n",r.pair,r.energy)),
            }
        }
    }
    fs::write(dir.join("angular-tail-budget.csv"),out)?;
    fs::write(dir.join("tails.rs"),include_bytes!("tails.rs"))?;
    fs::write(dir.join("TAIL-SCOPE.md"),"# Endpoint moment budget\n\nRaw integral tables are independent targets. Interior fits are integrated over [delta,pi-delta]. Any nonnegative omitted tail must have total>=0, momentum between0 and2*total, and viscosity between0 andsin(delta)^2*total. A failed necessary check means endpoint-only positive additions cannot reconcile the tested interior fit with the raw target at the stated numerical margin. It does not invalidate the physical raw calculation.\nSource rounding and observed4096-to16384-grid differences enter the margin. Refinement differences are not rigorous quadrature error bounds. Compatible means only that these necessary tests did not reject; it supplies neither a unique tail nor a full collision law.\nThe source uses768 mapped Gauss-Legendre angular samples (minimum approximately7.7e-6rad), subsequently averaged into48bins. It declares no narrower angular-validity interval. The smallest audit cutoffs extend beyond the sampled angles.\n")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn source_rounding_and_positive_tail_constraints() {
        assert!((rounding("1.941380E+02").unwrap()-0.00005).abs()<1e-15);
        assert!((rounding("8.859074E+01").unwrap()-0.000005).abs()<1e-15);
        let d: f64=0.01;
        let raw=[1.0,1.0,2.0/3.0];
        let c=d.cos();
        let interior=[c,c,c-c.powi(3)/3.0];
        assert_eq!(budget(raw,interior,[1e-14;3],d).0,"compatible_necessary_only");
        assert_eq!(budget(raw,[1.1,1.0,0.66],[0.0;3],d).0,"negative_total_residual");
        assert_eq!(budget(raw,[0.9,0.7,0.66],[0.0;3],d).0,"momentum_outside_tail_budget");
        assert_eq!(budget(raw,[0.9,0.9,0.5],[0.0;3],d).0,"viscosity_outside_tail_budget");
    }
    #[test]
    fn rounding_margin_prevents_false_rejection_of_zero_tail() {
        let raw=[1.0,1.0,0.5];
        assert_eq!(budget(raw,[1.0+1e-7,1.0,0.5],[1e-6;3],1e-4).0,"compatible_necessary_only");
    }
}
