"""Pinned ESTAR stopping tables and explicit low-energy range hypotheses."""
import json
from pathlib import Path
import re
import sys
import urllib.request
import numpy as np
from current_inventory_transport import sha

REPOSITORY='https://api.github.com/repos/Geant4/geant4/commits/master'
SOURCE='source/processes/electromagnetic/standard/src/G4ESTARStopping.cc'


def fetch(folder):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    revision=json.loads(urllib.request.urlopen(REPOSITORY,timeout=30).read())['sha']
    url=f'https://raw.githubusercontent.com/Geant4/geant4/{revision}/{SOURCE}'
    raw=urllib.request.urlopen(url,timeout=30).read();path=folder/'G4ESTARStopping.cc';path.write_bytes(raw)
    text=raw.decode()
    def array(name):
        match=re.search(r'\b'+name+r'\[25\]\s*=\s*\{([^}]+)\}',text)
        if not match:raise ValueError('Missing explicit 25-point ESTAR table: '+name)
        values=[float(s) for s in match[1].replace('\n','').split(',') if s.strip()]
        if len(values)!=25 or min(values)<=0:raise ValueError('Invalid ESTAR table.')
        return values
    tables={}
    for index,name in re.findall(r'name\[(\d+)\]\s*=\s*"([^"]+)"',text):
        tables[name]=array('e'+index)
    record=dict(revision=revision,url=url,sourceSHA256=sha(path),energyMeV=array('T0'),tables=tables,
        licenseURL=f'https://raw.githubusercontent.com/Geant4/geant4/{revision}/LICENSE',
        units='Total electron mass stopping power, MeV cm2/g. Data from Geant4 ESTAR tables.',
        acknowledgment='Geant4 Collaboration; G4ESTARStopping data from the NIST database. No Geant4 particle transport is run here.')
    (folder/'tables.json').write_text(json.dumps(record,indent=2)+'\n')


def load_tables(path):
    path=Path(path);data=json.loads(path.read_text())
    if sha(path.parent/'G4ESTARStopping.cc')!=data['sourceSHA256']:
        raise ValueError('Changed published stopping tables.')
    return data


class StoppingCurve:
    def __init__(self,energy_ev,mass_stopping,density,scale=1.,low_energy='sqrt',points=4096):
        x=np.asarray(energy_ev);s=np.asarray(mass_stopping)
        if x.ndim!=1 or s.ndim!=1 or len(x)<2 or len(x)!=len(s) or (x<=0).any() or not np.isfinite(np.r_[x,s,density,scale]).all() or min(density,scale)<=0 or (s<=0).any() or (np.diff(x)<=0).any():
            raise ValueError('Require positive finite stopping data and increasing energies.')
        if low_energy not in ('sqrt','constant'):raise ValueError('Unknown low-energy stopping hypothesis.')
        self.energy=np.unique(np.r_[0.,np.geomspace(x[0],x[-1],points),x])
        values=np.exp(np.interp(np.log(self.energy[1:]),np.log(x),np.log(s)))*density*scale
        e=self.energy[1:];p=np.log(values[1:]/values[:-1])/np.log(e[1:]/e[:-1]);q=1-p
        factors=np.log(e[1:]/e[:-1]);integral=np.empty_like(q)
        near=abs(q)<1e-10
        integral[near]=e[:-1][near]/values[:-1][near]*factors[near]
        integral[~near]=e[:-1][~near]/values[:-1][~near]*np.expm1(q[~near]*factors[~near])/q[~near]
        self.low=low_energy;self.minimum=e[0];self.low_range=e[0]/values[0]*(2 if low_energy=='sqrt' else 1)
        self.distance=np.r_[0.,self.low_range,self.low_range+np.cumsum(integral)]
        self.low_energies=np.r_[0.,np.geomspace(1e-6,e[0],2048)[:-1]]
        low_ranges=self.low_range*(self.low_energies/e[0])**(.5 if low_energy=='sqrt' else 1.)
        self.energy=np.r_[self.low_energies,self.energy[1:]];self.distance=np.r_[low_ranges,self.distance[1:]]

    def range_cm(self,energy):
        energy=np.asarray(energy)
        if (energy<0).any() or (energy>self.energy[-1]).any() or not np.isfinite(energy).all():
            raise ValueError('Electron energy outside the retained range table.')
        return np.interp(energy,self.energy,self.distance)

    def after(self,energy,distance):
        if not np.isfinite(distance).all() or (np.asarray(distance)<0).any():
            raise ValueError('Path length must be finite and nonnegative.')
        return np.interp(np.maximum(0,self.range_cm(energy)-distance),self.distance,self.energy)


if __name__=='__main__':fetch(sys.argv[1])
