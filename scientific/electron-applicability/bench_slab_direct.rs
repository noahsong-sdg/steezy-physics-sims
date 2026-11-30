#[allow(dead_code)]
#[path = "two_level_transfer.rs"]
mod matrix;
#[allow(dead_code)]
mod slab_direct;
use std::{hint::black_box, time::Instant};
fn run(mode: &str, d: &[f64], s: &[f64]) -> (Vec<f64>, f64) {
    if mode == "direct" {
        slab_direct::field(d, s, 16, 64).unwrap()
    } else {
        let (m, l, r) = matrix::operator(d, 16, 64).unwrap();
        (
            m.iter()
                .map(|row| row.iter().zip(s).map(|(a, b)| a * b).sum())
                .collect(),
            l.iter().zip(r).zip(s).map(|((a, b), s)| (a + b) * s).sum(),
        )
    }
}
fn main() {
    let args: Vec<_> = std::env::args().collect();
    let n: usize = args[1].parse().unwrap();
    assert!([32, 128, 512].contains(&n));
    let d: Vec<_> = (0..n).map(|i| 1000. * (i + 1) as f64 / n as f64).collect();
    let s: Vec<_> = (0..n).map(|i| 0.001 + (i as f64).sin().powi(2)).collect();
    if args.len() == 3 {
        assert!(["direct", "matrix"].contains(&args[2].as_str()));
        let out = run(&args[2], &d, &s);
        let checksum = out.0.iter().sum::<f64>() + out.1;
        assert!(checksum.is_finite());
        println!("{checksum:.17e}");
        return;
    }
    let a = run("matrix", &d, &s);
    let b = run("direct", &d, &s);
    let error =
        a.0.iter()
            .zip(&b.0)
            .map(|(x, y)| (x - y).abs())
            .fold((a.1 - b.1).abs(), f64::max);
    assert!(error < 2e-13);
    println!("error,{n},{error:.17e}");
    for sample in 0..7 {
        for mode in if sample % 2 == 0 {
            ["matrix", "direct"]
        } else {
            ["direct", "matrix"]
        } {
            let start = Instant::now();
            black_box(run(mode, black_box(&d), black_box(&s)));
            println!(
                "time,{n},{sample},{mode},{:.9}",
                start.elapsed().as_secs_f64()
            );
        }
    }
}
