"""Independent depth and load refinement for the explicit synthetic mount."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from plastic_structure import PlasticStructure
from rust_assembly import ROOT as NATIVE_ROOT

MATERIAL=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,hardeningPa=1e9,yieldTableKPa=[[200,10e6],[600,10e6]])


def run(output):
    output=Path(output)
    if output.exists():raise FileExistsError(output)
    output.mkdir(parents=True);records=[]
    for nr,nz,steps in [(96,96,16),(96,64,32)]:
        model=PlasticStructure(np.linspace(0,.02,nr+1),np.linspace(0,.002,nz+1),nz//2,
            dict(film=MATERIAL,backing=MATERIAL),'back-spring',300,1e13,1e13,.004)
        dissipation=0
        for index,t in enumerate(np.linspace(300,350,steps+1)[1:]):
            result=model.solve(np.full((nr,nz),t));dissipation+=result['plasticDissipationIncrementJ']
            print(nr,nz,steps,index+1,result['relativeFreeForceResidual'],flush=True)
        record={k:v for k,v in result.items() if k!='cellVonMisesPa'}
        record.update(radialCells=nr,depthCells=nz,steps=steps,dissipationJ=dissipation)
        records.append(record)
        result=dict(qualified=False,status='complete' if len(records)==2 else 'running',records=records,
            material=MATERIAL,radialStiffnessPaPerM=1e13,axialStiffnessPaPerM=1e13,edgeWidthM=.004,
            inputSHA256={str(p.resolve()):hashlib.sha256(p.read_bytes()).hexdigest() for p in [Path(__file__),*[Path(__file__).with_name(name) for name in ['plastic_structure.py','plasticity.py','stress.py','rust_assembly.py']],*NATIVE_ROOT.glob('src/*.rs'),*[NATIVE_ROOT/name for name in ['Cargo.toml','Cargo.lock','rust-toolchain.toml']]]},
            interpretation='Synthetic coupon only. Independent depth and load-increment checks do not validate device support geometry or material failure.')
        (output/'results.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('output');run(p.parse_args().output)
