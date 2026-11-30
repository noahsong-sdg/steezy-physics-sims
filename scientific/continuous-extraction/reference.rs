//! Prescribed neutral radial transport with explicit feed and two outlets.
const K:f64=1.380649e-23;
const U:f64=1.66053906892e-27;

fn bernoulli(z:f64)->f64 {
    if z.abs()<1e-5 {1.0-z/2.0+z*z/12.0-z.powi(4)/720.0}
    else {z/z.exp_m1()}
}

#[derive(Clone,Copy)]
struct Config {cells:usize,steps:usize,tau:f64,duration:f64,omega:f64,
    masses:[f64;2],feed:f64,initial:f64,extraction:bool}

struct ResultRow {remaining:[f64;2],product:[f64;2],tails:[f64;2],
    product_rate:[f64;2],balance:f64}

pub(crate) fn radial_step(inventory:&[f64],beta:f64,diffusion:f64,dt:f64,source:f64,sink:f64)->Result<Vec<f64>,String> {
    radial_boundary_step(inventory,beta,diffusion,dt,source,sink,0.0,0.0)
}

pub(crate) fn radial_boundary_step(inventory:&[f64],beta:f64,diffusion:f64,dt:f64,source:f64,sink:f64,
    boundary_source:f64,boundary_sink:f64)->Result<Vec<f64>,String> {
    radial_sink_step(inventory,beta,diffusion,dt,source,&vec![sink;inventory.len()],boundary_source,boundary_sink)
}

pub(crate) fn radial_sink_step(inventory:&[f64],beta:f64,diffusion:f64,dt:f64,source:f64,sinks:&[f64],
    boundary_source:f64,boundary_sink:f64)->Result<Vec<f64>,String> {
    if inventory.len()<2 || sinks.len()!=inventory.len() || sinks.iter().any(|v|!v.is_finite()||*v<0.) {
        return Err("Supply a finite nonnegative removal rate for each of at least two cells.".into());
    }
    if [boundary_source,boundary_sink].iter().any(|x|!x.is_finite()||*x<0.0) {
        return Err("Boundary source and sink must be finite and nonnegative.".into());
    }
    let n=inventory.len();
    let z=beta/n as f64;
    let b=bernoulli(z);
    let mut outward=vec![0.0;n];let mut inward=vec![0.0;n];
    for i in 0..n-1 {
        let scale=dt*diffusion*(i+1) as f64*n as f64;
        outward[i]=scale*(b+z);inward[i+1]=scale*b;
    }
    let mut next=vec![0.0;n];
    let mut diagonal=vec![0.0;n];let mut rhs=vec![0.0;n];
    // Positive elimination remainders avoid cancellation in stiff diffusion.
    let mut retained=1.0;
    for i in 0..n {
        let remainder=1.0+dt*sinks[i]+inward[i]*retained+if i==n-1 {dt*boundary_sink}else{0.0};
        let pivot=remainder+outward[i];
        diagonal[i]=pivot;
        rhs[i]=inventory[i]+dt*source/n as f64+if i==n-1 {dt*boundary_source}else{0.0}
            +if i>0 {outward[i-1]*rhs[i-1]/diagonal[i-1]}else{0.0};
        retained=remainder/pivot;
    }
    next[n-1]=rhs[n-1]/diagonal[n-1];
    for i in (0..n-1).rev() {
        next[i]=(rhs[i]+inward[i+1]*next[i+1])/diagonal[i];
    }
    if next.iter().any(|v|!v.is_finite()||*v<0.0) {
        return Err("Inventory is outside the finite nonnegative domain.".into());
    }
    Ok(next)
}

fn species(c:Config,mass:f64,fraction:f64)->Result<(f64,f64,f64,f64),String> {
    let n=c.cells;
    let dt=c.duration/c.steps as f64;
    let beta=mass*U*c.omega*c.omega*0.12_f64.powi(2)/(2.0*K*500.0);
    let diffusion=4.0*0.02/0.12_f64.powi(2);
    let sink=if c.extraction {1.0/c.tau}else{0.0};
    let mut inventory=vec![c.initial*fraction/n as f64;n];
    let (mut product,mut tails)=(0.0,0.0);
    for _ in 0..c.steps {
        inventory=radial_step(&inventory,beta,diffusion,dt,c.feed*fraction,sink)?;
        product+=dt*sink*inventory[..n/2].iter().sum::<f64>();
        tails+=dt*sink*inventory[n/2..].iter().sum::<f64>();
    }
    Ok((inventory.iter().sum(),product,tails,
        sink*inventory[..n/2].iter().sum::<f64>()))
}

fn run(c:Config)->Result<ResultRow,String> {
    if c.cells<2||c.cells%2!=0||c.steps==0||!c.tau.is_finite()||c.tau<=0.0
        ||!c.duration.is_finite()||c.duration<=0.0||!c.omega.is_finite()
        ||[c.feed,c.initial].iter().any(|v|!v.is_finite()||*v<0.0)
        ||c.masses.iter().any(|v|!v.is_finite()||*v<=0.0) {
        return Err("Invalid reference configuration.".into());
    }
    let mut r=ResultRow {remaining:[0.0;2],product:[0.0;2],tails:[0.0;2],
        product_rate:[0.0;2],balance:0.0};
    for (i,x) in [0.0759,1.0-0.0759].iter().enumerate() {
        let (remaining,product,tails,rate)=species(c,c.masses[i],*x)?;
        r.remaining[i]=remaining;r.product[i]=product;r.tails[i]=tails;r.product_rate[i]=rate;
        let available=(c.initial+c.feed*c.duration)*x;
        let residual=remaining+product+tails-available;
        let error=if available>0.0 {residual.abs()/available}else{residual.abs()};
        r.balance=r.balance.max(error);
    }
    Ok(r)
}

fn config(cells:usize,steps:usize,tau:f64)->Config {
    Config {cells,steps,tau,duration:5.0*tau,omega:8500.0,masses:[6.0,7.0],
        feed:1.0/tau,initial:1.0,extraction:true}
}
fn ratio(a:f64,b:f64)->f64 {a/b}
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This declared reference takes no arguments.".into());}
    println!("tau_s,cells,steps,remaining_light,remaining_heavy,product_light,product_heavy,tails_light,tails_heavy,product_rate_light,product_rate_heavy,instant_purity,integrated_purity,light_recovery,balance");
    for tau in [0.05,0.5,5.0] {for cells in [32,64,128] {for steps in [512,1024,2048] {
        let c=config(cells,steps,tau);let r=run(c)?;
        println!("{tau},{cells},{steps},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e},{:.15e}",
            r.remaining[0],r.remaining[1],r.product[0],r.product[1],r.tails[0],r.tails[1],
            r.product_rate[0],r.product_rate[1],ratio(r.product_rate[0],r.product_rate.iter().sum()),
            ratio(r.product[0],r.product.iter().sum()),r.product[0]/((c.initial+c.feed*c.duration)*0.0759),r.balance);
    }}}
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn no_separation_preserves_outlet_composition() {
        for equal_mass in [false,true] {
            let mut c=config(32,256,0.5);
            if equal_mass {c.masses=[6.0,6.0];}else{c.omega=0.0;}
            let r=run(c).unwrap();
            for pair in [r.product,r.tails,r.product_rate] {
                assert!((pair[0]/pair.iter().sum::<f64>()-0.0759).abs()<1e-12);
            }
            assert!(r.balance<1e-10);
        }
    }
    #[test] fn closed_and_feed_only_inventories_are_conserved() {
        for feed in [0.0,2.0] {
            let mut c=config(32,128,0.5);c.feed=feed;c.extraction=false;
            let r=run(c).unwrap();
            assert_eq!(r.product,[0.0;2]);assert_eq!(r.tails,[0.0;2]);
            assert!((r.remaining.iter().sum::<f64>()-(1.0+feed*c.duration)).abs()<1e-10);
            assert!(r.balance<1e-10);
        }
    }
    #[test] fn uniform_sink_matches_implicit_total_inventory() {
        for initial in [0.0,1.0] {for feed in [0.0,2.0] {
            let mut c=config(32,512,0.5);c.initial=initial;c.feed=feed;
            let r=run(c).unwrap();let equilibrium=c.feed*c.tau;
            let exact=equilibrium+(initial-equilibrium)*(1.0+c.duration/(c.steps as f64*c.tau)).powi(-(c.steps as i32));
            assert!((r.remaining.iter().sum::<f64>()-exact).abs()<1e-11);
            assert!(r.balance<1e-10);
        }}
    }
    #[test] fn reversing_rotation_preserves_radial_extraction() {
        let positive=run(config(32,256,0.5)).unwrap();
        let mut c=config(32,256,0.5);c.omega = -c.omega;
        let negative=run(c).unwrap();
        assert_eq!(positive.product,negative.product);
        assert_eq!(positive.tails,negative.tails);
    }
    #[test] fn invalid_domain_is_rejected() {
        let mut c=config(31,512,0.5);assert!(run(c).is_err());
        c.cells=32;c.tau=0.0;assert!(run(c).is_err());
    }
}
