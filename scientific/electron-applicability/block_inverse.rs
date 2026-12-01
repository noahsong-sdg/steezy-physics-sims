//! Inverse actions for local two-variable Jacobian blocks.
pub fn inverse(blocks: &[[[f64; 2]; 2]]) -> Result<Vec<[[f64; 2]; 2]>, String> {
    if blocks.is_empty() || blocks.iter().flatten().flatten().any(|v| !v.is_finite()) {
        return Err("Invalid preconditioner blocks".into());
    }
    blocks
        .iter()
        .map(|b| {
            let determinant = b[0][0] * b[1][1] - b[0][1] * b[1][0];
            if determinant == 0. || !determinant.is_finite() {
                return Err("Singular or nonfinite preconditioner block".into());
            }
            let result = [
                [b[1][1] / determinant, -b[0][1] / determinant],
                [-b[1][0] / determinant, b[0][0] / determinant],
            ];
            if result.iter().flatten().any(|v| !v.is_finite()) {
                return Err("Nonfinite inverse block".into());
            }
            Ok(result)
        })
        .collect()
}

pub fn apply(blocks: &[[[f64; 2]; 2]], v: &[f64]) -> Result<Vec<f64>, String> {
    if blocks.is_empty() || v.len() != 2 * blocks.len() || v.iter().any(|x| !x.is_finite()) {
        return Err("Vector does not match finite block domain".into());
    }
    let result: Vec<_> = blocks
        .iter()
        .zip(v.chunks_exact(2))
        .flat_map(|(b, x)| {
            [
                b[0][0] * x[0] + b[0][1] * x[1],
                b[1][0] * x[0] + b[1][1] * x[1],
            ]
        })
        .collect();
    if result.iter().any(|x| !x.is_finite()) {
        return Err("Nonfinite inverse action".into());
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn independent_blocks_recover_vector() {
        let blocks = [[[4., 1.], [2., 3.]], [[0., 2.], [3., -1.]]];
        let x = [1., -2., 3., 4.];
        let rhs = apply(&blocks, &x).unwrap();
        let recovered = apply(&inverse(&blocks).unwrap(), &rhs).unwrap();
        for (a, b) in recovered.iter().zip(x) {
            assert!((a - b).abs() < 1e-14);
        }
    }
    #[test]
    fn invalid_inverse_and_vector_domains_are_rejected() {
        assert!(inverse(&[]).is_err());
        assert!(inverse(&[[[1., 2.], [2., 4.]]]).is_err());
        assert!(inverse(&[[[f64::NAN, 0.], [0., 1.]]]).is_err());
        assert!(apply(&[[[1., 0.], [0., 1.]]], &[1.]).is_err());
        assert!(apply(&[[[1., 0.], [0., 1.]]], &[f64::INFINITY, 0.]).is_err());
    }
}
