"""Apply explicit split controls to a retained FW-CADIS importance pilot."""
import argparse
import json
from pathlib import Path
import shutil
import openmc
from official_fng import sha


def sampling_controls(settings, windows, max_history_splits=12):
    """Use native weight-preserving controls; do not discard heavy particles."""
    if isinstance(max_history_splits, bool) or not isinstance(max_history_splits, int) or max_history_splits < 1:
        raise ValueError('Supply a positive integer split-counter limit.')
    settings.weight_windows_file = None
    settings.weight_windows = windows
    settings.max_history_splits = max_history_splits
    for window in settings.weight_windows:
        window.max_lower_bound_ratio = 10.
        window.max_split = 2


def prepare(source, importance, output, particles=2500, seed=2001, max_history_splits=12):
    source, importance, output = map(lambda p: Path(p).resolve(), [source, importance, output])
    if output.exists():
        raise FileExistsError(output)
    original = json.loads((source/'official-model.json').read_text())
    for path, digest in original['inputSHA256'].items():
        if sha(path) != digest:
            raise ValueError('Stale benchmark input: '+path)
    for name, digest in original['xmlSHA256'].items():
        if sha(source/name) != digest:
            raise ValueError('Stale benchmark XML: '+name)
    pilot = json.loads((importance/'pilot.json').read_text())
    windows_path = importance/'weight_windows.h5'
    if pilot['status'] != 'complete' or sha(windows_path) != pilot['weightWindowsSHA256']:
        raise ValueError('Incomplete or stale importance windows.')
    for path, digest in pilot['inputSHA256'].items():
        if sha(path) != digest:
            raise ValueError('Stale importance input: '+path)
    settings = openmc.Settings.from_xml(source/'settings.xml')
    windows = openmc.WeightWindowsList.from_hdf5(windows_path)
    sampling_controls(settings, windows, max_history_splits)
    settings.particles = particles
    settings.seed = seed
    output.mkdir(parents=True)
    for name in ['geometry.xml', 'materials.xml', 'tallies.xml']:
        shutil.copy2(source/name, output/name)
    settings.export_to_xml(output/'settings.xml')
    original.update(histories=settings.batches*particles, seed=seed, varianceReductionOnly=True,
                    splitControls=dict(maxHistorySplits=max_history_splits, maxSplit=2, maxLowerBoundRatio=10.),
                    qualified=False)
    original['changes'].append('Detector-flux FW-CADIS windows with native dynamic adjustment and split controls; original CE source, geometry, materials and tallies retained')
    inputs = [source/'official-model.json', importance/'pilot.json', windows_path, Path(__file__).resolve()]
    original['inputSHA256'].update({str(p):sha(p) for p in inputs})
    original['xmlSHA256'] = {p.name:sha(p) for p in output.glob('*.xml')}
    (output/'official-model.json').write_text(json.dumps(original, indent=2)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for name in ['source', 'importance', 'output']:
        parser.add_argument(name)
    parser.add_argument('--particles', type=int, default=2500)
    parser.add_argument('--seed', type=int, default=2001)
    parser.add_argument('--max-history-splits', type=int, default=12)
    args = parser.parse_args()
    prepare(args.source, args.importance, args.output, args.particles, args.seed, args.max_history_splits)
