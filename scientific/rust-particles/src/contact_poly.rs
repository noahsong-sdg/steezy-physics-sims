//! Degree-at-most-twelve wall polynomials and allocation-free root isolation.
#[derive(Clone, Copy)]
pub(super) struct Poly {
    pub a: [f64; 13],
    pub len: usize,
}
impl Poly {
    pub fn new(v: &[f64]) -> Self {
        let mut p = Self {
            a: [0.; 13],
            len: v.len(),
        };
        p.a[..v.len()].copy_from_slice(v);
        p
    }
    pub fn add(self, b: Self) -> Self {
        let mut p = Self::new(&[]);
        p.len = self.len.max(b.len);
        for i in 0..p.len {
            p.a[i] = self.a[i] + b.a[i];
        }
        p
    }
    pub fn scale(mut self, s: f64) -> Self {
        for x in &mut self.a[..self.len] {
            *x *= s;
        }
        self
    }
    pub fn shift(self) -> Self {
        let mut p = Self::new(&[]);
        p.len = self.len + 1;
        p.a[1..p.len].copy_from_slice(&self.a[..self.len]);
        p
    }
    pub fn mul(self, b: Self) -> Self {
        let mut p = Self::new(&[]);
        p.len = self.len + b.len - 1;
        for i in 0..self.len {
            for j in 0..b.len {
                p.a[i + j] += self.a[i] * b.a[j];
            }
        }
        p
    }
    pub fn derivative(self) -> Self {
        let mut p = Self::new(&[]);
        p.len = self.len.saturating_sub(1);
        for i in 0..p.len {
            p.a[i] = self.a[i + 1] * (i + 1) as f64;
        }
        p
    }
    pub fn value(self, t: f64) -> f64 {
        self.a[..self.len].iter().rev().fold(0., |s, x| s * t + x)
    }
    fn error(self, t: f64) -> f64 {
        64. * f64::EPSILON
            * self.a[..self.len]
                .iter()
                .rev()
                .fold(0., |s, x| s * t.abs() + x.abs())
    }
}
// With m critical candidates, at most m+2 cut roots and m+1 crossings are emitted.
// C(1)=1; C(d)=2*C(d-1)+3. Thus C(12)=8189, including roundoff candidates.
fn capacity(degree: usize) -> usize {
    (1usize << (degree + 1)) - 3
}
pub(super) fn roots(mut p: Poly, out: &mut [f64], scratch: &mut [f64]) -> Result<usize, u32> {
    while p.len > 1 && p.a[p.len - 1] == 0. {
        p.len -= 1;
    }
    if !p.a[..p.len].iter().all(|x| x.is_finite()) {
        return Err(2);
    }
    let scale = p.a[..p.len].iter().fold(0_f64, |s, x| s.max(x.abs()));
    if scale == 0. {
        out[0] = 0.;
        return Ok(1);
    }
    for x in &mut p.a[..p.len] {
        *x /= scale;
    }
    if p.len == 1 {
        return Ok(0);
    }
    if p.len == 2 {
        let r = -p.a[0] / p.a[1];
        if (0. ..=1.).contains(&r) {
            out[0] = r;
            return Ok(1);
        }
        return Ok(0);
    }
    let needed = capacity(p.len - 2);
    if scratch.len() < needed || out.len() < capacity(p.len - 1) {
        return Err(2);
    }
    let (critical, rest) = scratch.split_at_mut(needed);
    let n = roots(p.derivative(), critical, rest)?;
    let mut k = 0;
    for i in 0..n {
        if critical[i] > 0. && critical[i] < 1. {
            critical[k] = critical[i];
            k += 1;
        }
    }
    let mut count = 0;
    for i in 0..k + 2 {
        let t = if i == 0 {
            0.
        } else if i == k + 1 {
            1.
        } else {
            critical[i - 1]
        };
        if p.value(t).abs() <= p.error(t) {
            out[count] = t;
            count += 1;
        }
    }
    for i in 0..k + 1 {
        let mut low = if i == 0 { 0. } else { critical[i - 1] };
        let mut high = if i == k { 1. } else { critical[i] };
        let mut left = p.value(low);
        let right = p.value(high);
        if left == 0. || right == 0. || left.signum() == right.signum() {
            continue;
        }
        for _ in 0..128 {
            let middle = (low + high) / 2.;
            if middle == low || middle == high {
                break;
            }
            let value = p.value(middle);
            if value == 0. {
                low = middle;
                high = middle;
                break;
            }
            if value.signum() == left.signum() {
                low = middle;
                left = value;
            } else {
                high = middle;
            }
        }
        out[count] = (low + high) / 2.;
        count += 1;
    }
    out[..count].sort_unstable_by(f64::total_cmp);
    let mut unique = 0;
    for i in 0..count {
        if unique == 0 || out[i] != out[unique - 1] {
            out[unique] = out[i];
            unique += 1;
        }
    }
    Ok(unique)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roots_include_tangencies_and_resolved_close_crossings() {
        let mut out = [0.; 8192];
        let mut scratch = [0.; 8192];
        let n = roots(Poly::new(&[0.0625, -0.5, 1.]), &mut out, &mut scratch).unwrap();
        assert_eq!(&out[..n], &[0.25]);
        let n = roots(
            Poly::new(&[0.09 + 0.3e-6, -0.6 - 1e-6, 1.]),
            &mut out,
            &mut scratch,
        )
        .unwrap();
        assert_eq!(n, 2);
        assert!((out[0] - 0.3).abs() < 1e-9);
        assert!((out[1] - 0.300001).abs() < 1e-9);
        assert_eq!(capacity(12), 8189);
        assert_eq!((1..12).map(capacity).sum::<usize>(), 8155);
    }
}
