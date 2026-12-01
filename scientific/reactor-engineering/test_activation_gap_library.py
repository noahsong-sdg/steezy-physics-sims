"""Reject incorrect physical-state aliases before neutron reconstruction."""
from copy import deepcopy
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import openmc.data
import openmc.deplete
import numpy as np
from run_activation_gap import state_controls
from activation_gap_library import match_state


class StateMatchTest(unittest.TestCase):
    def evaluation(self,name,z=73,a=182,level=29,energy=519587.):
        return SimpleNamespace(gnds_name=name,target=dict(atomic_number=z,mass_number=a,state=level,excitation_energy=energy))

    def test_known_tantalum_label_difference_matches_physical_level(self):
        neutron=self.evaluation('Ta182_m1',energy=519577.)
        decay=self.evaluation('Ta182_m2')
        before=deepcopy(neutron.target)
        result=match_state('Ta182_m2',neutron,decay)
        self.assertEqual(result['neutronName'],'Ta182_m1')
        self.assertEqual(result['decayName'],'Ta182_m2')
        self.assertEqual(neutron.target,before)

    def test_first_tantalum_isomer_cannot_replace_second(self):
        neutron=self.evaluation('Ta182_m1',level=1,energy=16273.)
        with self.assertRaisesRegex(ValueError,'different nuclear levels'):
            match_state('Ta182_m2',neutron,self.evaluation('Ta182_m2'))

    def test_wrong_excitation_mass_and_unlisted_alias_are_rejected(self):
        for neutron in (self.evaluation('Ta182_m1',energy=600000.),self.evaluation('Ta182_m1',a=181),self.evaluation('Ta182_m3')):
            with self.assertRaises(ValueError):match_state('Ta182_m2',neutron,self.evaluation('Ta182_m2'))
        with self.assertRaisesRegex(ValueError,'Wrong decay'):
            match_state('Ta182_m2',self.evaluation('Ta182_m1'),self.evaluation('Ta182_m1'))

    def test_state_controls_include_deexcitation_and_preserve_ground_production(self):
        chain=openmc.deplete.Chain()
        for name in ('Ta182','Ta182_m1','Ta182_m2'):
            chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(openmc.deplete.Nuclide(name))
        reaction=SimpleNamespace(xs={'293K':openmc.data.Tabulated1D([1.,2.],[3.,3.])})
        data=SimpleNamespace(reactions={4:reaction})
        spectrum=dict(flux=[[2.]],fluxSE=[[0.]],energyEdgesEV=[1.,2.])
        with patch('run_activation_gap.read_cross_sections',return_value=data):
            result=state_controls(chain,{'Ta182':'ground','Ta182_m2':'second'},spectrum)
        self.assertEqual(result['Ta182']['states'],['Ta182_m1','Ta182_m2'])
        self.assertEqual(result['Ta182_m2']['states'],['Ta182','Ta182_m1'])
        np.testing.assert_allclose(result['Ta182_m2']['ratesS'],[6e-24])


if __name__=='__main__':unittest.main()
