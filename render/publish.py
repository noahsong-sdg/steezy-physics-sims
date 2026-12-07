"""Finish raw hero renders and install them as the site's apparatus images.

  python render/publish.py centrifuge beam-target

Reads output/hero/<model>-hero.png and -detail.png (from render/hero.py), writes web-assets/renders/<model>.png,
<model>.webp and <model>-detail.webp, and moves gallery hotspots in the manifest to the new camera when
render/hero.py wrote output/hero/<model>-hero.hotspots.json.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from post import finish  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW, SITE = ROOT / 'output' / 'hero', ROOT / 'web-assets' / 'renders'

for model in sys.argv[1:] or ['centrifuge', 'beam-target']:
    finish(RAW / f'{model}-hero.png', SITE / f'{model}.png', SITE / f'{model}.webp')
    finish(RAW / f'{model}-detail.png', RAW / f'{model}-detail-finished.png', SITE / f'{model}-detail.webp')
    spots = RAW / f'{model}-hero.hotspots.json'
    manifest_path = SITE / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    asset = manifest['assets'].get(model)
    if asset and spots.exists():
        moved = {s['id']: s for s in json.loads(spots.read_text())}
        for hotspot in asset['hotspots']:
            if hotspot['id'] in moved:
                hotspot['xPct'], hotspot['yPct'] = moved[hotspot['id']]['xPct'], moved[hotspot['id']]['yPct']
        asset['renderSource'] = 'cad/ + render/hero.py (Cycles, AgX High Contrast) + render/post.py'
        manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    print('published', model)
