from pathlib import Path
import difflib, hashlib, json, os, shutil, subprocess
out=Path(__file__).resolve().parent; root=out.parents[1]
native=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc')
build=native.parents[1]/'build/openmc';source=native/'src/random_ray/flat_source_domain.cpp'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert not (out/'build.json').exists()
assert not subprocess.check_output(['git','status','--porcelain'],cwd=native).strip()
original=source.read_bytes();(out/'original.cpp').write_bytes(original)
text=original.decode();marker='      SourceRegionKey key = lookup_source_region_key(gs);'
assert text.count(marker)==1
observe='''
      std::printf("POINT_MAP,%d,%d,%lld,%lld,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g\\n",
        es, model::cells[gs.lowest_coord().cell()]->id_,
        static_cast<long long>(key.base_source_region_id),
        static_cast<long long>(key.mesh_bin),
        gs.r().x, gs.r().y, gs.r().z, gs.u().x, gs.u().y, gs.u().z);
'''
text=text.replace(marker,marker+observe)
patch=out/'instrumentation.patch'
patch.write_text(''.join(difflib.unified_diff(original.decode().splitlines(True),text.splitlines(True),fromfile='a/src/random_ray/flat_source_domain.cpp',tofile='b/src/random_ray/flat_source_domain.cpp')))
record=dict(status='building',nativeRevision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=native,text=True).strip(),originalSHA256=sha(source),inputSHA256={str(p):sha(p) for p in [Path(__file__),patch,root/'docs/requirements/studies/S-02-POINT-SOURCE-MAPPING.md']})
def save():(out/'build.json').write_text(json.dumps(record,indent=2)+'\n')
save()
try:
 source.write_text(text);record['instrumentedSHA256']=sha(source)
 env=dict(os.environ,PATH='/Users/noahs/Developer/salamander-env/envs/moose/bin:'+os.environ['PATH'])
 with (out/'build.log').open('x') as log:
  subprocess.run(['cmake','--build',str(build),'-j1'],env=env,stdout=log,stderr=subprocess.STDOUT,check=True)
 for name in ['bin/openmc','lib/libopenmc.dylib']:
  target=out/'native'/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(build/name,target)
 record['nativeSHA256']={str(p):sha(p) for p in [out/'native/bin/openmc',out/'native/lib/libopenmc.dylib']}
 record['status']='built'
finally:
 source.write_bytes(original);record['sourceRestored']=source.read_bytes()==original;save()
assert not subprocess.check_output(['git','status','--porcelain'],cwd=native).strip()
print('Isolated mapping executable built; native source restored.')
