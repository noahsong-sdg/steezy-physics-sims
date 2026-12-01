"""Report experimental disagreement and conditional sensitivity without a fitted pass."""
import argparse
import hashlib
import json
from pathlib import Path
import statistics
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def describe_spectrum(rows,particle):
    valid=[r for r in rows if r['measured']>0]
    bands=[]
    for lower,upper in [(.1,1),(1,5),(5,10),(10,20)]:
        selected=[r for r in rows if r['lowerMeV']<upper and r['upperMeV']>lower]
        if not selected or sum(r['measured'] for r in selected)<=0: continue
        import math
        # Integrate only the overlap. Endpoint selection counted boundary bins
        # twice and assigned a whole straddling bin to one band.
        width=lambda r:math.log(min(upper,r['upperMeV'])/max(lower,r['lowerMeV'])) if particle=='neutron' else min(upper,r['upperMeV'])-max(lower,r['lowerMeV'])
        measured=sum(r['measured']*width(r) for r in selected)
        calculated=sum(r['calculated']*width(r) for r in selected)
        if measured<=0:continue
        bands.append(dict(selectedLowerMeV=max(lower,selected[0]['lowerMeV']),selectedUpperMeV=min(upper,selected[-1]['upperMeV']),ratio=calculated/measured,
            calculatedSEUpperBound=sum(r['calculatedSE']*width(r) for r in selected),
            measuredIntegral=measured))
    return dict(medianBinRatio=statistics.median(r['ratio'] for r in valid),bands=bands)


def report(root,output):
    root,output=Path(root),Path(output)
    if output.exists(): raise FileExistsError(output)
    output.mkdir(parents=True);benchmarks=[];sweeps=[]
    sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
    for element in ['cu','cr']:
        fig,axes=plt.subplots(2,2,figsize=(11,7),sharex='col')
        for seed in [101,202]:
            path=root/f'published-benchmarks/oktavian-{element}-{seed}/comparison-v3.json'
            packet=json.loads(path.read_text());stats={}
            if packet.get('schemaVersion')!=3: raise ValueError('Use comparisons with corrected photon lower-edge alignment.')
            for column,(particle,rows) in enumerate(packet['spectra'].items()):
                stats[particle]=describe_spectrum(rows,particle)
                rows=[r for r in rows if r['measured']>0] # Zero measurements cannot define a ratio.
                x=[(r['lowerMeV']*r['upperMeV'])**.5 for r in rows]
                if seed==202:
                    axes[0,column].plot(x,[r['measured'] for r in rows],color='black',marker='.',linestyle='none',label='Measured; error semantics unconfirmed')
                axes[0,column].plot(x,[r['calculated'] for r in rows],label=f'{packet["histories"]:,} histories')
                axes[1,column].errorbar(x,[r['ratio'] for r in rows],yerr=[r['calculatedSE']/r['measured'] for r in rows],fmt='.',label=f'seed {seed}; MC SE')
                axes[0,column].set(xscale='log',yscale='log',title=particle,ylabel='Current / source / '+('ln energy' if particle=='neutron' else 'MeV'))
                axes[1,column].set(xscale='log',yscale='log',xlabel='Energy [MeV]',ylabel='Calculated / measured');axes[1,column].axhline(1,color='black',linewidth=.8)
            benchmarks.append(dict(element=element,seed=seed,histories=packet['histories'],statistics=stats,comparisonSHA256=sha(path),qualified=False))
        for ax in axes.ravel(): ax.legend(fontsize=7);ax.grid(alpha=.2)
        fig.suptitle(f'OKTAVIAN {element.upper()}: ENDF/B-VII.1; no fitted normalization');fig.tight_layout();fig.savefig(output/f'oktavian-{element}.png',dpi=150);plt.close(fig)
    fig,axes=plt.subplots(1,2,figsize=(12,7))
    for ax,backing in zip(axes,['copper','steel']):
        path=root/f'sensitivity-{backing}-v1/summary.json';data=json.loads(path.read_text())
        refinements=json.loads((root/f'sensitivity-{backing}-refinement-v1/summary.json').read_text())
        replacements={r['id']:r for r in refinements['records']}
        rows=[dict(r,**replacements.get(r['id'],{})) for r in data['records']]
        baseline=rows[0]['maximumK'];others=sorted(rows[1:],key=lambda r:r['maximumK']-baseline)
        ax.barh([r['id'] for r in others],[r['maximumK']-baseline for r in others]);ax.set(xlabel='Peak temperature change from baseline [K]',title=data['backing']);ax.axvline(0,color='black',linewidth=.8)
        sweeps.append(dict(backing=data['backing'],records=rows,baselineK=baseline,sourceSHA256=sha(path),refinementSHA256=sha(root/f'sensitivity-{backing}-refinement-v1/summary.json')))
    fig.suptitle('Assumed one-at-a-time ranges; fixed source; no probabilities or device qualification');fig.tight_layout();fig.savefig(output/'sensitivity.png',dpi=150);plt.close(fig)
    result=dict(schemaVersion=1,qualified=False,benchmarks=benchmarks,sensitivity=sweeps,
        interpretation='Experimental error-column semantics, covariance and confidence are unconfirmed; no experimental error bars or significance claim. Band MC SE sums are conservative bounds. Zero measurements stay in raw comparisons but have no ratio. Chromium is a constituent test, not stainless316 validation. No private hardware validation.')
    (output/'summary.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root');p.add_argument('output');a=p.parse_args();report(a.root,a.output)
