"""Read current render snapshots. Older heat fields need a new export."""
import json
from pathlib import Path


def read_run(path):
    run=json.loads(Path(path).read_text())
    if run.get('schemaVersion')!='rendered-beam-run-v2':
        raise ValueError('Older animation heat fields use the wrong backing mesh. Export the completed run again.')
    if not isinstance(run.get('frames'),list) or len(run['frames'])<2:
        raise ValueError('Supply at least two calculated frames.')
    return run
