"""Use the retained carbon-isotope evaluations for their MT5 product yields."""
import io
import json
from pathlib import Path
import sys
import numpy as np
import openmc.data
import current_inventory_history as history
from current_inventory_transport import DATA, sha, verify
from lumped_products import fold, production_average, add_inelastic, inelastic_isomers
from activation_rates import read_cross_sections, group_average

CARBON={name:DATA/f'tendl-2025-selected/n-C0{mass}.tendl' for name,mass in (('C12','12'),('C13','13'))}


def fold_with_carbon(parents,paths,spectrum):
    records=fold(set(parents)-CARBON.keys(),paths,spectrum)
    flux=np.asarray(spectrum['flux']);errors=np.asarray(spectrum['fluxSE']);edges=np.asarray(spectrum['energyEdgesEV'])
    for name in sorted(set(parents)&CARBON.keys()):
        evaluation=openmc.data.endf.Evaluation(io.StringIO(CARBON[name].read_text()))
        neutron=read_cross_sections(paths[name])
        add_inelastic(records,name,inelastic_isomers(name,evaluation,edges),flux,errors)
        if 5 not in neutron.reactions:
            continue
        if (6,5) not in evaluation.section:
            raise ValueError('Missing evaluated carbon MT5 product yields.')
        xs=next(iter(neutron.reactions[5].xs.values()));reaction=openmc.data.Reaction.from_endf(evaluation,5)
        loss=flux@group_average(xs,edges)*1e-24;loss_se=errors@group_average(xs,edges)*1e-24
        production={};uncertainty={}
        for product in reaction.products:
            if product.particle in ('neutron','photon'):
                continue
            if not isinstance(product.yield_,openmc.data.Tabulated1D):
                raise ValueError('Require tabulated carbon product yields.')
            average=production_average(xs,product.yield_,edges)
            production[product.particle]=production.get(product.particle,0)+flux@average*1e-24
            uncertainty[product.particle]=uncertainty.get(product.particle,0)+errors@average*1e-24
        for i,row in enumerate(records):
            row[name]=dict(lossPerAtomS=float(loss[i]),lossConservativeSE=float(loss_se[i]),
                productionPerAtomS={n:float(v[i]) for n,v in production.items()},
                productionConservativeSE={n:float(v[i]) for n,v in uncertainty.items()})
    return records


def run(source,output):
    identities={str(p.resolve()):sha(p) for p in [Path(__file__),*CARBON.values()]}
    history.fold_lumped=fold_with_carbon
    history.run(source,output)
    verify(identities)
    path=Path(output)/'receipt.json';receipt=json.loads(path.read_text())
    receipt['inputSHA256'].update(identities)
    receipt['carbonScope']='Natural-carbon transport; separate TENDL-2025 C12/C13 activation and MT5 yields. This library difference is unresolved.'
    path.write_text(json.dumps(receipt,indent=2)+'\n')


if __name__=='__main__':run(sys.argv[1],sys.argv[2])
