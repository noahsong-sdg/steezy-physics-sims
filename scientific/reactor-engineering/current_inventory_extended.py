"""Add the identified Fe53 isomer evaluation without changing frozen libraries."""
import json
from pathlib import Path
import sys
import openmc.data
import openmc.deplete
import current_inventory_history as history
import current_inventory_carbon as carbon
from current_inventory_transport import DATA, sha, verify
from fusion_chain import supplement


def build(folder):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    raw=DATA/'tendl-2025-selected/n-Fe053m.tendl';processed=DATA/'processed-2025/Fe53_m1.h5'
    evaluation=openmc.data.endf.Evaluation(raw)
    if evaluation.gnds_name!='Fe53_m1':
        raise ValueError('Wrong requested isomer identity.')
    library=openmc.data.DataLibrary.from_xml(DATA/'activation-library-v3.xml')
    if library.get_by_material('Fe53_m1','neutron') is not None:
        raise ValueError('The extension already exists in the parent library.')
    library.register_file(processed);library.export_to_xml(folder/'activation-library-v3.xml')
    manifest=json.loads((DATA/'activation-library-v3.json').read_text())
    manifest['files']['Fe53_m1']=dict(path=str(processed),family='TENDL-2025',sha256=sha(processed))
    manifest['librarySHA256']=sha(folder/'activation-library-v3.xml')
    (folder/'activation-library-v3.json').write_text(json.dumps(manifest,indent=2)+'\n')
    chain=openmc.deplete.Chain.from_xml(DATA/'chain-steel-2025.xml')
    mapping=json.loads((DATA/'chain-steel-2025.json').read_text())
    physical,added=supplement(chain,'Fe53_m1',evaluation)
    mapping['rawReactionMappings']['Fe53_m1']=physical
    mapping['extensionAddedChannels']=added
    chain.export_to_xml(folder/'chain-steel-2025.xml')
    mapping['chainSHA256']=sha(folder/'chain-steel-2025.xml')
    (folder/'chain-steel-2025.json').write_text(json.dumps(mapping,indent=2)+'\n')
    paths=[Path(__file__),raw,processed,DATA/'activation-library-v3.xml',DATA/'activation-library-v3.json',
        DATA/'chain-steel-2025.xml',DATA/'chain-steel-2025.json',Path(supplement.__code__.co_filename)]
    record=dict(inputSHA256={str(p.resolve()):sha(p) for p in paths},qualified=False,
        outputSHA256={str(p):sha(p) for p in folder.glob('*') if p.is_file()},
        scope='Fe53_m1 neutron evaluation. W180_m1 and W186_m1 downloads returned HTTP 404; same-isotope inelastic completeness remains open.')
    (folder/'extension.json').write_text(json.dumps(record,indent=2)+'\n')


def run(folder,source,output):
    folder=Path(folder).resolve();record=json.loads((folder/'extension.json').read_text())
    verify(record['inputSHA256']);verify(record['outputSHA256']);history.DATA=folder
    carbon.run(source,output)
    path=Path(output)/'receipt.json';receipt=json.loads(path.read_text())
    receipt['inputSHA256'][str(folder/'extension.json')]=sha(folder/'extension.json')
    receipt['inputSHA256'].update(record['inputSHA256'])
    verify(receipt['inputSHA256']);path.write_text(json.dumps(receipt,indent=2)+'\n')


if __name__=='__main__':
    if sys.argv[1]=='build':build(sys.argv[2])
    else:run(*sys.argv[1:])
