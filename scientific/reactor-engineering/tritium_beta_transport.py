"""Finite-path tritium beta deposition under explicit stopping and angular hypotheses."""
import gzip
import json
from pathlib import Path
import sys
import numpy as np
import openmc
import openmc.deplete
from electron_stopping import StoppingCurve, load_tables
from current_inventory_transport import ROOT, PARENT, sha, verify
from current_decay_photons import load_history
from radiation_accounting import EV_J


def gauss(order,low,high):
    nodes,weights=np.polynomial.legendre.leggauss(order)
    return low+(nodes+1)*(high-low)/2,weights*(high-low)/2


def beta_spectrum(endpoint,order):
    energy,weight=gauss(order,0.,endpoint)
    mass=510998.95;momentum=np.sqrt(energy*(energy+2*mass));total=energy+mass
    eta=2/137.035999084*total/momentum
    fermi=2*np.pi*eta/(-np.expm1(-2*np.pi*eta))
    weight*=momentum*total*(endpoint-energy)**2*fermi;weight/=weight.sum()
    return energy,weight


def stopping_curves(materials,data,scale,low):
    energy=np.asarray(data['energyMeV'])*1e6;selected=energy<=25000.
    # Include the first source knot above the tritium endpoint.
    energy=energy[selected];curves={};details={}
    for cell,material in materials.items():
        densities=material.get_nuclide_atom_densities()
        mass=sum(a*openmc.data.atomic_mass(n) for n,a in densities.items())
        if cell=='film':
            if set(densities)!={'Li7','H3'} or not np.isclose(densities['Li7'],densities['H3'],rtol=1e-12):
                raise ValueError('The retained LiH proxy requires stoichiometric Li7-H3.')
            ratio=(6.941+1.00794)/(openmc.data.atomic_mass('Li7')+openmc.data.atomic_mass('H3'))
            stopping=np.asarray(data['tables']['G4_LITHIUM_HYDRIDE'])[selected]*ratio
            details[cell]=dict(proxy='LiH electronic structure; explicit isotope-mass correction',massCorrection=ratio)
        else:
            fractions={}
            for n,a in densities.items():
                symbol=openmc.data.ATOMIC_SYMBOL[openmc.data.zam(n)[0]]
                fractions[symbol]=fractions.get(symbol,0)+a*openmc.data.atomic_mass(n)/mass
            stopping=sum(w*np.asarray(data['tables']['G4_'+symbol])[selected] for symbol,w in fractions.items())
            details[cell]=dict(elementalMassFractions=fractions)
        density=float(material.get_mass_density())
        curves[cell]=StoppingCurve(energy,stopping*1e6,density,scale,low)
        details[cell]['densityGCM3']=density
    return curves,details


def fractions(curves,film_cm,backing_cm,low,high,endpoint,orders):
    ne,nmu,nz=orders;energy,ew=beta_spectrum(endpoint,ne);mu,mw=gauss(nmu,-1.,1.);z,zw=gauss(nz,low,high)
    zw/=high-low;weights=ew[:,None,None]*mw[None,:,None]/2*zw[None,None,:]
    shape=(ne,nmu,nz);kinetic=np.broadcast_to(energy[:,None,None],shape).copy()
    position=np.broadcast_to(z[None,None,:],shape).copy();direction=np.broadcast_to(mu[None,:,None],shape)
    backing=position>=film_cm;deposition=np.zeros(2);escape=0.;initial=float(np.sum(weights*kinetic))
    for _ in range(2):
        for material_index,name in enumerate(('film','backing')):
            # Separate the two starting-material steps; crossing is processed
            # on the next outer iteration, not twice within this iteration.
            if material_index==0:starting_backing=backing.copy();remaining=kinetic.copy()
            active=(remaining>0)&(starting_backing==bool(material_index))
            if not active.any():continue
            boundary=np.where(direction[active]>0,film_cm+backing_cm if material_index else film_cm,film_cm if material_index else 0.)
            path=abs(boundary-position[active])/abs(direction[active])
            after=curves[name].after(remaining[active],path)
            deposition[material_index]+=float(np.sum(weights[active]*(remaining[active]-after)))
            kinetic[active]=after;position[active]=boundary
            external=(boundary==0.)|(boundary==film_cm+backing_cm)
            escape+=float(np.sum(weights[active][external]*after[external]))
            local=kinetic[active];local[external]=0.;kinetic[active]=local
            backing[active]=not bool(material_index)
    if np.max(kinetic)>0 or not np.isclose(deposition.sum()+escape,initial,rtol=1e-12,atol=1e-18):
        raise ValueError('Finite-path electron energy does not close.')
    return np.r_[deposition,escape]/initial


def run(backing,output):
    output=Path(output).resolve();output.mkdir(exist_ok=False)
    table_path=ROOT/'output/electron-stopping-data-20261201/tables.json';data=load_tables(table_path)
    parent=PARENT/f'{backing}-r4-z16-s101';openmc.reset_auto_ids()
    model=openmc.Model.from_xml(*(parent/f'{n}.xml' for n in ('geometry','materials','settings','tallies')))
    materials={c.name:c.fill for c in model.geometry.get_all_cells().values() if c.name in ('film','backing')}
    source_path=parent/'baseline/source.json';source=json.loads(source_path.read_text())
    assembly_path=parent/'assembly-input.json'
    radius_cm=json.loads(assembly_path.read_text())['targetRadiusM']*100
    thickness=source['target']['filmThicknessM']*100;backing_thickness=source['target']['backingThicknessM']*100
    paths=[Path(__file__).resolve(),Path(__file__).with_name('electron_stopping.py'),Path(__file__).with_name('current_decay_photons.py'),
        table_path.parent/'G4ESTARStopping.cc',table_path,source_path,assembly_path,parent/'materials.xml',
        ROOT/'docs/requirements/studies/S-02-ISOMER-ELECTRON-CONTROLS.md']
    inventories=[];chain=None
    for seed in (707,808):
        suffix='-v3' if backing=='stainless316' else ''
        receipt_path=ROOT/f'output/current-inventory-history-{backing}-s{seed}{suffix}-20261130/receipt.json';paths.append(receipt_path)
        for level in (1,2):
            receipt,row,history=load_history(receipt_path,level)
            if chain is None:chain=openmc.deplete.Chain.from_xml(receipt['chain'])
            inventories.append(dict(seed=seed,energyRefinement=level,regions=history['regions']))
    node=chain['H3'];endpoints=node.sources['electron'].x
    if len(endpoints)!=1 or endpoints[0]<=0:raise ValueError('Require one evaluated tritium beta endpoint.')
    endpoint=float(endpoints[0]);decay=np.log(2)/node.half_life
    e,w=beta_spectrum(endpoint,192);shape_mean=float(e@w)
    mean_error=abs(shape_mean/node.decay_energy-1)
    if mean_error>.02:raise ValueError('The assumed beta shape fails its evaluated mean-energy check.')
    identities={str(p):sha(p) for p in paths};cases=[]
    for low in ('sqrt','constant'):
        for scale in (.5,1.,2.):
            curves,details=stopping_curves(materials,data,scale,low)
            levels=[]
            for orders in ((48,24,4),(96,48,8),(192,96,16)):
                spatial=inventories[0]['regions'][:32]
                profile=np.asarray([fractions(curves,thickness,backing_thickness,r['z0CM'],r['z1CM'],endpoint,orders) for r in spatial])
                results=[]
                for inventory in inventories:
                    for time_s in (10.,15.):
                        powers=[];nontritium=0.
                        for r in inventory['regions']:
                            sample=next(s for s in r['samples'] if s['timeS']==time_s)
                            powers.append(max(0.,sample['atoms'].get('H3',0.))*decay*node.decay_energy*EV_J)
                            nontritium+=sample['emittedRecoverableW']
                        emission=sum(powers);account=(np.asarray(powers).reshape(2,32).sum(axis=0)[:,None]*profile).sum(axis=0)
                        results.append(dict(seed=inventory['seed'],energyRefinement=inventory['energyRefinement'],timeS=time_s,
                            tritiumEmissionW=emission,filmW=float(account[0]),backingW=float(account[1]),targetEscapeW=float(account[2]),
                            remainingRecoverableEmissionW=max(0.,nontritium-emission)))
                levels.append(dict(orders=orders,profile=profile.tolist(),results=results))
                print(backing,low,scale,orders,'COMPLETE',flush=True)
            change=float(np.max(abs(np.asarray(levels[-1]['profile'])-levels[-2]['profile'])))
            maximum_range=max(float(c.range_cm(endpoint)) for c in curves.values())
            cases.append(dict(lowEnergy=low,stoppingScale=scale,materials=details,levels=levels,
                maximumRangeCM=maximum_range,outerEdgeSourceFractionUpper=1-max(0.,1-maximum_range/radius_cm)**2,
                maximumFractionRefinementDifference=change,numericalPassed=change<.005))
    verify(identities)
    result=dict(status='CONDITIONAL_NUMERICAL_PASS' if all(c['numericalPassed'] for c in cases) else 'NUMERICAL_LIMIT',
        backing=backing,qualified=False,appIntegrationAllowed=False,endpointEV=endpoint,targetRadiusCM=radius_cm,evaluatedMeanEV=node.decay_energy,shapeMeanEV=shape_mean,
        relativeMeanDifference=mean_error,subKeVEnergyFraction=float(np.sum(e[e<1000]*w[e<1000])/(e@w)),
        cases=cases,inputSHA256=identities,stoppingSource=dict(url=data['url'],revision=data['revision'],sha256=data['sourceSHA256']),
        scope='Straight-path isotropic electron CSDA in two planar layers. LiH-to-LiT proxy. No multiple scattering, backscatter, bremsstrahlung relocation, radial-edge transport, or non-tritium charged transport. Not measured device validation.')
    (output/'result.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':run(sys.argv[1],sys.argv[2])
