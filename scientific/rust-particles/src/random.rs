/*! @license Random123
Copyright 2010-2012, D. E. Shaw Research.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

* Redistributions of source code must retain the above copyright
  notice, this list of conditions, and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright
  notice, this list of conditions, and the following disclaimer in the
  documentation and/or other materials provided with the distribution.

* Neither the name of D. E. Shaw Research nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
//! Philox4x32-10. The TypeScript reference retains the Random123 license.
fn fill(state: &mut [f64], output: &mut [f64]) -> Result<usize, ()> {
    if state.len() != 7
        || output.len() % 4 != 0
        || !state[..6]
            .iter()
            .all(|x| x.is_finite() && *x >= 0. && *x <= u32::MAX as f64 && x.fract() == 0.)
        || ![0., 1.].contains(&state[6])
    {
        return Err(());
    }
    let mut written = 0;
    for block in output.chunks_exact_mut(4) {
        if state[6] == 1. {
            break;
        }
        let [mut a, mut b, mut c, mut d] = [
            state[2] as u32,
            state[3] as u32,
            state[4] as u32,
            state[5] as u32,
        ];
        let (mut k0, mut k1) = (state[0] as u32, state[1] as u32);
        for _ in 0..10 {
            let p0 = 0xd2511f53_u64 * a as u64;
            let p1 = 0xcd9e8d57_u64 * c as u64;
            (a, b, c, d) = (
                (p1 >> 32) as u32 ^ b ^ k0,
                p1 as u32,
                (p0 >> 32) as u32 ^ d ^ k1,
                p0 as u32,
            );
            k0 = k0.wrapping_add(0x9e3779b9);
            k1 = k1.wrapping_add(0xbb67ae85);
        }
        for (out, word) in block.iter_mut().zip([a, b, c, d]) {
            *out = word as f64 / 4294967296.;
        }
        written += 4;
        let mut carry = true;
        for word in &mut state[2..6] {
            if !carry {
                break;
            }
            let (next, overflow) = (*word as u32).overflowing_add(1);
            *word = next as f64;
            carry = overflow;
        }
        if carry {
            state[6] = 1.;
        }
    }
    Ok(written)
}
/// # Safety
/// Supply aligned, valid, non-overlapping buffers of the declared lengths.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mass_random_fill(
    state: *mut f64,
    len: usize,
    out: *mut f64,
    out_len: usize,
) -> i32 {
    if state.is_null() || out.is_null() {
        return -1;
    }
    unsafe {
        fill(
            std::slice::from_raw_parts_mut(state, len),
            std::slice::from_raw_parts_mut(out, out_len),
        )
        .map(|n| n as i32)
        .unwrap_or(-1)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn known_answer_and_exhaustion() {
        let mut state = [0.; 7];
        let mut out = [0.; 4];
        assert_eq!(fill(&mut state, &mut out), Ok(4));
        assert_eq!(
            out.map(|x| (x * 4294967296.) as u32),
            [0x6627e8d5, 0xe169c58d, 0xbc57ac4c, 0x9b00dbd8]
        );
        state[2..6].fill(u32::MAX as f64);
        assert_eq!(fill(&mut state, &mut out), Ok(4));
        assert_eq!(fill(&mut state, &mut out), Ok(0));
        state[0] = f64::NAN;
        assert_eq!(fill(&mut state, &mut out), Err(()));
    }
}
