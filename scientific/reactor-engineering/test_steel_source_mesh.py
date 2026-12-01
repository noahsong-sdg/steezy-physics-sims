import unittest
import openmc
from lxml import etree
from steel_source_mesh import refine_source_mesh


class SourceMeshTests(unittest.TestCase):
    def setUp(self):
        openmc.reset_auto_ids()
        cylinder = openmc.YCylinder(r=1.5)
        low, high = openmc.YPlane(y0=-13.5), openmc.YPlane(y0=0)
        source = openmc.Cell(cell_id=10, region=+low & -high & -cylinder)
        material = openmc.Material();material.add_nuclide('Fe56', 1.)
        other = openmc.Cell(cell_id=1, fill=material, region=+high)
        self.geometry = openmc.Geometry(openmc.Universe(universe_id=1, cells=[source, other]))
        mesh = openmc.RegularMesh(mesh_id=2)
        mesh.lower_left = [-63.5, -14.1, -59.5];mesh.upper_right = [63.5, 151.56, 67.5];mesh.dimension = [10, 27, 10]
        self.settings = openmc.Settings()
        self.settings.source = openmc.IndependentSource(space=openmc.stats.Point((0, 0, 0)))
        self.settings.random_ray = {'source_region_meshes': [(mesh, [self.geometry.root_universe])]}

    def test_local_refinement_preserves_source_and_other_assignments(self):
        before = etree.tostring(self.settings.source[0].to_xml_element())
        result = refine_source_mesh(self.settings, self.geometry, .5)
        global_pair, local_pair = self.settings.random_ray['source_region_meshes']
        self.assertEqual([c.id for c in global_pair[1]], [1])
        self.assertEqual([c.id for c in local_pair[1]], [10])
        self.assertEqual(list(local_pair[0].x_grid), [-1.5, -.5, .5, 1.5])
        self.assertEqual(list(local_pair[0].y_grid), [-13.5, -.5, 0.])
        self.assertEqual(result['exactSourceVolumeCm3'], .5)
        self.assertEqual(result['sourceCentroidCm'], [0., -.25, 0.])
        self.assertEqual(etree.tostring(self.settings.source[0].to_xml_element()), before)

    def test_previously_refined_settings_are_rejected(self):
        refine_source_mesh(self.settings, self.geometry, 1.)
        with self.assertRaisesRegex(ValueError, 'already refined'):
            refine_source_mesh(self.settings, self.geometry, .5)

    def test_invalid_width_and_changed_source_are_rejected(self):
        for h in [0, -1, 1.1, float('nan'), True]:
            with self.assertRaises(ValueError):refine_source_mesh(self.settings, self.geometry, h)
        self.settings.source[0].space = openmc.stats.Point((0, -.01, 0))
        with self.assertRaisesRegex(ValueError, 'origin'):
            refine_source_mesh(self.settings, self.geometry, .5)

    def test_changed_source_geometry_is_rejected(self):
        self.geometry.get_all_cells()[10].region &= -openmc.XPlane(x0=0)
        with self.assertRaisesRegex(ValueError, 'bounds'):
            refine_source_mesh(self.settings, self.geometry, .5)


if __name__ == '__main__':unittest.main()
