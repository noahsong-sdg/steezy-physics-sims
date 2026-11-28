"""Analytical controls for unsupported-state arrival counts."""
import unittest
import tempfile
import json
from pathlib import Path
import numpy as np
import openmc.deplete
from activation_priority import arrivals,probability_bound
from activation_priority import run as priority
from audit_activation import audit
from radiation_accounting import sha
from fetch_activation_data import target_tag,fetch
import h5py
from activation_bound import bound
from activation_history import solve as history,run as history_run


class ArrivalTest(unittest.TestCase):
    def test_reduced_history_keeps_unknown_counters_out_of_physical_atoms(self):
        rows=history(self.chain(),{'H1':100},{'H1':{'(n,gamma)':.2}},{},[0,10,15])
        self.assertNotIn('H2',rows[-1]['atoms'])
        self.assertAlmostEqual(rows[-1]['excludedArrivalCounters']['H2'],100*(1-np.exp(-2)))
        self.assertEqual(rows[-1]['emittedRecoverableW'],0)

    def test_history_refuses_an_unqualified_rare_path_count(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);paths=[root/n for n in ['chain','library','spectrum','rates']]
            for p in paths:p.write_text(p.name)
            priority=root/'priority.json';priority.write_text(json.dumps(dict(inputSHA256={str(p):sha(p) for p in paths},conditionalOmissionProbabilityUpper=.001)))
            with self.assertRaisesRegex(ValueError,'exceeds'):
                history_run(root,*paths,priority,root/'output.json')
            self.assertFalse((root/'output.json').exists())

    def test_two_decay_closure_is_conservative(self):
        chain=self.chain()
        for parent,daughter in [('H1','H2'),('H2','H3')]:
            chain[parent].half_life=1;chain[parent].add_decay_mode('beta-',daughter,1)
        rates={'H1':{'(n,gamma)':0},'H2':{'(n,gamma)':0}}
        upper=bound(chain,{'H1':100},rates,exposure=2,cooldown=0)['firstArrivalUpperAtoms']['H3']
        exact=100*(1-np.exp(-2*np.log(2))*(1+2*np.log(2)))
        self.assertAlmostEqual(upper,56.25)
        self.assertGreater(upper,exact)

    def test_unreachable_incomplete_production_cannot_block_the_bound(self):
        chain=self.chain();nuclide=openmc.deplete.Nuclide('He4');nuclide.add_reaction('(n,gamma)',None,0,1)
        chain.nuclide_dict['He4']=len(chain.nuclides);chain.nuclides.append(nuclide)
        rates={'H1':{'(n,gamma)':1e-14},'H2':{'(n,gamma)':1e-14},'He4':{'(n,gamma)':1}}
        result=bound(chain,{'H1':1e19},rates)
        self.assertAlmostEqual(result['firstArrivalUpperAtoms']['H3']/5e-8,1,places=10)

    def test_positive_bound_resolves_rare_paths_with_a_remainder(self):
        rates={'H1':{'(n,gamma)':1e-14},'H2':{'(n,gamma)':1e-14}}
        result=bound(self.chain(),{'H1':1e19},rates)
        self.assertAlmostEqual(result['firstArrivalUpperAtoms']['H3']/5e-8,1,places=10)
        self.assertLess(result['seriesRemainderAtoms'],1e-12)
        self.assertGreaterEqual(result['conditionalOmissionProbabilityUpper'],5e-8)

    def test_full_horizon_decay_bound_and_series_convergence(self):
        chain=self.chain();chain['He3'].add_reaction('(n,gamma)','H1',0,1)
        result=bound(chain,{'H3':100},{'H3':{'(n,2n)':0}},exposure=1,cooldown=1)
        self.assertAlmostEqual(result['firstArrivalUpperAtoms']['He3'],75)
        rates={'H1':{'(n,gamma)':.002},'H2':{'(n,gamma)':.002}}
        upper=bound(self.chain(),{'H1':100},rates)
        exact=arrivals(self.chain(),{'H1':100},rates,10,cooldown=5)['H3']
        self.assertGreaterEqual(upper['firstArrivalUpperAtoms']['H3'],exact)

    def test_existing_misidentified_evaluation_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);(root/'processed-2025').mkdir()
            with h5py.File(root/'processed-2025/Hf177_m2.h5','w') as file:file.create_group('Hf177_m1')
            with self.assertRaisesRegex(ValueError,'does not match'):
                fetch('Hf177_m2',root)

    def test_valid_persisted_rates_cannot_be_used_with_another_chain(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);chain=root/'chain';other=root/'other';library=root/'library';spectrum=root/'spectrum'
            for p in [chain,other,library,spectrum]:p.write_text(p.name)
            rates=root/'rates.json';rates.write_text(json.dumps({'inputSHA256':{str(p):sha(p) for p in [chain,library,spectrum]}}))
            for action in [priority,audit]:
                with self.assertRaisesRegex(ValueError,'do not match'):
                    action(root,other,library,spectrum,rates,root/'output.json')

    def test_probability_bound_counts_all_unsupported_states(self):
        self.assertAlmostEqual(probability_bound({'a':1e-9,'b':2e-9})/3e-9,1)
        self.assertEqual(probability_bound({'a':2}),1)
        with self.assertRaisesRegex(ValueError,'nonnegative'):
            probability_bound({'a':-1e-12})

    def test_ground_and_two_metastable_targets_have_distinct_paths(self):
        self.assertEqual(target_tag('Hf177'),('Hf','Hf177'))
        self.assertEqual(target_tag('Hf177_m1'),('Hf','Hf177m'))
        self.assertEqual(target_tag('Hf177_m2'),('Hf','Hf177n'))
        with self.assertRaisesRegex(ValueError,'Unsupported target state'):
            target_tag('Hf177_m3')

    def chain(self):
        chain=openmc.deplete.Chain()
        for name in ['H1','H2','H3','He3']:
            chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(openmc.deplete.Nuclide(name))
        chain['H1'].add_reaction('(n,gamma)','H2',0,1)
        chain['H2'].add_reaction('(n,gamma)','H3',0,1)
        chain['H3'].add_reaction('(n,2n)','H2',0,1)
        chain['H3'].half_life=1;chain['H3'].add_decay_mode('beta-','He3',1)
        chain.reactions=['(n,gamma)','(n,2n)']
        return chain

    def test_two_reactions_and_absorbing_decay_counter(self):
        chain=self.chain();rates={'H1':{'(n,gamma)':.2},'H2':{'(n,gamma)':.2}}
        result=arrivals(chain,{'H1':100},rates,10)
        self.assertAlmostEqual(result['H3'],100*(1-np.exp(-2)*(1+2)))
        # It counts entry before missing reactions or decay can change H3.
        self.assertNotIn('He3',result)

    def test_production_upper_bound_does_not_lose_atoms_to_competing_channels(self):
        chain=self.chain();chain['H1'].add_reaction('(n,2n)','He3',0,1)
        rates={'H1':{'(n,gamma)':.2,'(n,2n)':.3}}
        exact=arrivals(chain,{'H1':100},rates,10)['H2']
        upper=arrivals(chain,{'H1':100},rates,10,production_upper=True)['H2']
        self.assertAlmostEqual(exact,100*.2/.5*(1-np.exp(-5)))
        self.assertAlmostEqual(upper,200)
        self.assertGreater(upper,exact)

    def test_cooldown_includes_first_entry_by_decay(self):
        chain=self.chain();chain['He3'].add_reaction('(n,gamma)','H1',0,1)
        # H3 reaction is explicitly zero; its decay can first enter missing He3.
        rates={'H3':{'(n,2n)':0}}
        row=arrivals(chain,{'H3':100},rates,1,cooldown=1)
        self.assertAlmostEqual(row['He3'],75)

    def test_rare_two_reaction_tail_is_resolved_without_atom_thresholds(self):
        rates={'H1':{'(n,gamma)':1e-14},'H2':{'(n,gamma)':1e-14}}
        row=arrivals(self.chain(),{'H1':1e19},rates,10,production_upper=True)
        self.assertAlmostEqual(row['H3']/5e-8,1,places=10)

    def test_unknown_excited_product_is_a_separate_counter(self):
        lumped={'H1':{'lossPerAtomS':.2,'productionPerAtomS':{'He3_e1':.4}}}
        result=arrivals(self.chain(),{'H1':100},{'H1':{'(n,gamma)':0}},10,lumped)
        self.assertAlmostEqual(result['He3_e1'],200*(1-np.exp(-2)))

    def test_missing_initial_data_and_invalid_values(self):
        self.assertEqual(arrivals(self.chain(),{'H1':100},{},0)['H1'],100)
        with self.assertRaisesRegex(ValueError,'nonnegative'):
            arrivals(self.chain(),{'H1':100},{},-1)


if __name__=='__main__':unittest.main()
