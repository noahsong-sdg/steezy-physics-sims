#[allow(dead_code)]
#[path = "slab_directional.rs"]
mod directional;
#[allow(dead_code)]
#[path = "slab_tangent.rs"]
mod full;

fn main() {
    let args: Vec<_> = std::env::args().collect();
    assert_eq!(args.len(), 3);
    let n: usize = args[2].parse().unwrap();
    assert!([128, 512, 2048].contains(&n));
    assert!(["full", "directional", "preflight"].contains(&args[1].as_str()));
    let d: Vec<_> = (0..n)
        .map(|i| 2000. * (i + 1) as f64 / (n * (n + 1)) as f64)
        .collect();
    let s: Vec<_> = (0..n).map(|i| 0.2 + (i as f64).sin().powi(2)).collect();
    let dd: Vec<_> = d.iter().map(|v| [0.3 * v, -0.2 * v]).collect();
    let ds: Vec<_> = s.iter().map(|v| [-0.4 * v, 0.1 * v]).collect();
    let z: Vec<_> = (0..2 * n).map(|j| (0.7 * (j as f64 + 0.5)).sin()).collect();
    let project = |v: &Vec<[f64; 2]>| -> Vec<f64> {
        (0..n)
            .map(|i| v[i][0] * z[2 * i] + v[i][1] * z[2 * i + 1])
            .collect()
    };
    let full_result = || {
        let f = full::field(&d, &s, &dd, &ds, 16, 64).unwrap();
        let df = f
            .derivative
            .iter()
            .map(|row| row.iter().zip(&z).map(|(a, b)| a * b).sum())
            .collect();
        let flux = f
            .escaped_derivative
            .iter()
            .zip(&z)
            .map(|(a, b)| a * b)
            .sum();
        (f.mean, df, f.escaped, flux)
    };
    let directional_result = || {
        let f = directional::field(&d, &s, &project(&dd), &project(&ds), 16, 64).unwrap();
        (f.mean, f.derivative, f.escaped, f.escaped_derivative)
    };
    let result = match args[1].as_str() {
        "full" => full_result(),
        "directional" => directional_result(),
        _ => {
            let a = full_result();
            let b = directional_result();
            let maximum = |x: &Vec<f64>, y: &Vec<f64>| {
                x.iter()
                    .zip(y)
                    .map(|(a, b)| (a - b).abs())
                    .fold(0., f64::max)
            };
            let nominal = maximum(&a.0, &b.0).max((a.2 - b.2).abs());
            let derivative = maximum(&a.1, &b.1).max((a.3 - b.3).abs());
            println!("{nominal:.17e},{derivative:.17e}");
            assert!(nominal <= 2e-14 && derivative <= 2e-12);
            b
        }
    };
    let checksum = |v: &Vec<f64>| {
        v.iter()
            .enumerate()
            .map(|(i, x)| x * (i + 1) as f64 / (n * n) as f64)
            .sum::<f64>()
    };
    println!(
        "{:.17e},{:.17e},{:.17e},{:.17e}",
        checksum(&result.0),
        checksum(&result.1),
        result.2,
        result.3
    );
}
