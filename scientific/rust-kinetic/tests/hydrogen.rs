use plasma_kinetic::{hydrogen::{Maxwell,Transport},Particle,Rng};
const M: f64=1.6735575e-27;
#[test]
fn bruno_units_and_temperature_domain() {
    for (t,q1,q2) in [(300.0,2.5122435115282213e-19,2.689713614929979e-19),
        (11604.518,6.91258655e-20,8.48203328e-20)] {
        let q=Transport::at_temperature(t).unwrap();
        assert!((q.q11/q1-1.0).abs()<1e-8,"{}",q.q11);
        assert!((q.q22/q2-1.0).abs()<1e-8,"{}",q.q22);
    }
    for t in [49.999,50000.001,f64::NAN,f64::INFINITY] {assert!(Transport::at_temperature(t).is_err());}
    for t in [50.0,50000.0] {assert!(Maxwell::new(t,&[M,2.0*M]).is_ok());}
}
#[test]
fn independent_angular_and_speed_quadrature_recovers_both_transport_moments() {
    for t in [50.0,300.0,11604.518,50000.0] {
        let model=Maxwell::new(t,&[M,2.0*M]).unwrap();
        let n=100000;
        let mut angular=[0.0;2];
        // Integrate VSS density alpha/2*((1+cos chi)/2)^(alpha-1).
        for i in 0..n {
            let c=-1.0+2.0*(i as f64+0.5)/n as f64;
            let density=model.alpha()/2.0*((1.0+c)/2.0).powf(model.alpha()-1.0);
            angular[0]+=(1.0-c)*density*2.0/n as f64;
            angular[1]+=(1.0-c*c)*density*2.0/n as f64;
        }
        let radial: f64=(0..n).map(|i| {
            let x=10.0*(i as f64+0.5)/n as f64;
            2.0*x.powi(4)*(-x*x).exp()*10.0/n as f64
        }).sum();
        let mu=M*2.0/3.0;
        let base=model.pair_kernel(0,1)*(mu/(2.0*1.380649e-23*t)).sqrt()*radial;
        assert!((base*0.5*angular[0]/model.transport.q11-1.0).abs()<1e-8);
        assert!((base*(5.0/8.0)*angular[1]/model.transport.q22-1.0).abs()<1e-8);
    }
}
fn invariants(p:&[Particle])->([f64;3],f64) {
    let mut momentum=[0.0;3];let mut energy=0.0;
    for p in p {let mass=if p.species==0 {M} else {2.0*M};
        for k in 0..3 {momentum[k]+=mass*p.v[k];energy+=0.5*mass*p.v[k]*p.v[k];}}
    (momentum,energy)
}
#[test]
fn unequal_mass_collisions_conserve_and_unsafe_steps_are_atomic() {
    let model=Maxwell::new(11604.518,&[M,2.0*M]).unwrap();
    let mut p:Vec<_>=(0..100).map(|i|Particle{x:0.5,v:[(i as f64-50.0)*400.0,700.0,-300.0],species:i%2}).collect();
    let before=invariants(&p);let original=p.clone();let mut rng=Rng::new(42);
    assert!(model.collide(&mut p,1.0,1,1e19,1.0,&mut rng).is_err());
    assert!(p.iter().zip(original).all(|(a,b)|a.v==b.v));
    let mut accepted=0;
    for _ in 0..1000 {accepted+=model.collide(&mut p,1.0,1,1e19,1e-8,&mut rng).unwrap().accepted;}
    assert!(accepted>100);
    let after=invariants(&p);
    for k in 0..3 {assert!((before.0[k]-after.0[k]).abs()<1e-34);}
    assert!((before.1/after.1-1.0).abs()<1e-12);
}
#[test]
fn zero_relative_speed_is_finite_and_invalid_domains_are_rejected() {
    let model=Maxwell::new(300.0,&[M]).unwrap();
    let mut p=vec![Particle{x:0.5,v:[5.0;3],species:0};100];
    let mut rng=Rng::new(5);let mut accepted=0;
    for _ in 0..100 {accepted+=model.collide(&mut p,1.0,1,1e19,1e-8,&mut rng).unwrap().accepted;}
    assert!(accepted>0);assert!(p.iter().all(|p|p.v==[5.0;3]));
    assert!(model.collide(&mut p,1.0,0,1.0,1.0,&mut rng).is_err());
    assert!(Maxwell::new(300.0,&[0.0]).is_err());
}
#[test]
fn maxwell_pair_frequency_matches_kernel_and_timestep_refinement() {
    let model=Maxwell::new(300.0,[M,2.0*M]).unwrap();
    let weight=0.2/model.pair_kernel(0,1);
    for (steps,dt) in [(100000,0.1),(200000,0.05)] {
        let mut p=vec![Particle{x:0.5,v:[200.0,0.0,0.0],species:0},
            Particle{x:0.5,v:[-100.0,300.0,0.0],species:1}];
        let mut accepted=0;let mut rng=Rng::new(123);
        for _ in 0..steps {
            accepted+=model.collide(&mut p,1.0,1,weight,dt,&mut rng).unwrap().accepted;
        }
        assert!((accepted as f64-2000.0).abs()<180.0,"{accepted}");
    }
}
