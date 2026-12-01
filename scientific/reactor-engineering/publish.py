"""Export numerically checked scenarios as explicit, separate app references."""
import argparse
import json
from pathlib import Path


def publish(paths,output):
    output=Path(output)
    cases=[]
    for path in paths:
        result=json.loads(Path(path).read_text())
        if (result.get('schemaVersion')!=1 or result.get('qualified') is not False
                or not result.get('temperatureConverged') or result.get('singlePhaseLimitExceeded')):
            raise ValueError('Only explicitly conditional, temperature-checked single-phase scenarios can be displayed.')
        if any(not result['provenance'].get(key) for key in ['inputSHA256','caseSHA256','sourceSHA256']):
            raise ValueError('Source and scenario identities are required.')
        cases.append(result)
    if {case['id'] for case in cases}!={'copper','stainless316'} or len(cases)!=2:
        raise ValueError('Supply exactly one copper and one stainless316 scenario.')
    packet=dict(schemaVersion=1,qualified=False,scope='recorded-target-engineering-scenarios',cases=cases)
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('x') as stream: json.dump(packet,stream,indent=2,allow_nan=False);stream.write('\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('copper');p.add_argument('steel');p.add_argument('output');args=p.parse_args()
    publish([args.copper,args.steel],args.output)
