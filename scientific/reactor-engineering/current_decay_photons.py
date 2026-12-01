"""Transport nominal evaluated decay photons in the current target geometry."""
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys
import numpy as np
import openmc
import openmc.deplete
from current_inventory_transport import ROOT, PARENT, STACK, XS, sha, verify
from spatial_decay import source_inventory, native_energy
from radiation_accounting import EV_J


def load_history(path, level):
    path=Path(path).resolve(); receipt=json.loads(path.read_text())
    if receipt.get('complete') is not True:
        raise ValueError('Require a complete inventory.')
    verify(receipt['inputSHA256'])
    row=next(r for r in receipt['levels'] if r['energyRefinement']==level)
    if row['conditionalOmissionProbabilityUpper']>1e-9:
        raise ValueError('The conditional unsupported-path gate fails.')
    if sha(row['path'])!=row['sha256']:
        raise ValueError('Changed compressed inventory.')
    with gzip.open(row['path'],'rt') as stream:
        history=json.load(stream)
    return receipt, row, history


def sources_from_history(history, chain, time_s):
    sources=[]; regions=[]
    for region in history['regions']:
        sample=next(s for s in region['samples'] if s['timeS']==time_s)
        spectra,charged,correction=source_inventory(sample['atoms'],chain)
        photon_w=sum(w*s.mean()*EV_J for s,w in spectra)
        regions.append(dict(index=region['index'],chargedEmissionW=charged,photonEmissionW=photon_w,**correction))
        if not spectra:
            continue
        energy,allowance=native_energy(spectra)
        regions[-1]['subnormalPhotonProbabilityAllowance']=allowance
        sources.append(openmc.IndependentSource(space=openmc.stats.CylindricalIndependent(
            r=openmc.stats.PowerLaw(region['r0CM'],region['r1CM'],1),phi=openmc.stats.Uniform(0,2*np.pi),
            z=openmc.stats.Uniform(region['z0CM'],region['z1CM'])),angle=openmc.stats.Isotropic(),
            energy=energy,particle='photon',strength=sum(w for _,w in spectra)))
    strength=sum(s.strength for s in sources)
    if not np.isfinite(strength) or strength<=0:
        raise ValueError('Require positive finite photon emission.')
    for source in sources:
        source.strength/=strength
    return sources, strength, regions


def prepare(history_path, level, time_s, particles, seed, folder):
    receipt,row,history=load_history(history_path,level)
    backing=receipt['backing']; parent=PARENT/f'{backing}-r4-z16-s101'
    chain=openmc.deplete.Chain.from_xml(receipt['chain'])
    sources,strength,regions=sources_from_history(history,chain,time_s)
    record_path=ROOT/f"output/current-inventory-transport-20261130/{backing}-s{receipt['seed']}/activation.json"
    if receipt['inputSHA256'].get(str(record_path))!=sha(record_path):
        raise ValueError('The inventory does not match the declared transport.')
    record=json.loads(record_path.read_text()); verify(record['inputSHA256'])
    openmc.reset_auto_ids()
    model=openmc.Model.from_xml(*(parent/f'{n}.xml' for n in ('geometry','materials','settings','tallies')))
    vacuum=[s for s in model.geometry.get_all_surfaces().values() if s.boundary_type=='vacuum']
    if len(vacuum)!=1 or not isinstance(vacuum[0],openmc.Sphere) or any(getattr(vacuum[0],n)!=0 for n in ('x0','y0','z0')):
        raise ValueError('Require one centered vacuum sphere for outward energy accounting.')
    model.settings.source=sources; model.settings.uniform_source_sampling=False
    model.settings.weight_windows=[]; model.settings.photon_transport=True; model.settings.electron_treatment='ttb'
    model.settings.batches=40; model.settings.statepoint={'batches':[40]}
    model.settings.particles=particles; model.settings.seed=seed
    cells=list(model.geometry.get_all_cells().values())
    material_cells=[c for c in cells if isinstance(c.fill,openmc.Material)]
    target=[c for c in cells if c.name in ('film','backing')]
    if len(target)!=2:
        raise ValueError('Require both target materials.')
    mesh=openmc.CylindricalMesh(r_grid=record['rCM'],phi_grid=[0,2*np.pi],z_grid=record['zCM'])
    model.tallies=openmc.Tallies()
    for name,filters,score in (
        ('assembly deposition',[openmc.CellFilter(material_cells)],'heating'),
        ('target deposition',[openmc.MeshFilter(mesh),openmc.CellFilter(target)],'heating'),
        ('escaped energy',[openmc.SurfaceFilter(vacuum),openmc.ParticleFilter(['photon']),
            openmc.EnergyFunctionFilter([0,1e9],[0,1e9])],'current')):
        tally=openmc.Tally(name=name); tally.filters=filters; tally.scores=[score]; model.tallies.append(tally)
    folder=Path(folder).resolve(); folder.mkdir(exist_ok=False); model.export_to_xml(folder)
    paths=[Path(__file__),Path(history_path),Path(row['path']),record_path,ROOT/'docs/requirements/studies/S-02-CURRENT-DECAY-PHOTONS.md',
        ROOT/'scripts/salamander/spatial_decay.py',ROOT/'scripts/salamander/decay_photons.py',
        *[parent/f'{n}.xml' for n in ('geometry','materials','settings','tallies')],*[folder/f'{n}.xml' for n in ('geometry','materials','settings','tallies')]]
    meta=dict(backing=backing,inventorySeed=receipt['seed'],energyRefinement=level,timeS=time_s,particles=particles,seed=seed,
        photonRateS=strength,regions=regions,rCM=record['rCM'],zCM=record['zCM'],qualified=False,appIntegrationAllowed=False,
        scope='Nominal evaluated inventory only. This does not close uncertain product branches.',
        branchOmissionProbabilityUpper=row['branchOmissionProbabilityUpper'],
        inputSHA256={str(p.resolve()):sha(p) for p in paths})
    (folder/'input.json').write_text(json.dumps(meta,indent=2)+'\n')
    return meta


def summarize(folder,meta):
    verify(meta['inputSHA256']); factor=meta['photonRateS']*EV_J
    with openmc.StatePoint(folder/'statepoint.40.h5') as sp:
        assembly=sp.get_tally(name='assembly deposition'); escaped=sp.get_tally(name='escaped energy')
        target=sp.get_tally(name='target deposition')
        field=target.mean.reshape(2,32,2).sum(axis=2)*factor
        error=target.std_dev.reshape(2,32,2).sum(axis=2)*factor
        deposited=float(assembly.mean.sum()*factor); leaked=float(escaped.mean.sum()*factor)
        uncertainty=float((abs(assembly.std_dev).sum()+abs(escaped.std_dev).sum())*factor)
    emitted=sum(r['photonEmissionW'] for r in meta['regions']); residual=emitted-deposited-leaked
    result=dict(**meta,emittedPhotonW=emitted,chargedEmissionW=sum(r['chargedEmissionW'] for r in meta['regions']),
        depositedAssemblyW=deposited,escapedW=leaked,balanceResidualW=residual,balanceConservativeSEW=uncertainty,
        balancePassed=bool(abs(residual)<=5*uncertainty+1e-15),targetW=field.tolist(),targetConservativeSEW=error.tolist(),
        rawSHA256=sha(folder/'statepoint.40.h5'))
    (folder/'result.json').write_text(json.dumps(result,indent=2)+'\n')
    if not result['balancePassed']:
        raise ValueError('Delayed photon energy balance fails.')
    return result


def run(history,level,time_s,particles,seed,folder):
    folder=Path(folder).resolve();meta=prepare(history,level,time_s,particles,seed,folder)
    env=dict(os.environ,OPENMC_CROSS_SECTIONS=str(XS),OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',
        FI_PROVIDER=os.environ.get('FI_PROVIDER','tcp;ofi_rxm'),FI_TCP_IFACE=os.environ.get('FI_TCP_IFACE','en0'))
    with (folder/'native.log').open('w') as stream:
        subprocess.run([str(STACK/'cardinal/install/bin/openmc')],cwd=folder,env=env,stdout=stream,stderr=subprocess.STDOUT,check=True)
    summarize(folder,meta)


if __name__=='__main__':
    run(sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),sys.argv[6])
