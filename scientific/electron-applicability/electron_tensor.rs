//! Conditional elastic electron response over a supplied energy window.
use std::f64::consts::PI;
const MASS:f64=9.1093837139e-31;
const E:f64=1.602176634e-19;
const KB:f64=1.380649e-23;

pub(crate) struct Table(pub(crate) Vec<(f64,f64)>);
impl Table {
    pub(crate) fn parse(text:&str)->Result<Self,String> {
        let mut lines=text.lines();
        if lines.next()!=Some("energy_ev,cross_section_m2") {return Err("Momentum-transfer schema mismatch.".into());}
        let mut rows=Vec::new();
        for line in lines {
            let p:Vec<_>=line.split(',').collect();
            if p.len()!=2 {return Err("Invalid momentum-transfer row.".into());}
            let x=p[0].parse::<f64>().map_err(|e|e.to_string())?;
            let y=p[1].parse::<f64>().map_err(|e|e.to_string())?;
            if !x.is_finite() || !y.is_finite() || x<=0. || y<=0. || rows.last().is_some_and(|&(old,_)|x<=old) {
                return Err("Require ordered positive finite energy and cross section.".into());
            }
            rows.push((x,y));
        }
        if rows.len()<2 {return Err("Require at least two table nodes.".into());}
        Ok(Self(rows))
    }
    pub(crate) fn at(&self,x:f64,logarithmic:bool)->Result<f64,String> {
        if !x.is_finite() || x<self.0[0].0 || x>self.0.last().unwrap().0 {return Err("Energy is outside the supplied window.".into());}
        let i=self.0.partition_point(|&(e,_)|e<x).saturating_sub(1).min(self.0.len()-2);
        let ((a,sa),(b,sb))=(self.0[i],self.0[i+1]);
        Ok(if logarithmic { (sa.ln()+(x/a).ln()/(b/a).ln()*(sb/sa).ln()).exp() }
           else {sa+(x-a)/(b-a)*(sb-sa)})
    }
}

fn response(temperature:f64,b:f64,bounds:&[f64],intervals:usize,nu:impl Fn(f64)->Result<f64,String>)->Result<[f64;3],String> {
    if !temperature.is_finite() || temperature<=0. || !b.is_finite() || b<0. || intervals<2 || intervals%2!=0 ||
       bounds.len()<2 || bounds.iter().any(|x|!x.is_finite() || *x<=0.) || bounds.windows(2).any(|p|p[1]<=p[0]) {
        return Err("Invalid tensor integration domain.".into());
    }
    let omega=E*b/MASS;let mut sums=[0.;3];
    for pair in bounds.windows(2) {
        let h=(pair[1]-pair[0])/intervals as f64;
        for i in 0..=intervals {
            let energy=if i==intervals {pair[1]} else {pair[0]+i as f64*h};
            let frequency=nu(energy)?;
            if !frequency.is_finite() || frequency<=0. {return Err("Invalid momentum-transfer frequency.".into());}
            let f=2.*energy.sqrt()*(-energy/temperature).exp()/(PI.sqrt()*temperature.powf(1.5));
            let inverse=1./frequency;let hall_parameter=omega/frequency;
            let denominator=1.+hall_parameter*hall_parameter;
            let kernel=[inverse,inverse/denominator,inverse*hall_parameter/denominator];
            let weight=if i==0 || i==intervals {1.} else if i%2==0 {2.} else {4.};
            for j in 0..3 {sums[j]+=weight*h/3.*energy*f*kernel[j];}
        }
    }
    for v in &mut sums {*v*=2.*E*E/(3.*MASS*temperature);}
    if sums.iter().any(|v|!v.is_finite() || *v<0.) {return Err("Invalid tensor integral.".into());}
    Ok(sums)
}

#[cfg(test)]
fn current(s:[f64;3],field:[f64;3])->[f64;3] {
    [s[1]*field[0]-s[2]*field[1],s[2]*field[0]+s[1]*field[1],s[0]*field[2]]
}
fn main()->Result<(),String> {
    let args:Vec<_>=std::env::args().collect();
    if args.len()!=2 {return Err("Supply one momentum-transfer CSV path.".into());}
    let table=Table::parse(&std::fs::read_to_string(&args[1]).map_err(|e|e.to_string())?)?;
    let bounds:Vec<_>=table.0.iter().map(|p|p.0).collect();let density=10./(KB*500.);
    println!("temperature_ev,magnetic_t,log_interpolation,intervals,parallel_per_ne,pedersen_per_ne,hall_per_ne");
    for t in [0.5,1.,2.,5.,10.,20.] {for b in [0.,0.05,0.5] {for log in [false,true] {for n in [128,256,512] {
        let s=response(t,b,&bounds,n,|energy|Ok(density*table.at(energy,log)?*(2.*E*energy/MASS).sqrt()))?;
        println!("{t},{b},{},{n},{:.17e},{:.17e},{:.17e}",usize::from(log),s[0],s[1],s[2]);
    }}}}
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn table_domains_and_nodes() {
        let table=Table::parse("energy_ev,cross_section_m2\n1,4\n4,2\n").unwrap();
        assert_eq!(table.at(1.,true).unwrap(),4.);
        assert!((table.at(2.,true).unwrap()-8_f64.sqrt()).abs()<1e-14);
        assert_eq!(table.at(2.,false).unwrap(),10./3.);
        for x in [0.,0.5,5.,f64::NAN] {assert!(table.at(x,false).is_err());}
        for text in ["old,schema\n1,2", "energy_ev,cross_section_m2\n1,2", "energy_ev,cross_section_m2\n1,2\n1,3", "energy_ev,cross_section_m2\n2,2\n1,3", "energy_ev,cross_section_m2\n1,nan\n2,3"] {
            assert!(Table::parse(text).is_err());
        }
    }
    #[test] fn drude_ratios_and_density_scaling() {
        let frequency=1e9;let b=0.05;let omega=E*b/MASS;
        let s=response(1.,b,&[0.01,1.,10.,100.],2048,|_|Ok(frequency)).unwrap();
        assert!((s[1]/s[0]-frequency*frequency/(frequency*frequency+omega*omega)).abs()<1e-13);
        assert!((s[2]/s[1]-omega/frequency).abs()<1e-12);
        let zero=response(1.,0.,&[0.01,1.,10.,100.],2048,|_|Ok(frequency)).unwrap();
        assert_eq!(zero[0],zero[1]);assert_eq!(zero[2],0.);assert_eq!(s[0],zero[0]);
        let doubled=response(1.,0.,&[0.01,1.,10.,100.],2048,|_|Ok(2.*frequency)).unwrap();
        assert!((doubled[0]/zero[0]-0.5).abs()<1e-14);
    }
    #[test] fn zero_field_identity_with_energy_dependent_frequency() {
        for i in 1..=50 {
            let s=response(i as f64/10.,0.,&[0.05,0.1,0.2,1.,5.,15.],128,
                           |energy|Ok(1e9*energy.sqrt())).unwrap();
            assert_eq!(s[0],s[1]);assert_eq!(s[2],0.);
        }
    }
    #[test] fn hall_current_does_no_work() {
        let s=[7.,2.,5.];let field=[3.,-4.,2.];let j=current(s,field);
        let work:f64=j.iter().zip(field).map(|(j,e)|j*e).sum();
        assert_eq!(work,2.*25.+7.*4.);
        let blocked=current(s,[1.,-s[2]/s[1],0.]);
        assert_eq!(blocked[1],0.);assert_eq!(blocked[0],(s[1]*s[1]+s[2]*s[2])/s[1]);
        assert_eq!(current(s,[1.,0.,0.])[0],s[1]);
    }
    #[test] fn laboratory_power_has_a_mechanical_part() {
        let u=[2.,-3.,0.];let b=0.5;let field=[4.,5.,1.];
        let prime=[field[0]+u[1]*b,field[1]-u[0]*b,field[2]];
        let j=current([7.,2.,5.],prime);
        let lab:f64=j.iter().zip(field).map(|(j,e)|j*e).sum();
        let heat:f64=j.iter().zip(prime).map(|(j,e)|j*e).sum();
        let mechanical=u[0]*j[1]*b-u[1]*j[0]*b;
        assert_eq!(lab,heat+mechanical);
    }
    #[test] fn invalid_integration_domain_and_frequency() {
        assert!(response(0.,0.,&[1.,2.],2,|_|Ok(1.)).is_err());
        assert!(response(1.,-1.,&[1.,2.],2,|_|Ok(1.)).is_err());
        assert!(response(1.,0.,&[2.,1.],2,|_|Ok(1.)).is_err());
        assert!(response(1.,0.,&[1.,2.],3,|_|Ok(1.)).is_err());
        for frequency in [0.,-1.,f64::INFINITY] {assert!(response(1.,0.,&[1.,2.],2,|_|Ok(frequency)).is_err());}
    }
}
