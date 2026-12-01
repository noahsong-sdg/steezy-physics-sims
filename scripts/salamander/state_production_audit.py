"""Rank explicit evaluated metastable production without inventing state names."""
import argparse
import io
import json
from pathlib import Path
import zipfile
import numpy as np
import openmc.data
from activation_rates import group_average,read_cross_sections
from lumped_products import production_average
from reaction_energy import ARCHIVE,evaluations
from radiation_accounting import sha,EV_J


def run(base,backing,depth,output):
    base,output=Path(base),Path(output)
    if output.exists():raise FileExistsError(output)
    tag=f'n{depth}-r{1 if depth==8 else 2}-{101 if depth==8 else 202}'
    spectrum_path=base/f'activation-spectrum-{backing}-{tag}/spectrum-results.json'
    inventory_path=base/f'radiation-accounting-{backing}-final-101/accounting-input.json'
    library_path=base/'activation-data/activation-library-v3.xml'
    spectrum=json.loads(spectrum_path.read_text());inventories=json.loads(inventory_path.read_text())['inventories']
    flux=np.asarray(spectrum['flux']);errors=np.asarray(spectrum['fluxSE']);edges=np.asarray(spectrum['energyEdgesEV'])
    library=openmc.data.DataLibrary.from_xml(library_path);paths={n:e['path'] for e in library.libraries for n in e['materials']}
    rows=[];evaluated=[]
    with zipfile.ZipFile(ARCHIVE) as archive:
        index=evaluations(ARCHIVE)
        for layer,inventory in enumerate(inventories):
            for parent,count in inventory['atoms'].items():
                if parent not in index:continue
                evaluation=openmc.data.endf.Evaluation(io.StringIO(archive.read(index[parent]).decode()))
                evaluated.append(parent);neutron=None
                for mf,mt in evaluation.section:
                    if mf not in [9,10]:continue
                    stream=io.StringIO(evaluation.section[mf,mt]);head=openmc.data.endf.get_head_record(stream)
                    for _ in range(head[4]):
                        (qm,qi,za,lfs),function=openmc.data.endf.get_tab1_record(stream)
                        if lfs==0:continue
                        if mf==9:
                            if neutron is None:neutron=read_cross_sections(paths[parent])
                            total=next(iter(neutron.reactions[mt].xs.values()))
                            average=production_average(total,function,edges)
                        else:average=group_average(function,edges)
                        rates=(flux@average*1e-24)[layer*depth:(layer+1)*depth]
                        se=(errors@average*1e-24)[layer*depth:(layer+1)*depth]
                        births=float(rates.sum()*count/depth);uncertainty=float(se.sum()*count/depth)
                        excitation=qm-qi
                        rows.append(dict(layer=layer,parent=parent,mf=mf,mt=mt,productZA=int(za),lfs=int(lfs),
                            excitationEV=excitation,productionS=births,conservativeSEPerS=uncertainty,
                            excitationProductionW=births*excitation*EV_J,
                            identityResolved=False))
    rows.sort(key=lambda r:r['productionS'],reverse=True)
    inputs=[spectrum_path,inventory_path,library_path,ARCHIVE,Path(__file__),Path(__file__).with_name('activation_rates.py'),Path(__file__).with_name('lumped_products.py')]
    result=dict(qualified=False,backing=backing,depth=depth,initialParentsInspected=sorted(set(evaluated)),rows=rows,
        inputSHA256={str(p.resolve()):sha(p) for p in inputs},
        interpretation='Explicit MF9/MF10 initial-parent metastable production only. LFS is not an m ordinal. Excitation production is stored energy, not deposited heat. No bound on unreported branches, secondary parents, or unsampled flux groups.')
    output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('backing',choices=['copper','steel']);p.add_argument('output');p.add_argument('--depth',type=int,choices=[8,16],default=8);a=p.parse_args();run(a.base,a.backing,a.depth,a.output)
