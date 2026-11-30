from pathlib import Path
import json,os,re,subprocess,sys,time
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_cadis_transport import prepare
from steel_precision import report
from official_fng import sha
from published import XS
pilot=json.loads((out/'pilot.json').read_text());assert pilot['status']=='complete' and pilot['coverage']['usable']
(out/'pilot/pilot.json').write_text(json.dumps(pilot,indent=2)+'\n')
env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',OPENMC_CROSS_SECTIONS=str(XS))
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
records=[];directories=[]
for seed in [2701,2801]:
 directory=out/f'ce-r2-{seed}'
 prepare(root/'output/graduate-steel-full-energy-ce-2701',out/'pilot',directory,2500,seed,12)
 start=time.monotonic()
 with (directory/'run.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(binary),'-s','1'],cwd=directory,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 text=(directory/'run.log').read_text()
 records.append(dict(seed=seed,nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,
                     maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)),
                     logSHA256=sha(directory/'run.log')))
 (out/'ce-campaign-r2.json').write_text(json.dumps(dict(runs=records,qualified=False,appIntegrationAllowed=False),indent=2)+'\n')
 assert result.returncode==0
 directories.append(directory)
report(root/'output/physics-validation-followup/official-fng-str/fng_str',directories,out/'precision.json')
print(json.dumps(records))
