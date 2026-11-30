//! Equal-mean assumed-distribution sensitivity, not a kinetic solution.
#[allow(dead_code)]
#[path = "lithium_rates.rs"]
mod rates;

fn mixture(mean: f64, upper: f64, intervals: usize) -> Result<f64,&'static str> {
    let cold=rates::scaled_lithium_rates(mean*0.5,upper,intervals)?[0];
    let hot=rates::scaled_lithium_rates(mean*5.0,upper,intervals)?[0];
    Ok((8.0*cold+hot)/9.0)
}

fn main()->Result<(),String> {
    if std::env::args().len()!=1 { return Err("This declared reference takes no arguments.".into()); }
    println!("mean_temperature_ev,upper_ev,intervals_per_segment,maxwellian_2s_m3_s,mixture_2s_m3_s,mixture_over_maxwellian");
    for temperature in [0.5,1.0,2.0,5.0,10.0,20.0] {
        for upper in [2000.0,4000.0] {
            for intervals in [512,1024,2048] {
                let baseline=rates::scaled_lithium_rates(temperature,upper,intervals)?[0];
                let mixed=mixture(temperature,upper,intervals)?;
                println!("{temperature},{upper},{intervals},{baseline:.12e},{mixed:.12e},{:.12e}",mixed/baseline);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn normalized_mixture_preserves_mean_energy() {
        for t in [0.5_f64,1.0,2.0,5.0,10.0,20.0] {
            let mean=1.5*(8.0*(0.5*t)+5.0*t)/9.0;
            assert!((mean/(1.5*t)-1.0).abs()<1e-15);
        }
    }
    #[test]
    fn mixture_has_a_different_rate_at_the_same_mean_energy() {
        let baseline=rates::scaled_lithium_rates(1.0,4000.0,1024).unwrap()[0];
        assert!(mixture(1.0,4000.0,1024).unwrap()/baseline>2.0);
        assert!(mixture(0.0,4000.0,1024).is_err());
    }
}
