"""Build an explicit offline activation library without changing transport data.

Keep the original initial-material evaluations. Add product evaluations from
the supplied libraries. Record every chosen file and evaluation family.
"""
import argparse
import json
from pathlib import Path
import openmc.data
from beam_target import XS
from radiation_accounting import sha


def build(parent, supplemental, processed, output, additional_parents=()):
    output=Path(output)
    if output.exists():raise FileExistsError(output)
    initial=set()
    for directory in [parent,*additional_parents]:
        materials=openmc.Materials.from_xml(Path(directory)/'materials.xml')
        initial.update(n for m in materials for n in m.get_nuclides())
    entries={p.stem:dict(path=str(p.resolve()),family='TENDL-2019') for p in Path(supplemental).rglob('*.h5')}
    entries.update({p.stem:dict(path=str(p.resolve()),family='TENDL-2025') for p in Path(processed).glob('*.h5')})
    original=openmc.data.DataLibrary.from_xml(XS)
    for item in original.libraries:
        if item['type']!='neutron':continue
        for name in item['materials']:
            if name in initial or name not in entries:
                entries[name]=dict(path=str(Path(item['path']).resolve()),family='ENDF-B-VII.1')
    library=openmc.data.DataLibrary()
    for name,record in sorted(entries.items()):
        library.libraries.append(dict(path=record['path'],type='neutron',materials=[name]))
        record['sha256']=sha(record['path'])
    library.export_to_xml(output)
    output.with_suffix('.json').write_text(json.dumps(dict(initialNuclides=sorted(initial),files=entries,
        librarySHA256=sha(output),codeSHA256=sha(__file__),qualified=False,
        scope='Mixed evaluated library with explicit provenance; initial transport evaluations remain unchanged.'),indent=2)+'\n')
    return library


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['parent','supplemental','processed','output']:p.add_argument(name)
    p.add_argument('--also-parent',action='append',default=[])
    a=p.parse_args();build(a.parent,a.supplemental,a.processed,a.output,a.also_parent)
