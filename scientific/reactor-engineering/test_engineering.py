import copy
import math
import unittest
import numpy as np
from coolant import tube_flow
from thermal import solve
from stress import ThermalStress
from balances import electrical


def coolant():
    return dict(densityKgM3=997,heatCapacityJKgK=4180,viscosityPaS=.00089,conductivityWMK=.6,
                diameterM=.01,lengthM=2,inletK=293.15,maximumK=350,pumpEfficiency=.6,massFlowKgS=.1)


def case():
    return dict(radialCells=4,coolantCells=4,targetRadiusM=.02,maxStepS=.01,coolant=coolant(),
                beamProfile=dict(kind='top-hat',radiusM=.02))


def run(power=100):
    config=dict(depthCells=2,backingCells=2,filmThicknessM=.001,backingThicknessM=.001,
                filmConductivityWMK=10,backingConductivityWMK=10,
                filmHeatCapacityJm3K=2e6,backingHeatCapacityJm3K=2e6,initialK=293.15,contactResistanceM2KPerW=0)
    history=[dict(timeS=t,cellDepositedPowerW=[power/4]*4 if t<1 else [0]*4,assemblyHeatW=power if t<1 else 0) for t in [0,.5,1,1.5]]
    return dict(config=config,history=history,source={})


class CoolantTests(unittest.TestCase):
    def test_laminar_poiseuille(self):
        c=coolant(); mass=.0001; f=tube_flow(c,mass)
        velocity=mass/(c['densityKgM3']*math.pi*c['diameterM']**2/4)
        expected=32*c['viscosityPaS']*c['lengthM']*velocity/c['diameterM']**2
        self.assertAlmostEqual(f['pressureDropPa'],expected,places=12)
        self.assertAlmostEqual(f['hWM2K'],4.36*.6/.01)

    def test_turbulent_and_domain(self):
        c=coolant(); f=tube_flow(c,.1)
        self.assertGreater(f['hWM2K'],1000)
        self.assertGreater(f['pumpPowerW'],0)
        self.assertEqual(tube_flow(c,0)['hWM2K'],0)
        with self.assertRaises(ValueError): tube_flow(c,.03)
        c['lengthM']=.001
        with self.assertRaises(ValueError): tube_flow(c,.1)


class ThermalTests(unittest.TestCase):
    def test_equilibrium_and_zero_forcing(self):
        result=solve(run(0),case())
        np.testing.assert_allclose(result['history'][-1]['temperatureK'],293.15,atol=1e-12)
        self.assertEqual(result['history'][-1]['energyResidualJ'],0)

    def test_adiabatic_energy_and_shutdown(self):
        c=case();c['lossOfCoolingS']=0
        result=solve(run(),c); final=result['history'][-1]
        self.assertAlmostEqual(final['depositedJ'],100,places=9)
        self.assertAlmostEqual(final['storedChangeJ'],100,places=7)
        self.assertEqual(final['outletHeatJ'],0)
        self.assertAlmostEqual(final['depositedJ'],result['history'][-2]['depositedJ'])

    def test_uniform_radial_reduction_and_open_energy_balance(self):
        result=solve(run(),case());final=result['history'][-1]
        temperature=np.asarray(final['temperatureK'])
        np.testing.assert_allclose(temperature,np.broadcast_to(temperature[0],temperature.shape),atol=1e-8)
        self.assertGreater(final['outletHeatJ'],0)
        self.assertLess(abs(final['energyResidualJ']),1e-6)
        self.assertGreater(final['coolantK'][-1],293.15)

    def test_steady_surface_cell_heat_matches_series_resistance(self):
        for backing_k in [15,400]:
            with self.subTest(backing_k=backing_k):
                source=run();settings=case();settings.update(coolantCells=1,maxStepS=.1)
                source['config'].update(filmConductivityWMK=5,backingConductivityWMK=backing_k,
                                        contactResistanceM2KPerW=1e-4)
                source['history']=[dict(timeS=t,cellDepositedPowerW=[100,0,0,0],assemblyHeatW=100) for t in [0,100]]
                result=solve(source,settings);final=result['history'][-1]
                area=math.pi*settings['targetRadiusM']**2
                # The source lies at the first cell centre, not at the outer surface.
                film_distance=source['config']['filmThicknessM']*(1-1/(2*source['config']['depthCells']))
                resistance=(film_distance/5+source['config']['backingThicknessM']/backing_k
                            +source['config']['contactResistanceM2KPerW']+1/result['flow']['hWM2K'])/area
                outlet=settings['coolant']['inletK']+100/(settings['coolant']['massFlowKgS']*settings['coolant']['heatCapacityJKgK'])
                self.assertAlmostEqual(final['coolantK'][0],outlet,places=7)
                self.assertAlmostEqual(final['maximumK'],outlet+100*resistance,places=6)
                self.assertAlmostEqual(final['outletHeatJ']+final['storedChangeJ'],10000,places=6)

    def test_hot_spot_and_beam_interception(self):
        c=case();c['beamProfile']=dict(kind='top-hat',radiusM=.01)
        result=solve(run(),c)
        self.assertGreater(result['history'][1]['temperatureK'][0][0],result['history'][1]['temperatureK'][-1][0])
        c['beamProfile']['radiusM']=.04
        result=solve(run(),c)
        self.assertAlmostEqual(result['interceptedFraction'],.25)
        self.assertAlmostEqual(result['history'][-1]['depositedJ'],25,places=8)

    def test_loss_of_cooling_and_phase_boundary(self):
        c=case();nominal=solve(run(),c)
        c['lossOfCoolingS']=.253;c['coolant']['maximumK']=293.15001
        stopped=solve(run(),c)
        self.assertGreater(stopped['history'][-1]['maximumK'],nominal['history'][-1]['maximumK'])
        self.assertTrue(stopped['singlePhaseLimitExceeded'])

    def test_reject_old_depthless_run(self):
        old=run();del old['history'][0]['cellDepositedPowerW']
        with self.assertRaises((KeyError,ValueError)): solve(old,case())


class StressTests(unittest.TestCase):
    def model(self,support='back-roller'):
        material=dict(youngPa=100e9,poisson=.3,expansionPerK=1e-5)
        return ThermalStress([0,.01,.02],[0,.001,.002],1,dict(film=material,backing=material),support)

    def test_uniform_free_expansion_has_zero_stress(self):
        result=self.model().solve(np.full((2,2),303.15),293.15)
        self.assertLess(result['maximumVonMisesPa'],1e-4)
        displacement=np.asarray(result['displacementM'])
        np.testing.assert_allclose(displacement[0,:,0],0,atol=1e-15)
        np.testing.assert_allclose(displacement[-1,:,0],.02*1e-5*10,rtol=1e-9)

    def test_clamping_and_linearity(self):
        model=self.model('back-clamped')
        warm=model.solve(np.full((2,2),303.15),293.15)
        hotter=model.solve(np.full((2,2),313.15),293.15)
        self.assertGreater(warm['maximumVonMisesPa'],1e6)
        self.assertAlmostEqual(hotter['maximumVonMisesPa']/warm['maximumVonMisesPa'],2,places=10)
        self.assertLess(warm['relativeFreeForceResidual'],1e-10)
        self.assertEqual(model.solve(np.full((2,2),293.15),293.15)['maximumVonMisesPa'],0)

    def test_invalid_elasticity(self):
        with self.assertRaises(ValueError):
            ThermalStress([0,.01,.02],[0,.001,.002],1,dict(film=dict(youngPa=1,poisson=.5,expansionPerK=0)), 'back-roller')



class BeamTests(unittest.TestCase):
    def setup_case(self):
        return dict(lengthM=1,radiusM=.01,apertureM=.1,gasK=300,emittanceMrad=0,
                    gasPressurePa=0,chargeExchangeM2=1e-20,magneticT=0,slopeRad=.001,neutralization=1)

    def test_free_drift_and_attenuation(self):
        from beam import envelope,KB
        c=self.setup_case();source=dict(beamEnergyKeV=100,beamCurrentA=.01)
        result=envelope(source,c)
        self.assertAlmostEqual(result['targetRadiusM'],.011,places=12)
        self.assertEqual(result['chargedCurrentA'],.01)
        c['gasPressurePa']=.01
        result=envelope(source,c)
        self.assertAlmostEqual(result['chargedCurrentA'],.01*math.exp(-.01/(KB*300)*1e-20),places=12)

    def test_space_charge_and_aperture(self):
        from beam import envelope
        c=self.setup_case();c['neutralization']=0;source=dict(beamEnergyKeV=100,beamCurrentA=.1)
        result=envelope(source,c)
        self.assertGreater(result['targetRadiusM'],.011)
        c['apertureM']=.011
        result=envelope(source,c)
        self.assertFalse(result['reachedTarget'])
        self.assertIsNone(result['targetRadiusM'])

class BalanceTests(unittest.TestCase):
    def test_carnot_bound_and_tritium_inventory(self):
        from balances import electrical
        row=dict(timeS=1,tritiumFraction=[.9,.9],deuteriumFraction=[.1,.1],addedT=0,
                 releasedT=0,cumulativeNeutrons=10,energy=dict(incidentBeamJ=100))
        run=dict(source=dict(materialColumnM2=100,beamAreaM2=1,acceleratorEfficiency=.5),
                 initial=dict(tritiumFraction=[1,1]),history=[row])
        thermal=dict(history=[dict(timeS=0,outletHeatJ=0,coolantK=[300],pumpElectricJ=0),dict(timeS=1,outletHeatJ=100,coolantK=[400],pumpElectricJ=2)])
        result=electrical(run,thermal,dict(secondLawEfficiency=.5,auxiliaryPowerW=3,coldSinkK=300))
        self.assertAlmostEqual(result['carnotLimitedGrossElectricJ'],12.5)
        self.assertAlmostEqual(result['netElectricEstimateJ'],-192.5)
        self.assertAlmostEqual(result['targetInventory']['tritiumBalanceResidualAtoms'],0)

if __name__=='__main__': unittest.main()
