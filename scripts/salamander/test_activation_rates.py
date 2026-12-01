"""Analytical controls for spectrum collapse and ENDF threshold handling."""
import unittest
import json
import tempfile
from pathlib import Path
import numpy as np
import openmc.data
from activation_rates import group_average,read_cross_sections
from lumped_products import production_average
from beam_target import XS
from audit_activation import audit
from radiation_accounting import sha


class GroupIntegralTest(unittest.TestCase):
    def test_persisted_rates_reject_changed_dependencies_before_inventory(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);dependency=root/'chain.xml';dependency.write_text('old chain')
            rates=root/'rates.json'
            rates.write_text(json.dumps({'inputSHA256':{str(dependency):sha(dependency)}}))
            dependency.write_text('changed chain')
            output=root/'output.json'
            with self.assertRaisesRegex(ValueError,'Stale activation rate dependency'):
                audit(root,dependency,root/'library.xml',root/'spectrum.json',rates,output)
            self.assertFalse(output.exists())

    def test_cross_section_reader_matches_openmc_at_transport_temperature(self):
        library=openmc.data.DataLibrary.from_xml(XS)
        path=library.get_by_material('Cu63',data_type='neutron')['path']
        reference=openmc.data.IncidentNeutron.from_hdf5(path)
        actual=read_cross_sections(path)
        for mt in [2,16,102,103]:
            xs=actual.reactions[mt].xs['294K']
            expected=reference[mt].xs['294K']
            np.testing.assert_array_equal(xs.x,expected.x)
            np.testing.assert_array_equal(xs.y,expected.y)
            self.assertEqual(actual.reactions[mt].redundant,reference[mt].redundant)

    def test_product_integral_retains_quadratic_term_and_threshold(self):
        xs=openmc.data.Tabulated1D([1,3],[1,3])
        yields=openmc.data.Tabulated1D([1,3],[1,3])
        np.testing.assert_allclose(production_average(xs,yields,[0,1,3,4]),[0,13/3,0])
    def test_linear_integral_and_irregular_knots(self):
        xs=openmc.data.Tabulated1D([1,2,4],[2,4,8])
        np.testing.assert_allclose(group_average(xs,[1,1.5,3,4]),[2.5,4.5,7])

    def test_threshold_and_upper_cutoff_have_no_constant_tail(self):
        xs=openmc.data.Tabulated1D([2,4],[3,3])
        np.testing.assert_allclose(group_average(xs,[0,1,3,5,8]),[0,1.5,1.5,0])

    def test_reject_unprocessed_interpolation_and_reversed_bins(self):
        xs=openmc.data.Tabulated1D([1,4],[2,8],[2],[5])
        with self.assertRaisesRegex(ValueError,'linear'):
            group_average(xs,[1,4])
        with self.assertRaisesRegex(ValueError,'increase'):
            group_average(openmc.data.Tabulated1D([1,4],[2,8]),[4,1])


if __name__=='__main__':unittest.main()
