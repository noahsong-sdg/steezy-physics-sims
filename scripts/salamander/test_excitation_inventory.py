from copy import deepcopy
import unittest
from excitation_inventory import inventory
from radiation_accounting import EV_J


class ExcitationTests(unittest.TestCase):
    def history(self):
        return dict(regions=[dict(samples=[dict(timeS=0,atoms={'Nb93_m1':100,'Nb93':5}),
                                          dict(timeS=2,atoms={'Nb93_m1':50,'Nb93':55})])])

    def test_stored_energy_is_not_mean_decay_heat(self):
        result=inventory(self.history(),{'Nb93_m1':30770,'Nb93':0})
        self.assertAlmostEqual(result['samples'][0]['storedKnownExcitationJ']/(30770*EV_J),100)
        self.assertAlmostEqual(result['intervalNetStorageW'][0]/(30770*EV_J),-25)
        self.assertEqual(result['unresolvedMaximumAtomsPerRegion'],{})

    def test_missing_evaluation_remains_explicit(self):
        result=inventory(self.history(),{'Nb93':0})
        self.assertEqual(result['unresolvedMaximumAtomsPerRegion'],{'Nb93_m1':100})

    def test_reject_misaligned_or_negative_inventories(self):
        data=self.history();other=deepcopy(data['regions'][0]);other['samples'][1]['timeS']=3
        data['regions'].append(other)
        with self.assertRaises(ValueError):inventory(data,{'Nb93_m1':30770,'Nb93':0})
        data=self.history();data['regions'][0]['samples'][1]['atoms']['Nb93_m1']=-1
        with self.assertRaises(ValueError):inventory(data,{'Nb93_m1':30770,'Nb93':0})


if __name__=='__main__':unittest.main()
