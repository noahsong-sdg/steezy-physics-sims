"""Offline steady response to a frozen delayed-heating snapshot.

Photon deposition comes from transport. Charged energy is assumed to stop in
its production depth cell; this assumption is not charged-particle transport.
No prompt beam power, neutron source or shutdown pulse enters this diagnostic.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import numpy as np
import openmc
from thermal import write_case as base_case, rebin, exact_steady, run_case
from radiation_accounting import sha
from spatial_decay import verify_dependencies


def write_case(directory,source,delayed,cells):
    isolated=deepcopy(source)
    for row in isolated['bins']:row['chargedHeatW']=0
    isolated['result']['transmittedBeamPowerW']=0
    regions=delayed['regions'];edges=np.array([regions[0]['z0M']]+[r['z1M'] for r in regions])
    photons=np.asarray(delayed['depthPhotonW']);photon_edges=np.asarray(delayed['depthPhotonEdgesM'])
    charged=np.array([r['chargedEmissionW'] for r in regions])
    if (not np.all(np.diff(edges)>0) or len(photon_edges)!=len(photons)+1
            or not np.all(np.isfinite(photon_edges)) or not np.all(np.diff(photon_edges)>0) or not np.all(np.isfinite(photons))
            or not np.all(np.isfinite(charged)) or np.any(photons<0) or np.any(charged<0)
            or any(a['z1M']!=b['z0M'] for a,b in zip(regions,regions[1:]))):
        raise ValueError('Supply contiguous depth-resolved nonnegative delayed power.')
    target=source['target'];end=target['filmThicknessM']+target['backingThicknessM']
    if (edges[0]!=0 or photon_edges[0]!=0 or not np.isclose(edges[-1],end,rtol=1e-12,atol=0)
            or not np.isclose(photon_edges[-1],end,rtol=1e-12,atol=0)):
        raise ValueError('Delayed source and thermal target depths differ.')
    if abs(photons.sum()-delayed['depositedPhotonW'])>1e-10*max(1e-15,photons.sum()):
        raise ValueError('Delayed photon integral does not close.')
    data=dict(neutronW=[0]*16,otherW=[0]*16,residualFilmUpperW=0)
    record=base_case(directory,isolated,data,cells)
    thermal_edges=np.asarray(record['edgesM'])
    power=rebin(photon_edges,photons,thermal_edges)+rebin(edges,charged,thermal_edges)
    if not np.isclose(power.sum(),photons.sum()+charged.sum(),rtol=1e-12,atol=1e-20):
        raise ValueError('Delayed thermal remapping lost power.')
    area=record['areaM2'];q=power/(area*np.diff(thermal_edges))
    xy=lambda values:' '.join(f'{x:.17g} {v:.17g}' for x,v in zip(thermal_edges,np.r_[values,values[-1]]))
    path=directory/'thermal.i';text=path.read_text();old=f"xy_data = '{xy(np.zeros_like(power))}'"
    pulse="expression = 'if(t<=10,1,0)'"
    if text.count(old)!=1 or text.count(pulse)!=1:raise ValueError('The base thermal definition changed.')
    path.write_text(text.replace(old,f"xy_data = '{xy(q)}'").replace(pulse,"expression = '1'"))
    exact=exact_steady(thermal_edges,power,0,0,isolated)
    record.update(qualified=False,cellPowerW=power.tolist(),exactSteadyRiseK=exact.tolist(),
        photonDepositedW=float(photons.sum()),locallyAssumedChargedW=float(charged.sum()),
        scope='Frozen delayed snapshot held constant to steady state. Local charged stopping assumed; no transient activation or device qualification.')
    (directory/'case.json').write_text(json.dumps(record,indent=2)+'\n');return record


def run(delayed_path,source_path,directory,cells):
    delayed_path,source_path,directory=map(Path,[delayed_path,source_path,directory])
    delayed=json.loads(delayed_path.read_text());verify_dependencies(delayed,delayed_path.parent)
    if delayed['inputSHA256'].get(str(source_path))!=sha(source_path):raise ValueError('Delayed source belongs to another target.')
    # Inventory/source refinement does not change the inherited scoring mesh.
    # Read that mesh instead of assigning its bins to inventory region edges.
    statepoint=delayed_path.parent/'statepoint.30.h5'
    with openmc.StatePoint(statepoint) as state:
        tally=state.get_tally(name='depth_heating')
        delayed['depthPhotonEdgesM']=(np.asarray(tally.find_filter(openmc.MeshFilter).mesh.z_grid)/100).tolist()
        if not np.allclose(tally.mean.ravel()*delayed['photonRateS']*1.602176634e-19,delayed['depthPhotonW'],rtol=1e-12,atol=0):
            raise ValueError('Stale delayed photon statepoint.')
    source=json.loads(source_path.read_text());record=write_case(directory,source,delayed,cells)
    inputs={str(p):sha(p) for p in [delayed_path,statepoint,source_path,Path(__file__),Path(__file__).with_name('thermal.py')]}
    rows=run_case(directory);actual=rows[-1]['maximum_rise'];expected=record['exactSteadyRiseK'][0]
    error=abs(actual-expected);passed=error<=1e-13+1e-8*abs(expected)
    result=dict(record,nativeSteadyRiseK=actual,analyticalErrorK=error,analyticalCheckPassed=passed,inputSHA256=inputs)
    verify_dependencies(result,directory);(directory/'delayed-thermal-results.json').write_text(json.dumps(result,indent=2)+'\n')
    if not passed:raise ValueError('Delayed steady thermal verification failed.')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['delayed','source','directory']:p.add_argument(name)
    p.add_argument('--cells',type=int,default=8);a=p.parse_args();run(a.delayed,a.source,a.directory,a.cells)
