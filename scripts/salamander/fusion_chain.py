"""Audit a fusion chain against ENDF reaction and breakup records.

Retain the evaluated FNS isomer branches. Supplement missing channels from the
actual transport evaluation, rather than substituting zero production rates.
"""
import argparse
import io
import json
import os
from pathlib import Path
import zipfile
import openmc.data
import openmc.deplete
from reaction_energy import ARCHIVE, evaluations, reaction_q
from radiation_accounting import sha

DATA = Path(os.environ.get('MASS_SPINNER_ACTIVATION_DATA', '/Users/noahs/Developer/fusion-framework-benchmark/activation-data'))
FNS = DATA/'chain_tendl_2025_endf80_fns.xml'


def daughter(parent,reaction):
    z,a,_ = openmc.data.zam(parent)
    da,dz = openmc.data.DADZ[reaction]
    return openmc.data.gnds_name(z+dz,a+da)


def supplement(chain, parent, evaluation):
    """Map raw MTs to physical channels, including inelastic breakup bins."""
    nuclide = chain[parent]
    lookup = {n.name for n in chain.nuclides}
    physical = {}
    reverse = {mt:name for name,info in openmc.deplete.chain.REACTIONS.items() for mt in info.mts}
    for mf,mt in sorted(evaluation.section):
        if mf != 3:
            continue
        info,_ = reaction_q(evaluation,mt)
        channel = reverse.get(info['breakup'] or mt)
        if channel is None:
            continue
        physical.setdefault(channel,[]).append(dict(mt=mt,**info))
    additions = []
    for channel,records in physical.items():
        if not any(r.type==channel for r in nuclide.reactions):
            target = daughter(parent,channel)
            if target not in lookup:
                raise ValueError(f'Missing physical daughter: {parent} {channel} -> {target}')
            q = records[0]['qmEV']
            if any(r['qmEV'] != q for r in records):
                raise ValueError(f'Ambiguous ground-state Q for {parent} {channel}')
            nuclide.add_reaction(channel,target,q,1.)
            additions.append(dict(parent=parent,reaction=channel,target=target,qEV=q))
    return physical,additions


def build(parent_directory, output, base_chain=FNS):
    parent_directory,output = Path(parent_directory),Path(output)
    chain = openmc.deplete.Chain.from_xml(base_chain)
    openmc.reset_auto_ids()
    materials = openmc.Materials.from_xml(parent_directory/'materials.xml')
    names = {name for m in materials for name in m.get_nuclides()}
    carbon = 'C0' in names
    if carbon:
        names.remove('C0');names.update(['C12','C13'])
    index = evaluations(ARCHIVE)
    mappings,additions = {},[]
    with zipfile.ZipFile(ARCHIVE) as archive:
        for name in sorted(names):
            if name not in index:
                # Carbon isotope data are supplied by the selected TENDL library.
                continue
            evaluation = openmc.data.endf.Evaluation(io.StringIO(archive.read(index[name]).decode()))
            mappings[name],new = supplement(chain,name,evaluation)
            additions.extend(new)
    # Re-read to rebuild chain-wide reaction indexes after adding channels.
    if output.exists():
        raise FileExistsError(output)
    chain.export_to_xml(output)
    checked = openmc.deplete.Chain.from_xml(output)
    metadata = dict(chainSHA256=sha(output),baseChainSHA256=sha(base_chain),endfArchiveSHA256=sha(ARCHIVE),
        codeSHA256=sha(__file__),addedChannels=additions,rawReactionMappings=mappings,
        carbonIsotopes={n:f for n,f in openmc.data.NATURAL_ABUNDANCE.items() if n in ['C12','C13']} if carbon else {},
        initialNuclides=sorted(names),nuclideCount=len(checked.nuclides),qualified=False,
        scope='Transport-evaluation channel coverage, with FNS branches. Spectrum-specific branch collapse and product reaction rates still require verification.')
    output.with_suffix('.json').write_text(json.dumps(metadata,indent=2)+'\n')
    print(json.dumps({k:v for k,v in metadata.items() if k!='rawReactionMappings'},indent=2))
    return checked,metadata


if __name__ == '__main__':
    p=argparse.ArgumentParser();p.add_argument('parent');p.add_argument('output');p.add_argument('--base-chain',default=FNS);args=p.parse_args()
    build(args.parent,args.output,args.base_chain)
