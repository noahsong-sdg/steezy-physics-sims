"""Spatial delayed-photon transport from guarded, unqualified inventories."""
import argparse
import json
from pathlib import Path
import shutil
import numpy as np
import openmc
import openmc.deplete
from beam_target import run
from decay_photons import emission
from radiation_accounting import EV_J, sha


def native_energy(spectra):
    energy=openmc.stats.combine_distributions([s for s,_ in spectra],[w/s.integral() for s,w in spectra])
    return normal_distribution(energy)


def normal_distribution(energy):
    # The native XML reader stops at subnormal numeric tokens. Remove only
    # unrepresentable probabilities and record their maximum possible mass.
    tiny=np.finfo(float).tiny
    if isinstance(energy,openmc.stats.Mixture):
        weights=np.array(energy.probability)*[d.integral() for d in energy.distribution]
        weights/=weights.sum();keep=weights>=tiny;parts=[];allowance=int((~keep).sum())*tiny
        for weight,part in zip(weights[keep],np.array(energy.distribution,dtype=object)[keep]):
            safe,error=normal_distribution(part);parts.append(safe);allowance+=weight*error
        return openmc.stats.Mixture(weights[keep].tolist(),parts),allowance
    if isinstance(energy,openmc.stats.Discrete):
        p=energy.p/energy.integral();keep=p>=tiny
        safe=openmc.stats.Discrete(energy.x[keep],p[keep]);safe.normalize()
        return safe,int((~keep).sum())*tiny
    if isinstance(energy,openmc.stats.Tabular):
        p=energy.p/energy.integral();p[p<tiny]=0
        safe=openmc.stats.Tabular(energy.x,p,energy.interpolation);safe.normalize()
        return safe,float(energy.x[-1]-energy.x[0])*tiny
    raise ValueError('Unsupported evaluated photon distribution.')


def verify_dependencies(record,base=Path('.'),seen=None):
    seen=set() if seen is None else seen
    for path,digest in record.get('inputSHA256',{}).items():
        path=Path(path);path=path if path.is_absolute() else base/path
        if sha(path)!=digest:raise ValueError(f'Stale inventory dependency: {path}')
        if path in seen:continue
        seen.add(path)
        if path.suffix=='.json':verify_dependencies(json.loads(path.read_text()),path.parent,seen)


def source_inventory(atoms,chain):
    """Record a small negative-population projection; reject material errors."""
    corrected={};negative_w=0;negative_atoms=0
    for name,count in atoms.items():
        if not np.isfinite(count):raise ValueError('Nonfinite inventory.')
        node=chain[name]
        energy=np.log(2)/node.half_life*node.decay_energy*EV_J if node.half_life else 0
        photons=sum(s.integral()*s.mean()*EV_J for p,s in node.sources.items() if p=='photon')
        if count<0:
            negative_atoms-=count;negative_w-=count*max(energy,photons)
        corrected[name]=max(0,count)
    if negative_atoms>1e-12 or negative_w>1e-15:
        raise ValueError('Negative inventory exceeds the source projection allowance.')
    spectra,charged=emission(corrected,chain,energy_relative_tolerance=1e-6)
    photon_w=sum(strength*s.mean()*EV_J for s,strength in spectra)
    total=sum(count*np.log(2)/chain[name].half_life*chain[name].decay_energy*EV_J
              for name,count in corrected.items() if chain[name].half_life)
    return spectra,charged,dict(negativeAtoms=negative_atoms,negativeEmissionCorrectionW=negative_w,
        roundedDecayEnergyCorrectionW=photon_w+charged-total)


def prepare(parent,history_path,directory,time_s,particles,seed):
    parent=Path(parent);history_path=Path(history_path);directory=Path(directory)
    history=json.loads(history_path.read_text())
    verify_dependencies(history,history_path.parent)
    source_path=parent/'source.json'
    if history['inputSHA256'].get(str(source_path))!=sha(source_path):
        raise ValueError('The inventory belongs to a different native parent.')
    if sha(history['chain'])!=history['chainSHA256']:raise ValueError('Stale decay chain.')
    if history['conditionalOmissionProbabilityUpper']>1e-9:raise ValueError('Unqualified rare-path bound.')
    chain=openmc.deplete.Chain.from_xml(history['chain'])
    source=json.loads((parent/'source.json').read_text());radius=source['radiusM']*100
    sources=[];regions=[];emitted_w=0
    for region in history['regions']:
        row=next((s for s in region['samples'] if s['timeS']==time_s),None)
        if row is None:raise ValueError('The inventory has no requested time.')
        spectra,charged,correction=source_inventory(row['atoms'],chain)
        power=sum(strength*s.mean()*EV_J for s,strength in spectra)
        emitted_w+=power
        regions.append(dict(z0M=region['z0M'],z1M=region['z1M'],chargedEmissionW=charged,
                            photonEmissionW=power,**correction))
        if not spectra:continue
        strength=sum(w for _,w in spectra)
        energy,discarded_probability=native_energy(spectra)
        regions[-1]['subnormalPhotonProbabilityAllowance']=discarded_probability
        sources.append(openmc.IndependentSource(space=openmc.stats.CylindricalIndependent(
            r=openmc.stats.PowerLaw(0,radius,1),phi=openmc.stats.Uniform(0,2*np.pi),
            z=openmc.stats.Uniform(region['z0M']*100,region['z1M']*100)),
            angle=openmc.stats.Isotropic(),energy=energy,particle='photon',strength=strength))
    strength=sum(s.strength for s in sources)
    if strength<=0:raise ValueError('No positive delayed-photon source.')
    for component in sources:component.strength/=strength
    directory.mkdir(exist_ok=False);openmc.reset_auto_ids()
    model=openmc.Model.from_xml(parent/'geometry.xml',parent/'materials.xml',parent/'settings.xml',parent/'tallies.xml')
    model.settings.source=sources;model.settings.particles=particles;model.settings.seed=seed
    model.tallies=openmc.Tallies([t for t in model.tallies if t.name in ['material_heating','depth_heating','escaped_energy']])
    model.export_to_xml(directory)
    text=(parent/'transport.i').read_text()
    old=f"source_strength = {source['result']['neutronRateS']}"
    if text.count(old)!=1:raise ValueError('Missing unique native source normalization.')
    (directory/'transport.i').write_text(text.replace(old,f'source_strength = {strength}'))
    shutil.copyfile(parent/'source.json',directory/'source.json')
    signs=json.loads((parent/'accounting-results.json').read_text())['outwardSigns']
    meta=dict(qualified=False,timeS=time_s,photonRateS=strength,emittedPhotonW=emitted_w,regions=regions,
        outwardSigns=signs,inputSHA256={str(p):sha(p) for p in [history_path,Path(__file__),Path(__file__).with_name('decay_photons.py'),
            *[parent/n for n in ['geometry.xml','materials.xml','settings.xml','tallies.xml','transport.i','accounting-results.json','source.json']]]},
        scope='Spatial known-state delayed photons. Charged emission is not deposited heat. Branch and thermal gates remain open.')
    (directory/'spatial-decay-input.json').write_text(json.dumps(meta,indent=2)+'\n')


def summarize(directory):
    directory=Path(directory);meta=json.loads((directory/'spatial-decay-input.json').read_text())
    for path,digest in meta['inputSHA256'].items():
        if sha(path)!=digest:raise ValueError(f'Stale spatial decay source: {path}')
    factor=EV_J*meta['photonRateS']
    with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
        heat=sp.get_tally(name='material_heating');escape=sp.get_tally(name='escaped_energy')
        depth=sp.get_tally(name='depth_heating')
        deposited=float(heat.mean.sum()*factor)
        leaked=float((escape.mean.reshape(-1,2)*np.array(meta['outwardSigns'])[:,None]).sum()*factor)
        se=float((abs(heat.std_dev).sum()+abs(escape.std_dev).sum())*factor)
        residual=meta['emittedPhotonW']-deposited-leaked
        result=dict(**meta,depositedPhotonW=deposited,escapedPhotonW=leaked,
            photonBalanceResidualW=residual,photonBalanceConservativeSEW=se,
            photonBalancePassed=abs(residual)<=5*se+1e-15,
            depthPhotonW=(depth.mean.ravel()*factor).tolist(),depthConservativeSEW=(depth.std_dev.ravel()*factor).tolist())
    (directory/'spatial-decay-results.json').write_text(json.dumps(result,indent=2)+'\n')
    if not result['photonBalancePassed']:raise ValueError('Spatial delayed-photon energy balance failed.')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ['parent','history','directory']:parser.add_argument(name)
    parser.add_argument('--time',type=float,required=True);parser.add_argument('--particles',type=int,default=10000)
    parser.add_argument('--seed',type=int,default=101);args=parser.parse_args()
    prepare(args.parent,args.history,args.directory,args.time,args.particles,args.seed)
    run(args.directory);summarize(args.directory)
