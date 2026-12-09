"""Film finish for hero stills: bloom on highlights, vignette, luminance grain.

  python render/post.py raw.png out.png [out.webp]

Same finish as the SMES hero stills, so the sites share one look.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter


def finish(src, dst, webp=None, bloom=.35, vignette=.55, grain=.014):
    im = Image.open(src).convert('RGB')
    x = np.asarray(im).astype(np.float32) / 255
    hi = np.clip(x - .6, 0, None) / .4
    glow = Image.fromarray((hi * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(im.width / 90))
    x = x + bloom * np.asarray(glow).astype(np.float32) / 255
    h, w = x.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    x *= np.clip(1.15 - vignette * r ** 2, 0, 1)[..., None]
    noise = np.random.default_rng(0).normal(0, grain, (h, w))[..., None]
    x = np.clip(x + noise * (.3 + .7 * np.sqrt(np.clip(x.mean(-1, keepdims=True), 0, 1))), 0, 1)
    out = Image.fromarray((x * 255).astype(np.uint8))
    out.save(dst, optimize=True)
    if webp:
        out.save(webp, quality=90, method=6)


if __name__ == '__main__':
    finish(*sys.argv[1:4])
