"""System ledgers from calculated source and thermal histories. No inferred TBR."""
import math

AMU_KG=1.66053906660e-27


def target_inventory(run, row):
    sites=run['source']['materialColumnM2']*run['source']['beamAreaM2']
    initial=run['initial']
    initial_t=sum(initial['tritiumFraction'])/len(initial['tritiumFraction'])*sites
    current_t=sum(row['tritiumFraction'])/len(row['tritiumFraction'])*sites
    current_d=sum(row['deuteriumFraction'])/len(row['deuteriumFraction'])*sites
    tritium_residual=initial_t+row['addedT']-current_t-row['cumulativeNeutrons']-row['releasedT']
    return dict(tritiumKg=current_t*3*AMU_KG,deuteriumKg=current_d*2*AMU_KG,
                tritiumReleasedKg=row['releasedT']*3*AMU_KG,
                tritiumSupplyKg=row['addedT']*3*AMU_KG,
                tritiumBurnedKg=row['cumulativeNeutrons']*3*AMU_KG,
                tritiumBalanceResidualAtoms=tritium_residual,
                scope='Target atoms only; mass-number approximation. No external processing, breeding, decay or environmental-release calculation.')


def electrical(run, thermal, c):
    efficiency=c['secondLawEfficiency']; auxiliary=c['auxiliaryPowerW']
    if (not math.isfinite(efficiency) or not 0<=efficiency<=1 or not math.isfinite(auxiliary) or auxiliary<0):
        raise ValueError('Supply a second-law efficiency in [0,1] and nonnegative auxiliary power.')
    history=thermal['history']; inlet=c['coldSinkK']
    if not math.isfinite(inlet) or inlet<=0: raise ValueError('Supply a positive cold-sink temperature.')
    # Use each step's outlet temperature for a Carnot-limited upper estimate.
    # The receiver has finite temperature; this is not a turbine model.
    gross=0.0
    for previous,row in zip(history,history[1:]):
        heat=row['outletHeatJ']-previous['outletHeatJ']
        hot=row['coolantK'][-1]
        carnot=max(0,1-inlet/hot)
        gross+=max(0,heat)*efficiency*carnot
    final=run['history'][-1]
    incident=final['energy']['incidentBeamJ']/run['source']['acceleratorEfficiency']
    pump=history[-1]['pumpElectricJ']
    auxiliary_j=auxiliary*history[-1]['timeS']
    return dict(qualified=False,acceleratorElectricJ=incident,pumpElectricJ=pump,auxiliaryElectricJ=auxiliary_j,
                carnotLimitedGrossElectricJ=gross,netElectricEstimateJ=gross-incident-pump-auxiliary_j,
                targetInventory=target_inventory(run,final),
                scope='Beam-target scenario; Carnot-limited recovery estimate only. No turbine, blanket breeding, grid, fuel processing or availability model.')
