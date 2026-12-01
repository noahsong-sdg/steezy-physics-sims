import unittest
import json
import tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import numpy as np
import openmc.data
import openmc.deplete
from branch_sensitivity import products,replace


class BranchTests(unittest.TestCase):
    def test_energy_dependent_yields_preserve_total_production(self):
        total=openmc.data.Tabulated1D([0.,2.],[2.,2.])
        ground=openmc.data.Tabulated1D([0.,2.],[1.,0.]);metastable=openmc.data.Tabulated1D([0.,2.],[0.,1.])
        records=[([1,1,74183,0],ground),([1,1-309500,74183,1],metastable)]
        evaluation=SimpleNamespace(section={(9,102):''})
        with patch('openmc.data.endf.get_head_record',return_value=[0,0,0,0,2,0]),patch('openmc.data.endf.get_tab1_record',side_effect=records):
            result=products(evaluation,'W182',102,[0,1,2],total)
        np.testing.assert_allclose(result['W183_m1'],[.5,1.5])
        np.testing.assert_allclose(sum(result.values()),[2,2])
        # Different local spectra require different branch fractions.
        self.assertEqual(result['W183_m1'][0]/2,.25)
        self.assertEqual(result['W183_m1'][1]/2,.75)

    def test_branch_replacement_preserves_parent_loss_and_rejects_unknown_targets(self):
        c=openmc.deplete.Chain()
        for name in ['W182','W183','W183_m1']:
            c.nuclide_dict[name]=len(c.nuclides);c.nuclides.append(openmc.deplete.Nuclide(name))
        c.reactions=['(n,gamma)']
        c['W182'].add_reaction('(n,gamma)','W183',1,.9);c['W182'].add_reaction('(n,gamma)','W183_m1',1,.1)
        replace(c,'W182','(n,gamma)',{'W183':.25,'W183_m1':.75})
        rates=openmc.deplete.ReactionRates(['cell'],list(c.nuclide_dict),c.reactions)
        rates.set('cell','W182','(n,gamma)',2)
        matrix=c.form_matrix(rates[0]).toarray()
        np.testing.assert_allclose(matrix[:,0],[-2,.5,1.5])
        with self.assertRaises(ValueError):replace(c,'W182','(n,gamma)',{'W183':.5,'missing':.5})
        with self.assertRaises(ValueError):replace(c,'W182','(n,gamma)',{'W183':.25,'W183_m1':.5})

    def test_persisted_rates_reject_a_changed_input_before_inventory_work(self):
        from branch_sensitivity import run
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);spectrum=root/'activation-spectrum-steel-n8-r1-101/spectrum-results.json'
            spectrum.parent.mkdir();spectrum.write_text('{}')
            (root/'activation-history-steel-v6-r2-n8.json').write_text('{}')
            (root/'activation-rates-steel-v3-n8.json').write_text(json.dumps(dict(inputSHA256={str(spectrum):'obsolete'})))
            with self.assertRaisesRegex(ValueError,'Stale activation rate input'):
                run(root,8,root/'new.json')
            self.assertFalse((root/'new.json').exists())

    def test_full_rate_per_residual_bounds_all_reviewed_branch_fractions(self):
        from activation_bound import bound
        c=openmc.deplete.Chain()
        for name in ['W182','W183','W183_m1']:
            c.nuclide_dict[name]=len(c.nuclides);c.nuclides.append(openmc.deplete.Nuclide(name))
        c.reactions=['(n,gamma)']
        c['W182'].add_reaction('(n,gamma)','W183',0,1)
        c['W182'].add_reaction('(n,gamma)','W183_m1',0,1)
        c['W183_m1'].add_reaction('(n,gamma)','W184',0,1)
        rates={'W182':{'(n,gamma)':1e-12}}
        upper=bound(c,{'W182':10},rates)['conditionalOmissionProbabilityUpper']
        for fraction in [0,.25,.5,1]:
            replace(c,'W182','(n,gamma)',{'W183':1-fraction,'W183_m1':fraction})
            actual=bound(c,{'W182':10},rates)['conditionalOmissionProbabilityUpper']
            self.assertLessEqual(actual,upper*(1+1e-12))


if __name__=='__main__':unittest.main()
