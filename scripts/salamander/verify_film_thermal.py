"""Apply numerical gates to completed cases; retain unresolved photon-map scope."""
import hashlib
import json
from pathlib import Path
import subprocess
import h5py
import numpy as np
import openmc
from film_study import OUTPUT, SOURCE
from thermal import uncertainty_bound


def main():
    root=Path(__file__).resolve().parents[2]
    s=json.loads(SOURCE.read_text())
    rows=json.loads((OUTPUT/'runs.json').read_text())
    nuclear=json.loads((OUTPUT/'summary.json').read_text())
    thermal=json.loads((OUTPUT/'thermal-summary.json').read_text())
    assert len(rows)==20 and set(thermal)=={'copper','stainless316'}
    inputs=[]
    for r in rows:
        directory=OUTPUT/f"{r['backing']}-n{r['n']}-s{r['seed']}-d{r['depth']}-thick{int(r['thick'])}"
        with h5py.File(directory/'statepoint.30.h5') as h:
            assert int(h['seed'][()])==r['seed'] and int(h['n_particles'][()])==r['n']
            assert int(h['n_batches'][()])==30 and bool(h.attrs['photon_transport'])
        with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
            assert sp.get_tally(name='neutron_depth_track').estimator=='tracklength'
        d=r['data'];depth=r['depth']
        for i in range(2):
            assert abs(sum(d['neutron_depth_track']['meanW'][i*depth:(i+1)*depth])-d['neutron_track']['meanW'][i]) < 1e-15
        assert abs(sum(d['other_depth']['meanW'])-sum(d['other_total']['meanW'])) < 1e-15
        inputs.append(str(directory/'transport.i'))
    gates={}
    for backing in ['copper','stainless316']:
        a=[r for r in rows if r['backing']==backing and (r['n'],r['depth'],r['thick'])==(100000,8,False)]
        b=[r for r in rows if r['backing']==backing and (r['n'],r['depth'],r['thick'])==(400000,8,False)]
        def stats(sample):
            mean=np.mean([r['data']['neutron_depth_track']['meanW'] for r in sample],axis=0)
            se=np.sqrt(np.sum([np.array(r['data']['neutron_depth_track']['standardErrorW'])**2 for r in sample],axis=0))/3
            return mean,se
        am,ae=stats(a);bm,be=stats(b)
        population=float(max(abs(am-bm)/(ae+be)))
        assert population<3
        coarse=next(r for r in b if r['seed']==101)['data']['neutron_depth_track']['meanW']
        fine=next(r for r in rows if r['backing']==backing and r['depth']==16)['data']['neutron_depth_track']['meanW']
        assert max(abs(np.array(fine).reshape(16,2).sum(axis=1)-coarse))<1e-15
        thick_bin_z=[]
        for r in [v for v in rows if v['backing']==backing and v['thick']]:
            d=r['data']
            direct=np.array(d['depth_heating']['meanW'])-np.array(d['other_depth']['meanW']).reshape(16,3).sum(axis=1)
            se=np.array(d['depth_heating']['standardErrorW'])+np.array(d['other_depth']['standardErrorW']).reshape(16,3).sum(axis=1)+d['neutron_depth_track']['standardErrorW']
            thick_bin_z.extend(abs(direct-np.array(d['neutron_depth_track']['meanW']))/se)
        assert max(thick_bin_z)<3
        t=thermal[backing];n=nuclear[backing]
        t['conservativeSourceBoundK']=uncertainty_bound(s,n)
        assert t['sensitivityEnvelopeK'] <= t['conservativeSourceBoundK']+1e-10
        assert n['maxFilmRelativeSE']<.05 and n['thickMaxDifferenceInSESums']<3
        assert t['exactSteadyErrorK']<1e-5 and t['steadyCoolantRelativeError']<1e-8
        assert t['mooseTimeRefinementK'][-1]<.001 and t['mooseSpaceRefinementK']<.001
        assert t['appTimeRefinementK'][-1]<.001 and t['appVersusMooseK']<.001
        budget=t['appVersusMooseK']+t['mooseTimeRefinementK'][-1]+t['mooseSpaceRefinementK']+t['conservativeSourceBoundK']
        assert budget<.001
        total=s['result']['assemblyHeatIfTransmittedBeamStoppedW']+t['resolvedNuclearW']
        assert abs(t['mooseEnergyResidualJ'])/(10*total)<1e-6
        assert abs(t['appEnergyResidualJ'])<1e-6
        gates[backing]=dict(temperatureBudgetK=budget,populationMaxSESums=population,
                           thickBinMaxSESums=float(max(thick_bin_z)),passed=True)
    cases=list(OUTPUT.glob('thermal-graded-*/rows.json'))
    assert len(cases)==26
    for file in cases:
        case=json.loads((file.parent/'case.json').read_text())
        records=json.loads(file.read_text())
        assert min(case['cellPowerW'])>=0
        if case['timePointsS']:
            assert len(records)==len(case['timePointsS'])
            np.testing.assert_allclose([r['time'] for r in records],case['timePointsS'],rtol=0,atol=1e-11)
        inputs.append(str(file.parent/'thermal.i'))
    for name,digest in s['hashes'].items():
        assert hashlib.sha256((root/'src'/name).read_bytes()).hexdigest()==digest
    subprocess.run(['/Users/noahs/Developer/SALAMANDER/moose/framework/contrib/hit/hit','validate',*inputs],check=True)
    (OUTPUT/'thermal-summary.json').write_text(json.dumps(thermal,indent=2)+'\n')
    record=dict(transportRuns=20,thermalRuns=26,inputSyntaxChecks=len(inputs),gates=gates,
                sourceHashes=s['hashes'],app_connected=False,
                thermalCodeHashes={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest()
                                   for p in [root/'src/target-conduction.ts',root/'scripts/salamander/check-thermal.ts']},
                scope='Verified bounded temperature response for this frozen scenario, not a resolved film photon-heating map.')
    (OUTPUT/'verification.json').write_text(json.dumps(record,indent=2)+'\n')
    print(json.dumps(record,indent=2))


if __name__ == '__main__':
    main()
