"""Offline post-shutdown delayed contribution, with independent FE time reference.

The initial incremental temperature is zero. This is not total device cooldown.
Charged stopping and material properties remain scenario assumptions.
"""
import argparse
import json
from pathlib import Path
import tempfile
import numpy as np
import openmc
from scipy.linalg import eigh
from delayed_thermal import write_case
from thermal import run_case
from spatial_decay import verify_dependencies
from radiation_accounting import sha


def reference(edges,powers,times,source,outputs):
    """Exact-in-time solution of the consistent linear finite-element equations."""
    edges=np.asarray(edges);widths=np.diff(edges);n=len(widths)//2;c=source['target']
    size=len(edges);mass=np.zeros((size,size));stiff=np.zeros_like(mass)
    for i,w in enumerate(widths):
        prefix='film' if i<n else 'backing'
        mass[i:i+2,i:i+2]+=c[prefix+'HeatCapacityJm3K']*w/6*np.array([[2,1],[1,2]])
        stiff[i:i+2,i:i+2]+=c[prefix+'ConductivityWMK']/w*np.array([[1,-1],[-1,1]])
    stiff[-1,-1]+=c['backHeatTransferWM2K']
    rate,vectors=eigh(stiff,mass);area=source['beam']['beamAreaM2']
    if np.any(rate<=0):raise ValueError('The cooled thermal operator must be positive definite.')
    forces=np.zeros((len(times),size))
    forces[:,:-1]+=np.asarray(powers)/(2*area);forces[:,1:]+=np.asarray(powers)/(2*area)
    modes=vectors.T@forces.T;state=np.zeros(size);previous=0;result=[]
    for t in outputs:
        # Output intervals must include every source knot.
        i=min(np.searchsorted(times,previous,side='right')-1,len(times)-2)
        if t>times[i+1]+1e-12:raise ValueError('Thermal output sequence skipped a source knot.')
        h=t-previous;slope=(modes[:,i+1]-modes[:,i])/(times[i+1]-times[i])
        start=modes[:,i]+slope*(previous-times[i]);i0=-np.expm1(-rate*h)/rate
        state=np.exp(-rate*h)*state+i0*start+(h-i0)/rate*slope
        result.append(vectors@state);previous=t
    return np.asarray(result)


def run(source_path,snapshot_paths,directory,cells,steps):
    source_path=Path(source_path).resolve();directory=Path(directory).resolve()
    if directory.exists():raise FileExistsError(directory)
    source=json.loads(source_path.read_text());powers=[];times=[];inputs=[source_path,Path(__file__),Path(__file__).with_name('delayed_thermal.py'),Path(__file__).with_name('thermal.py')]
    with tempfile.TemporaryDirectory() as temp:
        for i,path in enumerate(map(Path,snapshot_paths)):
            path=path.resolve();data=json.loads(path.read_text());verify_dependencies(data,path.parent)
            if data['inputSHA256'].get(str(source_path))!=sha(source_path):raise ValueError('Delayed source belongs to another target.')
            statepoint=path.parent/'statepoint.30.h5'
            with openmc.StatePoint(statepoint) as state:
                tally=state.get_tally(name='depth_heating')
                data['depthPhotonEdgesM']=(np.asarray(tally.find_filter(openmc.MeshFilter).mesh.z_grid)/100).tolist()
                if not np.allclose(tally.mean.ravel()*data['photonRateS']*1.602176634e-19,data['depthPhotonW'],rtol=1e-12,atol=0):raise ValueError('Stale delayed photon statepoint.')
            record=write_case(Path(temp)/str(i),source,data,cells)
            powers.append(record['cellPowerW']);times.append(data['timeS']-10)
            inputs.extend([path,statepoint])
        if len(times)<2 or times[0]!=0 or np.any(np.diff(times)<=0):raise ValueError('Supply ordered post-shutdown snapshots starting at 10 s.')
        times=np.asarray(times);outputs=np.unique(np.r_[times[-1]*np.linspace(0,1,steps+1)**3,times])
        directory.mkdir();template=Path(temp)/'0/thermal.i';text=template.read_text()
        (directory/'target.msh').write_bytes((Path(temp)/'0/target.msh').read_bytes())
    edges=np.asarray(record['edgesM']);area=record['areaM2'];functions=[]
    for i,power in enumerate(powers):
        q=np.asarray(power)/(area*np.diff(edges));xy=' '.join(f'{x:.17g} {v:.17g}' for x,v in zip(edges,np.r_[q,q[-1]]))
        ts=' '.join(map(str,times));weights=' '.join('1' if j==i else '0' for j in range(len(times)))
        functions.append(f" [depth_{i}]\n type = PiecewiseConstant\n axis = x\n direction = LEFT\n xy_data = '{xy}'\n []\n [weight_{i}]\n type = PiecewiseLinear\n x = '{ts}'\n y = '{weights}'\n []\n [part_{i}]\n type = CompositeFunction\n functions = 'depth_{i} weight_{i}'\n []\n")
    names=' '.join(f'part_{i}' for i in range(len(times)));ones=' '.join(['1']*len(times))
    replacement='[Functions]\n'+''.join(functions)+f" [volume]\n type = LinearCombinationFunction\n functions = '{names}'\n w = '{ones}'\n []\n"
    start=text.index('[Functions]');end=text.index(' [interface]',start)
    text=text[:start]+replacement+text[end:]
    text=text.replace('[Kernels]','[Kernels]\n [storage]\n type = HeatConductionTimeDerivative\n variable = rise\n []')
    sequence=' '.join(f'{t:.17g}' for t in outputs)
    text=text.replace('type = Steady',f"type = Transient\n scheme = bdf2\n end_time = {times[-1]}\n [TimeStepper]\n type = TimeSequenceStepper\n time_sequence = '{sequence}'\n []")
    (directory/'thermal.i').write_text(text);rows=run_case(directory)
    exact=reference(edges,powers,times,source,outputs[1:]);actual=np.array([r['maximum_rise'] for r in rows[1:]])
    if len(actual)!=len(exact):raise ValueError('Native time sequence differs from requested outputs.')
    error=float(np.max(abs(actual-exact.max(axis=1))));scale=float(exact.max())
    result=dict(qualified=False,cellsPerLayer=cells,timeSteps=steps,snapshotTimesAfterShutdownS=times.tolist(),
        timePointsS=outputs.tolist(),finalMaximumRiseK=float(actual[-1]),exactTimeFinalMaximumRiseK=float(exact[-1].max()),
        maximumTimeErrorK=error,relativeTimeError=error/scale,inputSHA256={str(p):sha(p) for p in inputs},
        interpretation='Delayed contribution from zero incremental temperature after shutdown. Piecewise-linear source snapshots. Local charged stopping and app thermal coefficients assumed; activation branch completeness remains open.')
    verify_dependencies(result,directory);(directory/'delayed-transient-results.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('directory');p.add_argument('snapshots',nargs='+');p.add_argument('--cells',type=int,default=8);p.add_argument('--steps',type=int,default=32);a=p.parse_args()
    run(a.source,a.snapshots,a.directory,a.cells,a.steps)
