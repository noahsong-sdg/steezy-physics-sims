"""Inspect a personal-use ADF04 file without exporting collision data."""
from pathlib import Path
import hashlib,json,math,re
from scipy.constants import Boltzmann,electron_volt
out=Path(__file__).resolve().parent
raw=out/'lilike_aug99-li0.dat';lines=raw.read_text().splitlines()
assert lines[0].split()[:4]==['Li+','0','3','1']
end=next(i for i,line in enumerate(lines[1:],1) if line.strip()=='-1')
levels=[int(line.split()[0]) for line in lines[1:end]]
assert levels==list(range(1,10))
header=lines[end+1].split();assert header[:2]==['1.00','3']
def number(token):
 return float(re.sub(r'(?<=\d)([+-]\d+)$',r'e\1',token))
temperatures=list(map(number,header[2:]));assert len(temperatures)==14
assert all(0<a<b for a,b in zip(temperatures,temperatures[1:]))
excitation=set();ionization=set()
for line in lines[end+2:]:
 if line.strip()=='-1':break
 fields=line.split()
 if fields[0]=='S':
  assert len(fields)==17 and int(fields[1]) in levels and fields[2]=='+1'
  assert int(fields[1]) not in ionization;ionization.add(int(fields[1]))
  values=list(map(number,fields[3:]))
 else:
  assert len(fields)==17
  upper,lower=map(int,fields[:2]);assert upper in levels and lower in levels and upper>lower
  assert (upper,lower) not in excitation;excitation.add((upper,lower))
  values=list(map(number,fields[2:]))
 assert all(math.isfinite(v) and v>=0 for v in values)
assert excitation=={(u,l) for u in levels for l in levels if u>l}
assert ionization==set(levels)
result=dict(status='inventory-passed',qualified=False,appIntegrationAllowed=False,
 sourceURL='https://open.adas.ac.uk/download/adf04/lilike/lilike_aug99%5D%5Bli0.dat',
 detailURL='https://open.adas.ac.uk/element/detail/adf04/lilike/lilike_aug99%5D%5Bli0.dat',
 formatURL='https://open.adas.ac.uk/man/appxa-04.pdf',termsURL='https://open.adas.ac.uk/terms-and-conditions',
 retrievedDate='2026-11-30',rawSHA256=hashlib.sha256(raw.read_bytes()).hexdigest(),rawBytes=raw.stat().st_size,
 scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
 dataType=3,levelCount=len(levels),excitationPairCount=len(excitation),ionizationRowCount=len(ionization),
 temperatureCount=len(temperatures),temperatureRangeK=[temperatures[0],temperatures[-1]],
 temperatureRangeEv=[temperatures[0]*Boltzmann/electron_volt,temperatures[-1]*Boltzmann/electron_volt],
 rawRedistributionAllowed=False,rawTracked=False,
 interpretation='Temperature-dependent Maxwellian effective collision strengths and scaled ionization rates; not energy-resolved elastic momentum transfer.',
 uncertaintyBlockFound=any('ERROR specification' in line for line in lines))
(out/'inventory.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
