//! Equal-mass neutral pair campaign. No collision selection or time evolution.
#[path="neutral_collision_law.rs"]
#[allow(dead_code)]
mod law;
fn main()->Result<(),String> {
    if std::env::args().len()!=1 {return Err("This campaign takes no arguments.".into());}
    let pairs=[([0.0;3],[0.0;3]),([10.0,-20.0,30.0],[10.0,-20.0,30.0]),
        ([100.0,0.0,0.0],[-100.0,0.0,0.0]),([0.0,100.0,0.0],[0.0,-100.0,0.0]),
        ([100.0,-20.0,30.0],[-40.0,50.0,-60.0]),([100.0,1e-12,0.0],[0.0;3])];
    println!("case_id,alpha,u,w,v1x,v1y,v1z,v2x,v2y,v2z,out1x,out1y,out1z,out2x,out2y,out2z");
    for (id,(v1,v2)) in pairs.into_iter().enumerate() {
        for alpha in [1.0,1.5,2.0] {for u in [0.0,0.5,1.0] {for w in [0.0,0.25,0.5,0.75] {
            let (x,y)=law::scatter(v1,v2,alpha,u,w)?;
            print!("{id},{alpha},{u},{w}");
            for value in v1.into_iter().chain(v2).chain(x).chain(y) {print!(",{value:.15e}");}
            println!();
        }}}
    }
    Ok(())
}
