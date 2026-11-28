"""Run public IAEA OKTAVIAN decks without fitting measured leakage spectra."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import numpy as np
import openmc

XS=Path('/Users/noahs/Developer/SALAMANDER/cross_sections/endfb-vii.1-hdf5/cross_sections.xml')
EXE='/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc'


def card(text,name):
    match=re.search(r'^'+re.escape(name)+r'\s+(.+?)(?=^\S|\Z)',text,re.M|re.S|re.I)
    if not match: raise ValueError(f'Missing MCNP card {name}')
    return match.group(1)


def materials(text):
    result=[]
    for number in [1,2]:
        density=re.search(r'^\d+\s+'+str(number)+r'\s+(-[\d.]+)',text,re.M)
        m=openmc.Material(material_id=number,name=f'Published MCNP material {number}')
        m.set_density('g/cm3',-float(density.group(1)))
        words=card(text,f'm{number}').split()
        for zaid,fraction in zip(words[::2],words[1::2]):
            value=float(fraction);za=int(zaid.split('.')[0]);z,a=divmod(za,1000)
            m.add_nuclide(openmc.data.ATOMIC_SYMBOL[z]+str(a),abs(value),'wo' if value<0 else 'ao')
        m.temperature=293.15;result.append(m)
    return openmc.Materials(result)


def build(root,output,element,particles,seed):
    root,output=Path(root),Path(output)
    if output.exists(): raise FileExistsError(output)
    deck=root/f'jade_open_benchmarks/inputs/Oktavian/Oktavian_{element}'
    text=(deck/f'mcnp/Oktavian_{element}.i').read_text()
    mats=materials(text);mats.cross_sections=str(XS)
    geometry=openmc.Geometry.from_xml(deck/'openmc/geometry.xml',materials=mats)
    # The published XML includes the MCNP graveyard outside its vacuum surface.
    geometry.root_universe.remove_cell(geometry.get_all_cells()[6])
    distribution=text.split('#        si1             sp1')[1].split('\nc')[0]
    pairs=np.array([[float(x) for x in line.split()] for line in distribution.splitlines() if line.strip()])
    if pairs[0,1]!=0 or not np.all(np.diff(pairs[:,0])>0): raise ValueError('Source histogram is malformed.')
    edges=pairs[:,0]*1e6;weights=pairs[1:,1];weights=weights/weights.sum()
    energy=openmc.stats.Tabular(edges,np.r_[weights/np.diff(edges),0],interpolation='histogram')
    settings=openmc.Settings();settings.run_mode='fixed source';settings.batches=40;settings.particles=particles
    settings.seed=seed;settings.photon_transport=True;settings.electron_treatment='led';settings.output={'tallies':False}
    cutoff=card(text,'cut:n').split('$')[0].split()
    if len(cutoff)<2 or cutoff[0].lower()!='j': raise ValueError('Unsupported published neutron cutoff card.')
    settings.cutoff={'energy_neutron':float(cutoff[1])*1e6}
    settings.source=openmc.IndependentSource(space=openmc.stats.Point((0,0,0)),angle=openmc.stats.Isotropic(),energy=energy)
    tallies=[];groups={}
    for particle,number in [('neutron',21),('photon',41)]:
        upper=np.array([float(v) for v in card(text,f'e{number}').split()])
        edges=np.r_[0,upper]*1e6;groups[particle]=edges.tolist()
        t=openmc.Tally(name=particle+' leakage');t.filters=[openmc.SurfaceFilter(geometry.get_all_surfaces()[6]),openmc.ParticleFilter([particle]),openmc.EnergyFilter(edges)]
        t.scores=['current'];tallies.append(t)
    model=openmc.Model(geometry,mats,settings,openmc.Tallies(tallies))
    output.mkdir(parents=True);model.export_to_xml(directory=output)
    sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    manifest=dict(schemaVersion=1,qualified=False,element=element,seed=seed,histories=40*particles,
                  iaeaCommit='998852ecbe0aa3c9e5c957ffa6d5256d5325ed41',groups=groups,
                  neutronCutoffEV=settings.cutoff['energy_neutron'],
                  sourceFiles={str(p.relative_to(root)):sha(p) for p in deck.rglob('*') if p.is_file()},
                  xsXMLSHA256=sha(XS),codeSHA256=sha(Path(__file__)),
                  scope='Published sphere leakage test. MCNP composition replaces placeholder XML. No fit, no alloy or device qualification. Local electron deposition; electron bremsstrahlung omitted.')
    (output/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    return model


def align_spectrum(edges,mean,error,measured,particle):
    """JADE CSV uses photon LOWER edges, but neutron UPPER edges."""
    if len(measured)!=len(mean) or len(edges)!=len(mean)+1:
        raise ValueError('Measurement and tally group counts differ.')
    records=[]
    for i,row in enumerate(measured):
        if not np.isclose(float(row['Energy']),edges[i+1],rtol=1e-4,atol=1e-5):
            raise ValueError('Energy bins differ.')
        # First neutron interval has no supported lower edge in the tally.
        # Last photon interval extends beyond the tally upper energy.
        if (particle=='neutron' and i==0) or (particle=='photon' and i==len(mean)-1):continue
        j=i+1 if particle=='photon' else i
        divisor=np.log(edges[j+1]/edges[j]) if particle=='neutron' else edges[j+1]-edges[j]
        observed=float(row['Value']);calculated=mean[j]/divisor
        records.append(dict(lowerMeV=edges[j],upperMeV=edges[j+1],measured=observed,
            reportedErrorValue=float(row['Error']),calculated=calculated,calculatedSE=error[j]/divisor,
            ratio=calculated/observed if observed>0 else None))
    return records


def compare(root,output):
    root,output=Path(root),Path(output);manifest=json.loads((output/'manifest.json').read_text());rows={}
    with openmc.StatePoint(output/'statepoint.40.h5') as state:
        for particle,label in [('neutron','Neutron'),('photon','Gamma')]:
            path=root/f'jade_open_benchmarks/exp_results/Oktavian/Oktavian_{manifest["element"]} {label} flux.csv'
            with path.open() as stream: measured=list(csv.DictReader(stream))
            edges=np.array(manifest['groups'][particle])/1e6
            t=state.get_tally(name=particle+' leakage');mean=t.mean.ravel();error=t.std_dev.ravel()
            rows[particle]=align_spectrum(edges,mean,error,measured,particle)
    result=dict(manifest,schemaVersion=3,spectra=rows,normalization='Neutron current per natural-log lethargy; photon current per MeV; both per source neutron. Photon CSV energies are lower edges; neutron CSV energies are upper edges. Unsupported first neutron and last photon intervals omitted. Reported experimental errors retained without a confidence/covariance assumption. No statistical acceptance test.')
    (output/'comparison-v3.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root');p.add_argument('output');p.add_argument('--element',default='Cu',choices=['Cu','Cr']);p.add_argument('--particles',type=int,default=2500);p.add_argument('--seed',type=int,default=101);a=p.parse_args()
    if a.particles<=0 or a.seed<=0: p.error('Positive histories and seed required.')
    build(a.root,a.output,a.element,a.particles,a.seed)
    os.environ['OPENMC_CROSS_SECTIONS']=str(XS);os.environ['OMP_NUM_THREADS']='1'
    openmc.run(cwd=a.output,openmc_exec=EXE,threads=1,geometry_debug=True)
    compare(a.root,a.output)
