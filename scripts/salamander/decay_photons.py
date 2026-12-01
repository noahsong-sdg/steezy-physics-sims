"""Native delayed-photon diagnostics from unqualified activation inventories.

Emission and deposited heat remain distinct. Units: cm, eV, photons/s and W.
"""
import argparse
import json
from pathlib import Path
import shutil
import numpy as np
import openmc
import openmc.deplete
from beam_target import run
from radiation_accounting import EV_J, sha


def emission(atoms, chain, energy_relative_tolerance=0):
    lookup = {n.name:n for n in chain.nuclides}
    spectra = []
    charged = 0
    for name, count in atoms.items():
        if not np.isfinite(count) or count < 0:
            raise ValueError('Decay inventories must be finite and nonnegative.')
        nuclide = lookup[name]
        photon_w = 0
        for particle,spectrum in nuclide.sources.items():
            strength = count*spectrum.integral()
            if particle == 'photon' and strength > 0:
                spectra.append((spectrum,strength))
                photon_w += strength*spectrum.mean()*EV_J
        # Beta spectra in this chain store endpoint energies. Use evaluated
        # mean recoverable decay energy, rather than endpoint kinetic energy.
        total_w = count*np.log(2)/nuclide.half_life*nuclide.decay_energy*EV_J if nuclide.half_life else 0
        if photon_w > total_w*(1+energy_relative_tolerance):
            raise ValueError(f'Decay photon emission exceeds evaluated recoverable energy: {name}')
        charged += max(0,total_w-photon_w)
    return spectra, charged


def prepare(parent, directory, time_s, particles, seed):
    parent, directory = Path(parent), Path(directory)
    record = json.loads((parent/'accounting-results.json').read_text())
    if sha(record['chain']) != record['chainSHA256']:
        raise ValueError('Stale decay chain.')
    chain = openmc.deplete.Chain.from_xml(record['chain'])
    source = json.loads((parent/'source.json').read_text())
    radius = source['radiusM']*100
    thickness = source['target']['filmThicknessM']*100
    end = thickness+source['target']['backingThicknessM']*100
    sources, charged = [], []
    emitted_w = 0
    for cell in record['activation']:
        row = next((r for r in cell['diagnostic'] if r['timeS'] == time_s),None)
        if row is None:
            raise ValueError('The requested time has no activation inventory.')
        spectra, local_w = emission(row['atoms'],chain)
        charged.append(local_w)
        low,high = (0,thickness) if cell['cell'] == 100 else (thickness,end)
        for spectrum,strength in spectra:
            sources.append(openmc.IndependentSource(
                space=openmc.stats.CylindricalIndependent(r=openmc.stats.PowerLaw(0,radius,1),
                    phi=openmc.stats.Uniform(0,2*np.pi),z=openmc.stats.Uniform(low,high)),
                angle=openmc.stats.Isotropic(),energy=spectrum,particle='photon',strength=strength))
            emitted_w += strength*spectrum.mean()*EV_J
    strength = sum(s.strength for s in sources)
    if not sources or strength <= 0:
        raise ValueError('There is no positive decay-photon source at this time.')
    # OpenMC applies the total external-source strength to fixed-source tallies.
    # Unit-normalize here; apply photons/s once when converting tallies to watts.
    for source_component in sources:
        source_component.strength /= strength
    directory.mkdir(exist_ok=False)
    openmc.reset_auto_ids()
    m = openmc.Model.from_xml(parent/'geometry.xml',parent/'materials.xml',parent/'settings.xml',parent/'tallies.xml')
    m.settings.source = sources
    m.settings.particles,m.settings.seed = particles,seed
    m.tallies = openmc.Tallies([t for t in m.tallies if t.name in ['material_heating','depth_heating','escaped_energy']])
    m.export_to_xml(directory)
    text = (parent/'transport.i').read_text()
    (directory/'transport.i').write_text(text.replace(f"source_strength = {source['result']['neutronRateS']}",f'source_strength = {strength}'))
    shutil.copyfile(parent/'source.json',directory/'source.json')
    meta = dict(qualified=False,timeS=time_s,photonRateS=strength,emittedPhotonW=emitted_w,
        localChargedEmissionW=charged,chainSHA256=record['chainSHA256'],
        activationSHA256=sha(parent/'accounting-results.json'),codeSHA256=sha(__file__),
        outwardSigns=record['outwardSigns'],
        scope='Two uniform activation regions; inherited incomplete reaction coverage. Local charged-particle deposition is an assumption, not a range calculation.')
    (directory/'decay-input.json').write_text(json.dumps(meta,indent=2)+'\n')
    return meta


def summarize(directory):
    directory = Path(directory)
    meta = json.loads((directory/'decay-input.json').read_text())
    if sha(__file__) != meta['codeSHA256']:
        raise ValueError('Stale delayed-photon implementation.')
    factor = EV_J*meta['photonRateS']
    with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
        heat = sp.get_tally(name='material_heating')
        escaped = sp.get_tally(name='escaped_energy')
        escape = float((escaped.mean.reshape(-1,2)*np.array(meta['outwardSigns'])[:,None]).sum()*factor)
        deposited = float(heat.mean.sum()*factor)
        conservative_se = float((np.abs(escaped.std_dev).sum()+np.abs(heat.std_dev).sum())*factor)
        residual = meta['emittedPhotonW']-deposited-escape
        # Independent source energy versus heating and outward surface energy.
        photon_balance = abs(residual) <= 5*conservative_se+1e-15
        output = dict(**meta,depositedPhotonW=deposited,escapedPhotonW=escape,
            photonBalanceResidualW=residual,photonBalanceConservativeSEW=conservative_se,
            photonBalancePassed=photon_balance,
            materialPhotonW=(heat.mean.ravel()*factor).tolist())
    (directory/'decay-results.json').write_text(json.dumps(output,indent=2)+'\n')
    if not photon_balance:
        raise ValueError(f'Delayed photon energy balance failed: {residual} W')
    print(json.dumps(output,indent=2))
    return output


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('parent');parser.add_argument('directory')
    parser.add_argument('--time',type=float,default=15)
    parser.add_argument('--particles',type=int,default=10000)
    parser.add_argument('--seed',type=int,default=101)
    args = parser.parse_args()
    prepare(args.parent,args.directory,args.time,args.particles,args.seed)
    run(args.directory)
    summarize(args.directory)
