"""Recalculate the charged beam footprint before target source generation."""
import argparse
from copy import deepcopy
import json
import math
from pathlib import Path
from beam import envelope


def delivered_input(frozen, case):
    source, target = deepcopy(frozen['beam']), deepcopy(frozen['target'])
    if target.get('radiationBacking') is not None:
        raise ValueError('A changed beam cannot use the frozen nuclear heating profile.')
    transport = envelope(source, case['beamline'])
    if not transport['reachedTarget']:
        raise ValueError('The charged envelope hits an aperture before the target.')
    if case['beamProfile']['kind'] != 'top-hat':
        raise ValueError('The uniform KV edge envelope requires a top-hat target profile.')
    delivered = deepcopy(source)
    delivered['beamCurrentA'] = transport['chargedCurrentA']
    delivered['beamAreaM2'] = math.pi*transport['targetRadiusM']**2
    engineering_case=deepcopy(case)
    engineering_case['beamProfile']['radiusM']=transport['targetRadiusM']
    incident = source['beamCurrentA']*source['beamEnergyKeV']*1000
    charged = delivered['beamCurrentA']*delivered['beamEnergyKeV']*1000
    return dict(beam=delivered, target=target, engineeringCase=engineering_case, delivery=dict(
        qualified=False, incidentBeam=source, envelope=transport,
        incidentPowerW=incident, deliveredChargedPowerW=charged,
        unresolvedNeutralPowerW=transport['chargeExchangedPowerW'],
        powerResidualW=incident-charged-transport['chargeExchangedPowerW'],
        scope='One-way charged D+ KV edge-envelope scenario. Recalculate target reactions and heat at this current and area. Neutral products, halo, misalignment and molecular ions remain unresolved. No frozen nuclear profile or device validation.'))


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    for name in ['input','case','output']:parser.add_argument(name)
    args=parser.parse_args(); output=Path(args.output)
    if output.exists():raise FileExistsError(output)
    result=delivered_input(json.loads(Path(args.input).read_text()),json.loads(Path(args.case).read_text()))
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
