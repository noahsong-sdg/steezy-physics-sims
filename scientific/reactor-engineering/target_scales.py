"""Post-hoc dimensional and material-consistency checks, not property validation."""
import json
from pathlib import Path
import sys
from math import pi, sqrt
from combined_delivered import ROOT, sha

KB = 1.380649e-23
MASS_U = 1.66053906892e-27
FORMULA_MASS_U = 7.0160034366+3.0160492779
SOURCES = ['https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=Li',
           'https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=H',
           'https://www.physics.nist.gov/cuu/pdf/wall_2022.pdf',
           'https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir85-3133.pdf#page=76']


def scales(source):
    cfg, beam = source['config'], source['source']
    radius = sqrt(beam['beamAreaM2']/pi)
    diffusivity = cfg['backingConductivityWMK']/cfg['backingHeatCapacityJm3K']
    depth = cfg['backingThicknessM']
    density = beam['materialColumnM2']/cfg['filmThicknessM']
    rho = density*FORMULA_MASS_U*MASS_U
    classical = 6*density*KB
    return dict(beamRadiusM=radius, diffusivityM2S=diffusivity,
        depthTimeS=depth**2/diffusivity, radialTimeS=radius**2/diffusivity,
        radialFourierAt10S=diffusivity*10/radius**2,
        contactResistanceM2KPerW=1e-4, contactToBackingResistanceRatio=cfg['backingConductivityWMK']*1e-4/depth,
        formulaDensityPerM3=density, impliedPureLiTDensityKgM3=rho,
        impliedSpecificCapacityJKgK=cfg['filmHeatCapacityJm3K']/rho,
        classicalVolumetricCapacityJm3K=classical,
        capacityToClassicalRatio=cfg['filmHeatCapacityJm3K']/classical)


def run(output):
    output = Path(output)
    if output.exists():
        raise FileExistsError(output)
    result = dict(qualified=False, appIntegrationAllowed=False, backings=[],
        sources=SOURCES, atomicMassKg=MASS_U, formulaMassU=FORMULA_MASS_U, boltzmannJK=KB,
        scope='Post-hoc arithmetic diagnostic; harmonic equipartition is not a measured LiT law or a universal bound.',
        sha256={str(Path(__file__).resolve()): sha(__file__)})
    for backing in ('copper', 'stainless316'):
        path = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2/input.json'
        snapshot = ROOT/f'output/graduate-study-losses-20261130/transport-v2/{backing}-source.json'
        source, frozen = json.loads(path.read_text()), json.loads(snapshot.read_text())
        row = scales(source)
        if source['source'] != frozen['beam'] or row['formulaDensityPerM3'] != frozen['formulaDensityPerM3']:
            raise ValueError('Thermal and nuclear material/source identities differ.')
        result['backings'].append(dict(backing=backing, **row))
        result['sha256'].update({str(p): sha(p) for p in (path, snapshot)})
    with output.open('x') as stream:
        json.dump(result, stream, indent=2)
        stream.write('\n')
    print(json.dumps(result['backings'], indent=2))


if __name__ == '__main__':
    run(sys.argv[1])
