"""Direct FNG AISI316 pilot; incomplete facility geometry prevents qualification.

INDC(NDS)-315, printed pp.14-16, 19-21, 25. All lengths are cm.
Run threshold reactions first: capture requires the omitted room return.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import numpy as np
import openmc
from published import XS, EXE


DEPTH=np.array([4.95,10.05,20.15,30.30,40.50,50.70,60.90])
MEASURED={'Al27':([5.94e-5,1.52e-5,1.70e-6,2.29e-7,3.66e-8,6.65e-9,2.60e-9],
                  [5.6,5.6,5.8,5.8,5.8,6.4,10.0]),
          'Fe56':([5.09e-5,1.28e-5,1.48e-6,1.93e-7,3.24e-8,5.61e-9,1.21e-9],
                  [5.5,5.5,6.3,6.7,6.3,7.1,16.0])}


def source_arrays(report):
    """Read three printed tables; repair only the visually checked OCR token."""
    arrays=[]
    for name in ['SIG','CDEDX','TDEDX']:
        raw=re.search(r'DATA '+name+r'/(.*?),50\*0\.0/',report,re.S).group(1)
        raw=raw.replace('1.Ill','1.111')
        values=np.array([float(x) for x in re.findall(r'\d+(?:\.\d*)?(?:E[+-]?\d+)?',raw)])
        if len(values)!=50 or not np.all(values>0):raise ValueError('Malformed source table '+name)
        arrays.append(values)
    return arrays


def source_bank(report, count, seed, literal=True):
    sigma,titanium,tritium=source_arrays(report)
    grid=np.arange(1,51)*.01;stopping=(48*titanium+4.5*tritium)/52.5
    rng=np.random.default_rng(seed);energy=[];cosine=[];left=count
    def interp(values,x):
        if not literal:return np.interp(x,grid,values)
        # Printed INTERP uses distance from the upper knot. Preserve it here.
        i=np.searchsorted(grid,x)
        return values[i-1]+(values[i]-values[i-1])*(grid[i]-x)/.01
    while left:
        size=max(1024,2*left);mu=rng.uniform(-1,1,size)
        # Printed NENE=23 proposes through .240; alternative stops at .230.
        ed=rng.uniform(.01,.24 if literal else .23,size);total=ed+17.589
        b=2.01410219*1.00866544*ed/total/25.20734546
        d=3.01602994*4.00260361/25.20734546*(1+2.01410219*17.589/(3.01602994*total))
        e=np.sqrt(d/b-1+mu**2);en=total*b*(mu+e)**2
        g=np.sqrt(b*d)*e/(en/total);prob=interp(sigma,ed)/g/interp(stopping,ed)
        if np.any(prob>1):raise ValueError('Source rejection envelope is invalid.')
        keep=np.flatnonzero(rng.random(size)<prob)[:left]
        energy.extend(en[keep]*1e6);cosine.extend(mu[keep]);left-=len(keep)
    mu=np.asarray(cosine);phi=rng.uniform(0,2*np.pi,count);sin=np.sqrt(1-mu**2)
    return [openmc.SourceParticle(r=(0,.001,0),u=(s*np.cos(p),m,s*np.sin(p)),E=e)
            for s,p,m,e in zip(sin,phi,mu,energy)]


def steel_material():
    steel=openmc.Material(name='FNG measured AISI316');steel.set_density('g/cm3',7.954)
    for name,value in [('B10',.00028),('B11',.00287)]:steel.add_nuclide(name,value,'wo')
    # This evaluated library supplies natural carbon as C0, not separate C12/C13.
    steel.add_nuclide('C0',.04,'wo')
    for name,value in [('Si',.41),('V',.16),('Cr',16.8),('Mn',1.14),
                       ('Fe',68.1),('Co',.14),('Ni',10.7),('Mo',2.12),('Cu',.09)]:
        steel.add_element(name,value,'wo')
    return steel


def detector_depths(nuclide):
    depths=DEPTH.copy()
    if nuclide=='Al27':depths[-1]=55.90
    return depths


def build(report_path,output,particles,seed,literal=True,bank_size=100000,variance_reduction=False,focused_windows=False):
    output=Path(output)
    if output.exists():raise FileExistsError(output)
    if focused_windows and not variance_reduction:raise ValueError('Focused windows require variance reduction.')
    report_path=Path(report_path);report=report_path.read_text();openmc.reset_auto_ids()
    steel=steel_material();copper=openmc.Material();copper.add_element('Cu',1);copper.set_density('g/cm3',8.94)
    water=openmc.Material();water.add_nuclide('H1',2);water.add_nuclide('O16',1);water.set_density('g/cm3',1)
    mats=openmc.Materials([steel,copper,water]);mats.cross_sections=str(XS)
    front=openmc.YPlane(y0=5.3);back=openmc.YPlane(y0=71.8)
    block=+front&-back&+openmc.XPlane(x0=-49.5)&-openmc.XPlane(x0=49.5)&+openmc.ZPlane(z0=-49.2)&-openmc.ZPlane(z0=49.2)
    boundary=openmc.Sphere(r=160,boundary_type='vacuum');cells=[];remaining=block
    detectors={};axis=openmc.YCylinder(r=.9)
    # Co-located virtual detectors share steel fill. They do not insert foil absorption.
    for nuclide in MEASURED:
        detectors[nuclide]=[]
        for depth in detector_depths(nuclide):
            key=round(float(depth),4)
            found=next((c for c,d in detectors.get('shared',[]) if d==key),None)
            if found is None:
                thickness=.1 if depth<25 else .2;center=5.3+depth
                region=-axis&+openmc.YPlane(y0=center-thickness/2)&-openmc.YPlane(y0=center+thickness/2)
                found=openmc.Cell(fill=steel,region=region);cells.append(found);remaining=remaining&~region
                detectors.setdefault('shared',[]).append((found,key))
            detectors[nuclide].append(found)
    cells.append(openmc.Cell(fill=steel,region=remaining));occupied=block
    # Central source target layers. The surrounding plumbing/support is not yet translated.
    target=-openmc.YCylinder(r=1.5)
    for low,high,material in [(0,.1,copper),(.1,.2,water),(.2,.32,steel)]:
        region=target&+openmc.YPlane(y0=low)&-openmc.YPlane(y0=high)
        cells.append(openmc.Cell(fill=material,region=region));occupied|=region
    cells.append(openmc.Cell(region=-boundary&~occupied))
    library=openmc.data.DataLibrary.from_xml(XS);tallies=[]
    for nuclide,mt in [('Al27',107),('Fe56',103)]:
        path=next(e['path'] for e in library.libraries if e['type']=='neutron' and nuclide in e['materials'])
        reaction=openmc.data.IncidentNeutron.from_hdf5(path)[mt].xs['294K']
        if variance_reduction and np.any(reaction.y[reaction.x<=1e6]>0):
            raise ValueError('The threshold-only cutoff would discard a nonzero detector response.')
        response=openmc.EnergyFunctionFilter(reaction.x,reaction.y)
        tally=openmc.Tally(name=nuclide);tally.filters=[openmc.CellFilter(detectors[nuclide]),response]
        tally.scores=['flux'];tallies.append(tally)
    output.mkdir(parents=True);bank=source_bank(report,bank_size,seed+10000,literal)
    source_path=(output/'source.h5').resolve();openmc.write_source_file(bank,source_path)
    settings=openmc.Settings();settings.run_mode='fixed source';settings.batches=40;settings.particles=particles
    settings.seed=seed;settings.source=openmc.FileSource(source_path);settings.output={'tallies':False}
    if variance_reduction:
        # Threshold-only pilot: responses vanish below 2.97 MeV. A 1 MeV
        # cutoff discards no scoring tracks (thermal upscatter cannot bridge it).
        settings.cutoff={'energy_neutron':1e6}
        mesh=openmc.RegularMesh();mesh.lower_left=(-49.5,5.3,-49.2);mesh.upper_right=(49.5,71.8,49.2);mesh.dimension=(1,14,1)
        lower=.25*np.exp(-np.linspace(0,66.5,14)/6)
        if focused_windows:
            mesh.dimension=(21,14,21)
            x=np.linspace(-49.5,49.5,22);z=np.linspace(-49.2,49.2,22)
            radius=np.hypot((x[1:]+x[:-1])[:,None]/2,(z[1:]+z[:-1])[None,:]/2)
            lower=.25*np.exp(radius[:,None,:]/10-np.linspace(0,66.5,14)[None,:,None]/4.5)
        settings.weight_windows=[openmc.WeightWindows(mesh,lower,upper_bound_ratio=5,max_split=20)]
    model=openmc.Model(openmc.Geometry(cells),mats,settings,openmc.Tallies(tallies));model.export_to_xml(output)
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    manifest=dict(qualified=False,histories=40*particles,seed=seed,bankSize=bank_size,literalPrintedSource=literal,
        varianceReduction=variance_reduction,focusedWindows=focused_windows,neutronCutoffEV=1e6 if variance_reduction else 0,
        reportTextSHA256=sha(report_path),codeSHA256=sha(__file__),sourceBankSHA256=sha(source_path),xsXMLSHA256=sha(XS),
        unresolved=['Full target plumbing, accelerator, support and room omitted','Virtual responses omit physical foil perturbation',
                    'ENDF/B-VII.1 responses replace report IRDF90','Printed source interpolation and upper interval ambiguous',
                    'Deep-detector tally precision and independent history/source-bank convergence required'],
        scope='Direct AISI316 threshold-reaction pilot, not alloy or device validation. Per original 4pi source neutron, no fitted scale.')
    (output/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')


def compare(output):
    output=Path(output);manifest=json.loads((output/'manifest.json').read_text());rows=[]
    with openmc.StatePoint(output/'statepoint.40.h5') as state:
        for nuclide,(observed,percent) in MEASURED.items():
            tally=state.get_tally(name=nuclide)
            for depth,mean,se,measurement,error in zip(detector_depths(nuclide),tally.mean.ravel(),tally.std_dev.ravel(),observed,percent):
                volume=np.pi*.9**2*(.1 if depth<25 else .2)
                rows.append(dict(nuclide=nuclide,depthCM=float(depth),measured=measurement,measuredTotalErrorPercent=error,
                    calculated=float(mean/volume),calculatedSE=float(se/volume),ratio=float(mean/volume/measurement)))
    result=dict(manifest,rows=rows,normalization='10^24 reactions per foil isotope atom per source neutron: flux[cm^-2] times microscopic response[barn].')
    (output/'comparison.json').write_text(json.dumps(result,indent=2)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('report');p.add_argument('output');p.add_argument('--particles',type=int,default=25000)
    p.add_argument('--seed',type=int,default=101);p.add_argument('--bank-size',type=int,default=100000);p.add_argument('--intended-source',action='store_true');p.add_argument('--variance-reduction',action='store_true');p.add_argument('--focused-windows',action='store_true');a=p.parse_args()
    if min(a.particles,a.seed,a.bank_size)<=0:p.error('Positive histories, seed and bank size required.')
    build(a.report,a.output,a.particles,a.seed,not a.intended_source,a.bank_size,a.variance_reduction,a.focused_windows)
    os.environ['OPENMC_CROSS_SECTIONS']=str(XS);os.environ['OMP_NUM_THREADS']='1'
    openmc.run(cwd=a.output,openmc_exec=EXE,threads=1,geometry_debug=True);compare(a.output)
