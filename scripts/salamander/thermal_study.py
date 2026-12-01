"""Verify combined sources, spatial/time refinement, and thermal uncertainty envelopes."""
import json
from pathlib import Path
import subprocess
import numpy as np
from thermal import write_case, run_case, uncertainty_bound
from film_study import OUTPUT, SOURCE

ROOT = Path(__file__).resolve().parents[2]


def verify_definition(directory,expected):
    if json.loads((directory/'definition.json').read_text()) != expected:
        raise ValueError(f'Stale thermal definition: {directory}')


def curves_error(coarse,fine):
    t = [r['time'] for r in coarse]
    tf = [r['time'] for r in fine]
    return max(float(np.max(np.abs(np.array([r[key] for r in coarse])-
                    np.interp(t,tf,[r[key] for r in fine])))) for key in ['maximum_rise','back_rise'])


def main():
    s = json.loads(SOURCE.read_text())
    nuclear = json.loads((OUTPUT/'summary.json').read_text())
    results = {}
    for backing in ['copper','stainless316']:
        data = nuclear[backing]
        assert data['maxFilmRelativeSE'] < .05
        assert data['thickMaxDifferenceInSESums'] < 3
        cases = [(n,None,0) for n in [8,16,32,64,128]]
        cases += [(128,None,envelope) for envelope in [-1,1]]
        cases += [(128,steps,0) for steps in [1000,2000,4000]]
        cases += [(64,4000,0)]
        cases += [(128,4000,envelope) for envelope in [-1,1]]
        runs = {}
        for n,steps,envelope in cases:
            name=f'thermal-graded-{backing}-n{n}-steps{steps}-envelope{envelope}'
            directory=OUTPUT/name
            if directory.exists():
                # Only reuse a complete result for an identical persisted thermal/source definition.
                verify_definition(directory,dict(source=s,nuclear=data,n=n,steps=steps,envelope=envelope))
                rows=json.loads((directory/'rows.json').read_text())
                case=json.loads((directory/'case.json').read_text())
            else:
                case=write_case(directory,s,data,n,steps,envelope)
                (directory/'definition.json').write_text(json.dumps(dict(source=s,nuclear=data,n=n,steps=steps,envelope=envelope),indent=2)+'\n')
                rows=run_case(directory)
                (directory/'rows.json').write_text(json.dumps(rows,indent=2)+'\n')
            runs[(n,steps,envelope)]=(case,rows)
            print(name,'maximum rise',max(r['maximum_rise'] for r in rows),flush=True)
        app = {}
        reference = OUTPUT/f'thermal-graded-{backing}-n128-steps4000-envelope0'
        for steps in [8000,16000,32000]:
            file=reference/f'app-{steps}.json'
            subprocess.run([str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/salamander/check-thermal.ts'),
                            str(reference/'case.json'),str(steps),str(file)],cwd=ROOT,check=True)
            app[steps]=json.loads(file.read_text())
        case,rows=runs[(128,4000,0)]
        steady_case,steady_rows=runs[(128,None,0)]
        area,c=s['beam']['beamAreaM2'],s['target']
        totalW=sum(case['cellPowerW'])+case['interfaceW']
        time=np.array([r['time'] for r in rows])
        stored=np.array([area*(r['film_integral']*c['filmHeatCapacityJm3K']+r['back_integral']*c['backingHeatCapacityJm3K']) for r in rows])
        coolant=np.array([area*c['backHeatTransferWM2K']*r['back_rise'] for r in rows])
        integral=float(np.trapezoid(coolant,time))
        source_j=10*totalW
        result=dict(maximumSteadyK=c['coolantK']+steady_rows[-1]['maximum_rise'],
            exactSteadyErrorK=abs(steady_rows[-1]['maximum_rise']-steady_case['exactSteadyRiseK'][0]),
            steadyCoolantRelativeError=abs(steady_rows[-1]['back_rise']*c['backHeatTransferWM2K']*area/totalW-1),
            mooseTimeRefinementK=[curves_error(runs[(128,1000,0)][1],runs[(128,2000,0)][1]),curves_error(runs[(128,2000,0)][1],rows)],
            mooseSpaceRefinementK=curves_error(runs[(64,4000,0)][1],rows),
            appTimeRefinementK=[curves_error(app[8000]['rows'],app[16000]['rows']),curves_error(app[16000]['rows'],app[32000]['rows'])],
            appVersusMooseK=curves_error(rows,app[32000]['rows']),
            sensitivityEnvelopeK=max(curves_error(rows,runs[(128,4000,e)][1]) for e in [-1,1]),
            conservativeSourceBoundK=uncertainty_bound(s,data),
            mooseEnergyResidualJ=source_j-stored[-1]-integral,
            appEnergyResidualJ=app[32000]['ledgerResidualJ'],
            chargedFilmW=s['result']['targetLayerHeatW'],transmittedBeamW=case['interfaceW'],
            resolvedNuclearW=totalW-s['result']['assemblyHeatIfTransmittedBeamStoppedW'],
            app_connected=False)
        results[backing]=result
        (OUTPUT/'thermal-summary.json').write_text(json.dumps(results,indent=2)+'\n')
        print(json.dumps(result,indent=2),flush=True)


if __name__ == '__main__':
    main()
