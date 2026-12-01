"""Independent leakage tallies and activation coverage for the frozen target.

Units: OpenMC cm, eV and atoms/(barn cm); reported power W, inventory atoms.
Do not infer a closed radiation balance from deposition and leakage alone.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
import openmc
import openmc.data
import openmc.deplete
from scipy.sparse.linalg import expm_multiply
from scipy.sparse import csc_matrix
from beam_target import model, run, XS

EV_J = 1.602176634e-19
DEFAULT_CHAIN = Path('/Users/noahs/Developer/fusion-framework-benchmark/activation-data/chain_endfb71_fast.xml')


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def prepare(snapshot, directory, backing, particles, seed, chain_path):
    if backing not in ['copper','stainless316']:
        raise ValueError('Select copper or stainless316.')
    s = model(snapshot, directory, backing, particles, seed, low_variance=True)
    directory = Path(directory)
    openmc.reset_auto_ids()
    m = openmc.Model.from_xml(directory/'geometry.xml', directory/'materials.xml',
                              directory/'settings.xml', directory/'tallies.xml')
    chain = openmc.deplete.Chain.from_xml(chain_path)
    names = {n.name for n in chain.nuclides}
    library = openmc.data.DataLibrary.from_xml(XS)
    neutron_files = {n:entry['path'] for entry in library.libraries
                     if entry['type'] == 'neutron' for n in entry['materials']}
    cells = list(m.geometry.get_all_material_cells().values())
    surfaces = [v for v in m.geometry.get_all_surfaces().values() if v.boundary_type == 'vacuum']
    leakage = openmc.Tally(name='escaped_energy')
    leakage.filters = [openmc.SurfaceFilter(surfaces), openmc.ParticleFilter(['neutron','photon']),
                       openmc.EnergyFunctionFilter([0,1e9],[0,1e9])]
    leakage.scores, leakage.estimator = ['current'], 'analog'
    m.tallies.append(leakage)
    reactions = sorted({r for n in chain.nuclides for r in [v.type for v in n.reactions]})
    coverage, inventories = [], []
    for cell in cells:
        material = cell.fill
        nuclides = material.get_nuclide_atom_densities()
        radius = s['radiusM']*100
        width = s['target']['filmThicknessM' if material.id == 1 else 'backingThicknessM']*100
        volume = np.pi*radius**2*width
        initial = {n:float(density*1e24*volume) for n,density in nuclides.items()}
        inventories.append(dict(cell=cell.id, atoms=initial))
        missing = sorted(set(nuclides)-names)
        omitted = []
        for name in nuclides:
            data = openmc.data.IncidentNeutron.from_hdf5(neutron_files[name])
            present = {r.type for n in chain.nuclides if n.name == name for r in n.reactions}
            for reaction, info in openmc.deplete.chain.REACTIONS.items():
                if reaction not in present and set(data.reactions).intersection(info.mts):
                    omitted.append(dict(nuclide=name,reaction=reaction,
                                        mts=sorted(int(mt) for mt in set(data.reactions).intersection(info.mts))))
        coverage.append(dict(cell=cell.id,missingNuclides=missing,omittedReactions=omitted))
        tally = openmc.Tally(name=f'activation_rates_{cell.id}')
        tally.filters = [openmc.CellFilter([cell]),openmc.ParticleFilter(['neutron'])]
        tally.nuclides = list(nuclides)
        tally.scores, tally.estimator = reactions, 'tracklength'
        m.tallies.append(tally)
    m.export_to_xml(directory)
    metadata = dict(backing=backing,chain=str(chain_path),chainSHA256=sha(chain_path),
                    sourceSHA256=sha(snapshot),codeSHA256=sha(__file__),coverage=coverage,
                    exporterSHA256=sha(Path(__file__).with_name('beam_target.py')),
                    inputSHA256={name:sha(directory/name) for name in ['source.json','geometry.xml','materials.xml','settings.xml','tallies.xml','transport.i']},
                    inventories=inventories, reactions=reactions,
                    outwardSigns=[-1 if isinstance(v,openmc.ZPlane) and v.z0 == 0 else 1 for v in surfaces],
                    qualified=False,scope='Native leakage and diagnostic activation. Coverage gates must pass before thermal or app publication.')
    (directory/'accounting-input.json').write_text(json.dumps(metadata,indent=2)+'\n')
    return metadata


def evolve(initial, production, chain, times):
    """Constant first-generation production with evaluated radioactive decay.

    This diagnostic excludes neutron reactions on activation products and parent
    depletion. Its coverage report prevents publication as a complete result.
    """
    if any(not np.isfinite(v) or v < 0 for v in [*initial.values(),*production.values(),*times]):
        raise ValueError('Inventories, production and times must be finite and nonnegative.')
    lookup = {n.name:n for n in chain.nuclides}
    names = set(initial)|set(production)
    pending = list(names)
    while pending:
        name = pending.pop()
        if name not in lookup:
            raise ValueError(f'Missing decay data: {name}')
        for mode in lookup[name].decay_modes:
            if mode.target is None:
                raise ValueError(f'Unresolved decay daughter: {name}')
            if mode.target not in names:
                names.add(mode.target);pending.append(mode.target)
    names = sorted(names); index = {n:i for i,n in enumerate(names)}
    size = len(names)
    matrix = np.zeros((size+1,size+1))
    for name,i in index.items():
        n = lookup[name]
        decay = np.log(2)/n.half_life if n.half_life else 0
        matrix[i,i] = -decay
        for mode in n.decay_modes:
            matrix[index[mode.target],i] += decay*mode.branching_ratio
        matrix[i,-1] = production.get(name,0)
    state = np.array([initial.get(n,0) for n in names]+[1.])
    output = []
    previous = 0
    for time in times:
        if time < previous:
            raise ValueError('Decay times must increase.')
        # Split at beam shutoff, even if a requested sample crosses it.
        if previous < 10 < time:
            state = expm_multiply(csc_matrix(matrix)*(10-previous),state)
            previous = 10
        if previous >= 10:
            matrix[:,-1] = 0
        state = expm_multiply(csc_matrix(matrix)*(time-previous),state)
        activities = {n:float(state[i]*np.log(2)/lookup[n].half_life)
                      for n,i in index.items() if lookup[n].half_life}
        output.append(dict(timeS=time,activityBq=activities,
            atoms={n:float(state[i]) for n,i in index.items()},
            emittedRecoverableW=sum(a*lookup[n].decay_energy*EV_J for n,a in activities.items())))
        previous = time
    return output


def summarize(directory):
    directory = Path(directory)
    meta = json.loads((directory/'accounting-input.json').read_text())
    if sha(meta['chain']) != meta['chainSHA256'] or sha(__file__) != meta['codeSHA256']:
        raise ValueError('Stale activation chain or accounting implementation.')
    if any(sha(directory/name) != value for name,value in meta['inputSHA256'].items()):
        raise ValueError('Stale native accounting inputs.')
    s = json.loads((directory/'source.json').read_text())
    chain = openmc.deplete.Chain.from_xml(meta['chain'])
    lookup = {n.name:n for n in chain.nuclides}
    rate = s['result']['neutronRateS']
    factor = rate*EV_J
    activation = []
    with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
        escaped = sp.get_tally(name='escaped_energy')
        heat = sp.get_tally(name='material_heating')
        leakage = (escaped.mean.reshape(-1,2)*np.array(meta['outwardSigns'])[:,None]).sum(axis=0)*factor
        if np.any(leakage < 0):
            raise ValueError('Outward leakage must be nonnegative for the vacuum boundary.')
        leakage_se = np.abs(escaped.std_dev.reshape(-1,2)).sum(axis=0)*factor
        deposition = float(heat.mean.sum()*factor)
        for inventory in meta['inventories']:
            tally = sp.get_tally(name=f"activation_rates_{inventory['cell']}")
            values = tally.mean.reshape(len(tally.nuclides),len(tally.scores))*rate
            production = {}
            for i,name in enumerate(tally.nuclides):
                if name not in lookup:
                    continue
                for reaction in lookup[name].reactions:
                    if reaction.target is None:
                        raise ValueError(f'Unresolved reaction daughter: {name} {reaction.type}')
                    production[reaction.target] = production.get(reaction.target,0)+values[i,tally.scores.index(reaction.type)]*reaction.branching_ratio
            known = {n:a for n,a in inventory['atoms'].items() if n in lookup}
            activation.append(dict(cell=inventory['cell'],productionAtomsS=production,
                reactionRatesS=values.tolist(),reactionRateSES=(tally.std_dev.reshape(values.shape)*rate).tolist(),
                nuclides=list(tally.nuclides),scores=list(tally.scores),
                diagnostic=evolve(known,production,chain,[0,1,5,10,11,15,60,3600,86400])))
    output = dict(**meta,neutronEscapeW=float(leakage[0]),photonEscapeW=float(leakage[1]),
        escapeConservativeSEW=leakage_se.tolist(),depositedW=deposition,
        sourceNeutronW=s['result']['neutronPowerW'],
        inferredNetReactionW=float(deposition+sum(leakage)-s['result']['neutronPowerW']),
        activation=activation, gaps=['Reaction-Q is inferred, not independently tallied.',
            'The supplied chain omits some evaluated transmutation channels.',
            'Diagnostic activation omits parent depletion and reactions on products.',
            'Recoverable decay emission is not deposited heat; photons can escape.'])
    (directory/'accounting-results.json').write_text(json.dumps(output,indent=2)+'\n')
    print(json.dumps({k:v for k,v in output.items() if k not in ['activation','inventories']},indent=2))
    return output


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source');parser.add_argument('directory')
    parser.add_argument('--backing',choices=['copper','stainless316'],required=True)
    parser.add_argument('--particles',type=int,default=10000)
    parser.add_argument('--seed',type=int,default=101)
    parser.add_argument('--chain',type=Path,default=DEFAULT_CHAIN)
    parser.add_argument('--summarize',action='store_true')
    args = parser.parse_args()
    if not args.summarize:
        prepare(args.source,args.directory,args.backing,args.particles,args.seed,args.chain)
        run(args.directory)
    summarize(args.directory)
