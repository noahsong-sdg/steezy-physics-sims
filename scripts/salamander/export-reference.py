"""Export recorded cases only after the controller verification passes."""
import hashlib
import json
from verify_controller import main as verify, OUTPUT, SOURCE, ROOT


def main():
    verify()
    source = json.loads(SOURCE.read_text())
    nuclear = json.loads((OUTPUT/'summary.json').read_text())
    thermal = json.loads((OUTPUT/'thermal-summary.json').read_text())
    controller = json.loads((OUTPUT/'controller-verification.json').read_text())
    cases = []
    for backing, label, density in [('copper','Copper',8.96),('stainless316','Stainless steel 316',8.0)]:
        data, t = nuclear[backing], thermal[backing]
        rows = json.loads((OUTPUT/f'thermal-graded-{backing}-n128-steps4000-envelope0/rows.json').read_text())
        # Reduce plot data only. Verification uses every native output point.
        selected = [r for i,r in enumerate(rows) if i%20 == 0 or r['time'] in [0,10,15]]
        cases.append(dict(id=backing,label=label,densityGcm3=density,
            nuclearProfile=dict(edgesM=[source['target']['filmThicknessM']*i/8 for i in range(9)]+
                [source['target']['filmThicknessM']+source['target']['backingThicknessM']*i/8 for i in range(1,9)],
                resolvedW=[p+(data['otherW'][i] if i>=8 else 0) for i,p in enumerate(data['neutronW'])]),
            resolvedNuclearW=t['resolvedNuclearW'],filmNeutronW=sum(data['neutronW'][:8]),
            filmWorstRelativeSE=data['maxFilmRelativeSE'],sourceSensitivityBoundK=t['conservativeSourceBoundK'],
            steadyMaximumK=t['maximumSteadyK'],controllerTemperatureBudgetK=controller['gates'][backing]['temperatureBudgetK'],
            curve=dict(timeS=[r['time'] for r in selected],
                       maximumK=[source['target']['coolantK']+r['maximum_rise'] for r in selected],
                       backK=[source['target']['coolantK']+r['back_rise'] for r in selected])))
    files=[SOURCE,OUTPUT/'verification.json',OUTPUT/'controller-verification.json',OUTPUT/'summary.json',OUTPUT/'thermal-summary.json']
    record=dict(schemaVersion=1,qualified=True,scope='recorded-frozen-beam-target',
                beam=source['beam'],thermal=source['target'],formulaDensityPerM3=source['formulaDensityPerM3'],
                chargedFilmW=source['result']['targetLayerHeatW'],
                transmittedBeamW=thermal['copper']['transmittedBeamW'],
                cases=cases,provenance=dict(transportRuns=20,thermalRuns=26,nativeHistories=132000000,
                    controllerFilmCells=8,controllerBackingCells=64,
                    controllerRelativeTolerance=1e-8,controllerAbsoluteTolerance=1e-8,
                    controllerHashes=controller['hashes'],originalSourceHashes=source['hashes'],
                    evidenceSHA256={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files},
                    salamanderCommit='ea768b192f0134809b2a347718eed8bade6776ff',
                    plotStride=20))
    path=ROOT/'web-assets/marathon-reference/salamander-beam-target.json'
    path.write_text(json.dumps(record,indent=2)+'\n')
    print(path)


if __name__ == '__main__':
    main()
