"""Post-hoc interval comparison of two measured isotope enrichments."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def ordinate(pixel, zero, top, maximum):
    if top >= zero or maximum <= 0:
        raise ValueError('Supply increasing ordinate anchors.')
    return maximum*(zero-pixel)/(zero-top)


def interval(row, allowance=2):
    lo, hi = row['barPixels']
    if not 0 <= allowance or not lo <= row['centerPixel'] <= hi:
        raise ValueError('Supply ordered error-bar endpoints.')
    args = row['zeroPixel'], row['topPixel'], row['maximum']
    supplied = [ordinate(hi, *args), ordinate(lo, *args)]
    extraction = [ordinate(hi+allowance, *args), ordinate(lo-allowance, *args)]
    if extraction[0] <= 0:
        raise ValueError('The enrichment interval must remain positive.')
    return dict(center=ordinate(row['centerPixel'], *args), suppliedBar=supplied, extractionExpanded=extraction)


def compare(light, heavy):
    a, b = interval(light), interval(heavy)
    squared = [v*v for v in a['extractionExpanded']]
    return dict(mg25=a, mg26=b, massScalingPrediction=squared,
        intervalOverlap=max(squared[0], b['extractionExpanded'][0]) <= min(squared[1], b['extractionExpanded'][1]),
        qualified=False, heldOut=False, appIntegrationAllowed=False,
        scope='Conditional exponent mass scaling only; no fitted absolute temperature, product rate, confidence level, or physical admission.')


if __name__ == '__main__':
    import sys
    folder = Path(sys.argv[1]).resolve()
    source = folder/'sources/srl.pdf'
    # Coordinates refer to the retained 1600-pixel rendering of PDF page 41.
    rows = dict(mg25=dict(zeroPixel=577, topPixel=183, maximum=5, centerPixel=406, barPixels=[361,454]),
                mg26=dict(zeroPixel=1198, topPixel=795, maximum=10, centerPixel=992, barPixels=[943,1038]))
    result = compare(rows['mg25'], rows['mg26'])
    result.update(pixelInputs=rows, sourceURL='https://www.osti.gov/servlets/purl/345051', pdfPage=41,
        suppliedErrorMeaning='Unestablished; no Gaussian or confidence interpretation.',
        radiusMatching='Plotted radius bars overlap near 2.7 cm; exact common sampling support is unresolved.',
        sha256={str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in
            (Path(__file__), source, ROOT/'docs/requirements/studies/S-01-SRL-COMPARISON.md',
             folder/'sources/srl-page-41.png')})
    with (folder/'srl-comparison.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(result['intervalOverlap'], result['massScalingPrediction'])
