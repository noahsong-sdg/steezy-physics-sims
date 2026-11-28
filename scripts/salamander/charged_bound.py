"""Bound unknown charged deposition without assuming a particle range."""
import argparse
import json
from pathlib import Path
import openmc.data
import openmc.deplete
from decay_envelope import envelope,resistance,cell_deposition_bound
from lumped_products import fold
from radiation_accounting import sha
from spatial_decay import verify_dependencies


def run(parent,chain_path,library_path,spectrum_path,rates_path,priority_path,output):
    parent=Path(parent);output=Path(output)
    if output.exists():raise FileExistsError(output)
    priority=json.loads(Path(priority_path).read_text());verify_dependencies(priority,Path(priority_path).parent)
    expected=[Path(chain_path),Path(library_path),Path(spectrum_path),Path(rates_path),parent/'accounting-input.json']
    if any(priority['inputSHA256'].get(str(p))!=sha(p) for p in expected):
        raise ValueError('The rare-path bound belongs to different inputs.')
    if priority['conditionalOmissionProbabilityUpper']>1e-9:raise ValueError('The omitted-event gate fails.')
    manifest_path=Path(library_path).with_suffix('.json');manifest=json.loads(manifest_path.read_text())
    if any(sha(row['path'])!=row['sha256'] for row in manifest['files'].values()):
        raise ValueError('Stale activation cross sections.')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    rates=json.loads(Path(rates_path).read_text());spectrum=json.loads(Path(spectrum_path).read_text())
    initial=json.loads((parent/'accounting-input.json').read_text())['inventories']
    source=json.loads((parent/'source.json').read_text());depth=spectrum['depth']
    library=openmc.data.DataLibrary.from_xml(library_path)
    paths={n:entry['path'] for entry in library.libraries for n in entry['materials']}
    names={n for row in initial for n in row['atoms'] if n!='C0'};lumped=fold(names,paths,spectrum)
    regions=[]
    for i,row in enumerate(rates['rates']):
        atoms={n:a/depth for n,a in initial[i//depth]['atoms'].items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0');atoms.update({n:carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ['C12','C13']})
        low,high=[z/100 for z in spectrum['depthEdgesCM'][i:i+2]]
        # Retain every possible primary fusion alpha from the start. Removing
        # tritium consumption and retaining helium both increase this bound.
        alphas=0
        if i<depth:
            alphas=source['beam']['exposureS']*sum(source['result']['particleRateS']*b['probability']*
                max(0,min(high,b['z1M'])-max(low,b['z0M']))/(b['z1M']-b['z0M']) for b in source['bins'])
            atoms['He4']=atoms.get('He4',0)+alphas
        high_rates={n:{r:v+5*rates['conservativeSE'][i][n][r] for r,v in channels.items()} for n,channels in row.items()}
        high_lumped={n:dict(lossPerAtomS=p['lossPerAtomS'],productionPerAtomS={product:v+5*p['productionConservativeSE'][product]
            for product,v in p['productionPerAtomS'].items()}) for n,p in lumped[i].items()}
        bounded=envelope(chain,atoms,high_rates,high_lumped,source['beam']['exposureS'])
        regions.append(dict(z0M=low,z1M=high,retainedPrimaryFusionAlphas=alphas,**bounded))
    charged=sum(r['chargedEmissionUpperW'] for r in regions);photons=sum(r['photonEmissionUpperW'] for r in regions)
    rth=resistance(source)
    result=dict(qualified=False,regions=regions,chargedEmissionUpperW=charged,photonEmissionUpperW=photons,
        frontThermalResistanceKPerW=rth,fixedFrontChargedSourceSteadyRiseK=charged*rth,
        chargedCellComparison=[cell_deposition_bound(source,charged,n,n) for n in [8,16,32,64]],
        appChargedCellComparison=cell_deposition_bound(source,charged,8,64),
        appAllDecayCellComparison=cell_deposition_bound(source,charged+photons,8,64),
        conditionalOmissionProbabilityUpper=priority['conditionalOmissionProbabilityUpper'],
        scope='Time-uniform known-state emission. Giving every thermal cell the entire emission bound continuously bounds any cell-averaged deposition history in the fixed linear 1D model. Conditional on the supplied five-SE rate envelope and chain branches. Not a particle-range calculation or a simultaneous confidence interval.',
        limitations=['Missing reaction branches remain outside this bound.','The omitted-event gate is probabilistic, not a deterministic missing-energy bound.',
            'Thermal coefficients are the app scenario inputs, not measured alloy properties.',
            'The cellwise bound does not bound unresolved microscopic hotspots and grows with mesh resolution.'],
        inputSHA256={str(p):sha(p) for p in [*expected,Path(priority_path),manifest_path,parent/'source.json',Path(__file__),
            Path(__file__).with_name('decay_envelope.py'),Path(__file__).with_name('spatial_decay.py')]})
    output.write_text(json.dumps(result,indent=2)+'\n');return result


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ['parent','chain','library','spectrum','rates','priority','output']:parser.add_argument(name)
    args=parser.parse_args();run(args.parent,args.chain,args.library,args.spectrum,args.rates,args.priority,args.output)
