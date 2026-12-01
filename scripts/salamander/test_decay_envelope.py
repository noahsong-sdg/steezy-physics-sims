"""Analytical controls for decay activity and the steady thermal bound."""
import unittest
import json
import tempfile
from pathlib import Path
import numpy as np
import openmc.deplete
import openmc.stats
from decay_envelope import envelope,resistance,cell_deposition_bound
from thermal import exact_steady
from activation_coverage import frontier
from activation_inventory import evolve
from radiation_accounting import EV_J
from radiation_accounting import sha
from charged_bound import run as bound_run


class DecayEnvelopeTest(unittest.TestCase):
    def test_persisted_gate_cannot_be_used_with_another_chain(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);paths=[root/n for n in ['chain','other-chain','library','spectrum','rates','accounting-input.json']]
            for path in paths:path.write_text('{}')
            gate=root/'gate.json';gate.write_text(json.dumps(dict(inputSHA256={str(p):sha(p) for p in paths if p.name!='other-chain'},
                conditionalOmissionProbabilityUpper=0)))
            with self.assertRaisesRegex(ValueError,'different inputs'):
                bound_run(root,paths[1],paths[2],paths[3],paths[4],gate,root/'output.json')
            self.assertFalse((root/'output.json').exists())

    def chain(self,half_life=1):
        c=openmc.deplete.Chain()
        for name in ['H1','H2','H3','He3','He4']:
            c.nuclide_dict[name]=len(c.nuclides);c.nuclides.append(openmc.deplete.Nuclide(name))
        c['H1'].add_reaction('(n,gamma)','H2',0,1)
        c['H2'].add_reaction('(n,gamma)','H3',0,1)
        c['H3'].half_life=half_life;c['H3'].decay_energy=10;c['H3'].add_decay_mode('beta-','He3',1)
        c['H3'].sources={'photon':openmc.stats.Discrete([2],[np.log(2)/half_life])}
        c.reactions=['(n,gamma)'];return c

    def test_initial_radioactivity_and_photon_partition(self):
        c=self.chain();r=envelope(c,{'H3':100},{})
        activity=100*np.log(2)
        self.assertAlmostEqual(r['chargedEmissionUpperW']/EV_J,activity*8,places=5)
        self.assertAlmostEqual(r['photonEmissionUpperW']/EV_J,activity*2,places=5)

    def test_fast_product_activity_is_bounded_by_feed_not_inventory_times_lambda(self):
        c=self.chain(1e-18);rates={'H2':{'(n,gamma)':1e-6}}
        r=envelope(c,{'H2':1e12},rates)
        # Stable parent retention bounds the constant feed by 1e6 atoms/s.
        self.assertGreaterEqual(r['nuclides']['H3']['activityUpperBq'],1e6)
        self.assertLess(r['nuclides']['H3']['activityUpperBq'],1.000001e6)

    def test_generated_product_reactions_and_cooldown(self):
        c=self.chain();rates={'H1':{'(n,gamma)':.002},'H2':{'(n,gamma)':.003}}
        r=envelope(c,{'H1':100},rates)
        rows=evolve(c,{'H1':100},rates,np.linspace(0,15,61))
        self.assertGreater(r['recoverableEmissionUpperW'],max(s['emittedRecoverableW'] for s in rows))
        self.assertLess(r['seriesRemainderAtoms'],1e-12)

    def test_decay_light_products_cannot_escape_reaction_coverage(self):
        c=self.chain();c['H3'].decay_modes=[];c['H3'].add_decay_mode('alpha','He3',1)
        c['He4'].add_reaction('(n,gamma)','H1',0,1)
        coverage=frontier(c,{'H3':1},{})
        self.assertIn('He4',coverage['missingEvaluations'])
        with self.assertRaisesRegex(ValueError,'Missing reaction rates.*He4'):
            evolve(c,{'H3':1},{},[1])
        c['H3'].decay_modes=[];c['H3'].add_decay_mode('p','He3',1)
        self.assertIn('H1',frontier(c,{'H3':1},{})['missingEvaluations'])

    def test_alpha_multiplicity_matches_native_decay_matrix(self):
        c=self.chain();c['H3'].decay_modes=[];c['H3'].add_decay_mode('alpha','He4',1)
        # Be8-like decay: the residual is He4 and one additional alpha is emitted.
        c['He4'].half_life=1;c['He4'].decay_energy=5;c['He4'].add_decay_mode('beta-','He3',1)
        r=envelope(c,{'H3':100},{})
        self.assertGreaterEqual(r['nuclides']['He4']['activityUpperBq'],200*np.log(2))

    def test_unresolved_decay_residual_still_fails_coverage(self):
        c=self.chain();c['H3'].decay_modes=[];c['H3'].add_decay_mode('sf',None,1)
        self.assertIn('H3',frontier(c,{'H3':1},{})['unresolvedDaughters'])
        with self.assertRaisesRegex(ValueError,'Unresolved daughter'):
            evolve(c,{'H3':1},{},[1])

    def test_front_resistance_and_invalid_physical_inputs(self):
        s=dict(beam=dict(beamAreaM2=.01),target=dict(filmThicknessM=1e-6,backingThicknessM=.001,
            filmConductivityWMK=5,backingConductivityWMK=100,backHeatTransferWM2K=5000,
            contactResistanceM2KPerW=0,initialK=293.15,coolantK=293.15))
        self.assertAlmostEqual(resistance(s),.02102)
        comparison=cell_deposition_bound(s,1,8,8)
        exact=exact_steady(np.array(comparison['edgesM']),np.ones(16),0,0,s)
        self.assertAlmostEqual(comparison['temperatureUpperK'],exact[0],places=12)
        self.assertLess(comparison['temperatureUpperK'],16*resistance(s))
        self.assertGreater(cell_deposition_bound(s,1,16,16)['temperatureUpperK'],comparison['temperatureUpperK'])
        s['target']['initialK']=300
        with self.assertRaisesRegex(ValueError,'initial coolant'):resistance(s)
        with self.assertRaisesRegex(ValueError,'nonnegative'):envelope(self.chain(),{'H3':-1},{})


if __name__=='__main__':unittest.main()
