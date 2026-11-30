import unittest
from unittest.mock import patch
from types import SimpleNamespace
import openmc
from official_fng import CELLS
import numpy as np
from steel_response_importance import group_average, configure


class ResponseImportanceTests(unittest.TestCase):
    def test_constant_and_outside_range(self):
        np.testing.assert_array_equal(group_average([1,3],[2,2],[0,1,2,3,4]),[0,2,2,0])

    def test_linear_partial_groups(self):
        np.testing.assert_allclose(group_average([1,3],[1,3],[0,2,4]),[.75,1.25])

    def test_threshold_knots(self):
        np.testing.assert_allclose(group_average([0,1,2],[0,0,2],[0,2]),[.5])

    def test_redundant_linear_knots(self):
        np.testing.assert_allclose(group_average([0,1,2],[0,1,2],[0,.5,2]),
                                   group_average([0,2],[0,2],[0,.5,2]))

    def test_user_sources_clear_inherited_targets_and_keep_cells(self):
        cells = {cell: openmc.Cell() for cell in CELLS[1][8:]}
        generator = SimpleNamespace(targets=[1])
        settings = SimpleNamespace(weight_window_generators=[generator], random_ray={})
        model = SimpleNamespace(settings=settings, geometry=SimpleNamespace(get_all_cells=lambda:cells),
                                materials=SimpleNamespace(cross_sections='unused'))
        tallies = []
        for name in ['nb93','al27','ni58','au197']:
            response = openmc.EnergyFunctionFilter([0,20e6],[1,1])
            tallies.append(SimpleNamespace(name=name+'_irdff_rr',find_filter=lambda kind,r=response:r))
        with patch('steel_response_importance.load_multigroup_model',return_value=model), \
             patch('steel_response_importance.require_balanced_library',return_value={'passed':True}) as balance, \
             patch.object(openmc.Tallies,'from_xml',return_value=tallies):
            configured, record = configure('unused','unused')
        balance.assert_called_once_with('unused')
        self.assertIsNone(generator.targets)
        self.assertEqual(len(settings.random_ray['adjoint_source']), 5)
        for source, cell in zip(settings.random_ray['adjoint_source'], CELLS[1][8:]):
            self.assertEqual(source.constraints['domain_ids'], [cells[cell].id])
            np.testing.assert_allclose(source.energy.p, record['combinedShape'])
        self.assertIs(configured,model)

    def test_invalid_response(self):
        for x,y,e,kind in [([0,0],[1,2],[0,1],'linear-linear'),
                           ([0,1],[-1,2],[0,1],'linear-linear'),
                           ([0,1],[1,float('nan')],[0,1],'linear-linear'),
                           ([0,1],[1,2],[1,0],'linear-linear'),
                           ([0,1],[1,2],[0,1],'log-log')]:
            with self.subTest(x=x,y=y,e=e,kind=kind),self.assertRaises(ValueError):
                group_average(x,y,e,kind)


if __name__=='__main__':unittest.main()
