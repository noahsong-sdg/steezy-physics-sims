"""Compare selected JANAF entries without changing the caloric or pressure laws."""
import hashlib
import json
import math
from pathlib import Path
import tempfile
from diagnose_lithium_phase_energy import R, liquid_h, log_pressure

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-lithium-janaf-20261130'
TEMPERATURES=(500.,600.,700.,800.,1000.,1500.)
HEADER='T(K)\tCp\tS\t-[G-H(Tr)]/T\tH-H(Tr)\tdelta-f H\tdelta-f G\tlog Kf'


def load(path,phase):
    lines=path.read_text().splitlines()
    if len(lines)<2 or lines[0]!=f'Lithium (Li)\tLi1({phase})' or lines[1]!=HEADER:
        raise ValueError('JANAF identity or schema mismatch.')
    result={}
    for line in lines[2:]:
        fields=line.split('\t')
        temperature=float(fields[0])
        if temperature not in TEMPERATURES:
            continue
        if temperature in result:
            raise ValueError('Duplicate selected JANAF temperature.')
        # Only the first five fields are used for liquid rows. Some later fields are merged in the source.
        count=7 if phase=='g' else 5
        if len(fields)<count:
            raise ValueError('Incomplete selected JANAF row.')
        values=tuple(float(x) for x in fields[:count])
        if not all(math.isfinite(x) for x in values):
            raise ValueError('Nonfinite selected JANAF row.')
        result[temperature]=values
    if set(result)!=set(TEMPERATURES):
        raise ValueError('Missing selected JANAF temperatures.')
    return result


def modern_log_pressure(t):
    if not math.isfinite(t) or not 730<=t<=1970:
        raise ValueError('Temperature is outside the TN 2273 wide-range fit.')
    return math.log(101325)+12.976-18302/t-.2239*math.log(t)


def run():
    gas=load(OUT/'Li-005.txt','g');liquid=load(OUT/'Li-003.txt','l')
    rows=[]
    for t in TEMPERATURES:
        g,l=gas[t],liquid[t]
        caloric=159300+2.5*R*(t-298.15)-liquid_h(t)
        tabulated=1000*g[5]
        gibbs_log=math.log(1e5)-1000*g[6]/(R*t)
        old_log=math.log(1e5)+log_pressure(t)
        row={'temperature_k':t,'caloric_latent_j_mol':caloric,'janaf_latent_j_mol':tabulated,
             'latent_difference_j_mol':caloric-tabulated,'gas_cp_difference_j_mol_k':2.5*R-g[1],
             'gas_increment_difference_j_mol':2.5*R*(t-298.15)-1000*g[4],
             'liquid_increment_difference_j_mol':liquid_h(t)-2380.002-1000*l[4],
             'janaf_atomic_fugacity_pa':math.exp(gibbs_log),'antoine_pressure_pa':math.exp(old_log),
             'antoine_to_atomic_fugacity_ratio':math.exp(old_log-gibbs_log)}
        if 730<=t<=1970:
            modern=modern_log_pressure(t)
            row.update({'tn2273_pressure_pa':math.exp(modern),'antoine_to_tn2273_ratio':math.exp(old_log-modern),
                        'tn2273_to_atomic_fugacity_ratio':math.exp(modern-gibbs_log)})
        rows.append(row)
    # Source precision and pressure-derivative differences are observations, not acceptance thresholds.
    rejected=[];lines=(OUT/'Li-005.txt').read_text().splitlines()
    with tempfile.TemporaryDirectory() as directory:
        bad=next(line for line in lines if line.startswith('500\t')).split('\t');bad[5]='nan'
        for name,content in {'stale_schema':['T,H','500,1'],
                             'wrong_phase':[lines[0].replace('(g)','(l)'),*lines[1:]],
                             'missing':[x for x in lines if not x.startswith('500\t')],
                             'duplicate':lines+[next(x for x in lines if x.startswith('500\t'))],
                             'nonfinite':[('\t'.join(bad) if x.startswith('500\t') else x) for x in lines]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path,'g')
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    for t in (730.,1970.):
        assert math.isfinite(modern_log_pressure(t))
    for t in (500.,574.,729.99,1970.01,float('nan')):
        try:
            modern_log_pressure(t)
        except ValueError:
            pass
        else:
            raise AssertionError('TN 2273 extrapolation accepted.')
    report={'status':'DIAGNOSTIC_ONLY','rows':rows,'rejected_inputs':rejected,
            'gas_source':'https://janaf.nist.gov/tables/Li-005.txt',
            'liquid_source':'https://janaf.nist.gov/tables/Li-003.txt',
            'modern_pressure_source':'https://doi.org/10.6028/NIST.TN.2273',
            'modern_pressure_location':'Table 12, printed page 32; ln(P/atm)=12.976-18302/T-0.2239 ln(T), 730-1970 K.',
            'interpretation':'JANAF gas formation quantities are relative to the stable liquid at these selected temperatures. Fugacity equals pressure only under the ideal atomic gas approximation; total vapor can include molecular species.',
            'sha256':{name:hashlib.sha256((OUT/name).read_bytes()).hexdigest() for name in ('Li-005.txt','Li-003.txt')}}
    report['helper_sha256']=hashlib.sha256((Path(__file__).parent/'diagnose_lithium_phase_energy.py').read_bytes()).hexdigest()
    report['script_sha256']=hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    run()
