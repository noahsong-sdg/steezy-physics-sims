"""Controls for explicit evaluated inelastic-isomer conversion."""
import io
import unittest
import zipfile
from types import SimpleNamespace
from unittest.mock import patch
import numpy as np
import openmc.data
import openmc.deplete
from activation_inventory import evolve
from lumped_products import inelastic_isomers,add_inelastic
from reaction_energy import ARCHIVE,evaluations


class InelasticIsomerTest(unittest.TestCase):
    def test_original_niobium_production_and_threshold(self):
        with zipfile.ZipFile(ARCHIVE) as archive:
            evaluation=openmc.data.endf.Evaluation(io.StringIO(
                archive.read(evaluations(ARCHIVE)['Nb93']).decode()))
        products=inelastic_isomers('Nb93',evaluation,[0,30000,40000,50000])
        self.assertEqual(set(products),{'Nb93_m1'})
        self.assertEqual(products['Nb93_m1'][0],0.)
        self.assertGreater(products['Nb93_m1'][2],products['Nb93_m1'][1])
        with self.assertRaisesRegex(ValueError,'Unresolved'):
            inelastic_isomers('W183',evaluation,[0,50000])

    def test_loss_equals_gain_and_preserves_existing_mt5(self):
        records=[{'Nb93':dict(lossPerAtomS=2.,lossConservativeSE=.2,
            productionPerAtomS={'H1':3.},productionConservativeSE={'H1':.3})},{}]
        add_inelastic(records,'Nb93',{'Nb93_m1':np.array([2.,4.])},
            np.array([[1e24,2e24],[3e24,4e24]]),np.ones((2,2))*1e23)
        self.assertAlmostEqual(records[0]['Nb93']['lossPerAtomS'],12.)
        self.assertAlmostEqual(records[0]['Nb93']['productionPerAtomS']['Nb93_m1'],10.)
        self.assertEqual(records[0]['Nb93']['productionPerAtomS']['H1'],3.)
        self.assertAlmostEqual(records[1]['Nb93']['lossPerAtomS'],22.)
        self.assertAlmostEqual(records[1]['Nb93']['productionPerAtomS']['Nb93_m1'],22.)

    def test_conversion_and_isomer_decay_across_shutdown(self):
        chain=openmc.deplete.Chain()
        for name in ['Nb93','Nb93_m1']:
            node=openmc.deplete.Nuclide(name)
            if name.endswith('_m1'):
                node.half_life=np.log(2)/.1
                node.add_decay_mode('IT','Nb93',1.)
            chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(node)
        extra={'Nb93':dict(lossPerAtomS=.2,productionPerAtomS={'Nb93_m1':.2})}
        rows=evolve(chain,{'Nb93':100},{},[10,15],lumped_rates=extra)
        expected=100*.2/.3*(1-np.exp(-.3*10))
        self.assertAlmostEqual(rows[0]['atoms']['Nb93_m1'],expected)
        self.assertAlmostEqual(rows[1]['atoms']['Nb93_m1'],expected*np.exp(-.1*5))
        for row in rows:self.assertAlmostEqual(sum(row['atoms'].values()),100.)

    def test_no_energy_proximity_fallback_or_missing_identity(self):
        self.assertEqual(inelastic_isomers('W183',SimpleNamespace(section={}),[0,1]),{})
        with self.assertRaisesRegex(ValueError,'Missing inelastic product identities'):
            inelastic_isomers('Nb93',SimpleNamespace(section={(10,4):''}),[0,1])
        evaluation=SimpleNamespace(section={(8,4):'',(10,4):''})
        with patch('openmc.data.endf.get_head_record',return_value=(0,0,0,0,1,0)),patch(
                'openmc.data.endf.get_list_record',return_value=((41093.,30821.,10,1,6,0),[508118000.])):
            with self.assertRaisesRegex(ValueError,'Unresolved'):
                inelastic_isomers('Nb93',evaluation,[0,1])


if __name__=='__main__':unittest.main()
