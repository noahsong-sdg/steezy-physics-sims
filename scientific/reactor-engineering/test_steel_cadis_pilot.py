import unittest
import openmc
from steel_cadis_pilot import isotropic_importance_sources, window_coverage
from types import SimpleNamespace
import numpy as np


class ImportanceSourceTests(unittest.TestCase):
    def test_directional_benchmark_source_is_not_mutated(self):
        original = openmc.IndependentSource(
            space=openmc.stats.Point((1, 2, 3)),
            angle=openmc.stats.Monodirectional((0, 1, 0)),
            energy=openmc.stats.Discrete([14e6], [1]), strength=.25)
        result = isotropic_importance_sources([original])[0]
        self.assertIsInstance(original.angle, openmc.stats.Monodirectional)
        self.assertIsInstance(result.angle, openmc.stats.Isotropic)
        self.assertEqual(result.strength, original.strength)
        self.assertEqual(result.space.xyz, original.space.xyz)
        self.assertEqual(list(result.energy.x), list(original.energy.x))
        self.assertIsNot(result.energy, original.energy)

    def test_linear_spectrum_is_integrated_at_group_boundaries(self):
        source = openmc.IndependentSource(energy=openmc.stats.Tabular([0, 2], [0, 1]))
        result = isotropic_importance_sources([source], [0, 1, 2])[0]
        self.assertEqual(list(result.energy.p), [.25, .75])
        self.assertIsInstance(source.energy, openmc.stats.Tabular)

    def test_disabled_or_nonfinite_windows_are_not_usable(self):
        self.assertFalse(window_coverage([SimpleNamespace(lower_ww_bounds=np.array([-1., 0., np.nan]))])['usable'])
        self.assertFalse(window_coverage([])['usable'])
        self.assertTrue(window_coverage([SimpleNamespace(lower_ww_bounds=np.array([.1]))])['usable'])


class ImportanceDomainTests(unittest.TestCase):
    @staticmethod
    def model():
        planes=[openmc.XPlane(x0=-2,boundary_type='vacuum'),openmc.XPlane(x0=2,boundary_type='vacuum'),
                openmc.YPlane(y0=-3,boundary_type='vacuum'),openmc.YPlane(y0=7,boundary_type='vacuum'),
                openmc.ZPlane(z0=-4,boundary_type='vacuum'),openmc.ZPlane(z0=4,boundary_type='vacuum')]
        cell=openmc.Cell(region=+planes[0]&-planes[1]&+planes[2]&-planes[3]&+planes[4]&-planes[5])
        model=openmc.Model(geometry=openmc.Geometry([cell]))
        model.settings.energy_mode='multi-group'
        model.settings.source=openmc.IndependentSource(space=openmc.stats.Point((0,0,0)),energy=openmc.stats.Discrete([14e6],[1]))
        model.settings.random_ray={'ray_source':openmc.IndependentSource(space=openmc.stats.Box((-1,-1,-1),(1,1,1))),
                                   'distance_inactive':30.,'distance_active':150.}
        mesh=openmc.RegularMesh();mesh.dimension=(2,3,2)
        mesh.lower_left=(-1,-1,-1);mesh.upper_right=(1,1,1)
        model.settings.weight_window_generators=[openmc.WeightWindowGenerator(mesh,method='fw_cadis')]
        return model,mesh,planes

    def test_finite_boundary_planes_replace_the_inherited_small_ray_box(self):
        from steel_cadis_pilot import configure_importance_domain
        model,mesh,_=self.model()
        from lxml import etree
        source_before=[etree.tostring(s.to_xml_element()) for s in model.settings.source]
        physical_source=model.settings.source[0]
        record=configure_importance_domain(model,mesh)
        self.assertEqual(record['lowerLeftCm'],[-2,-3,-4])
        self.assertEqual(record['upperRightCm'],[2,7,4])
        self.assertEqual(list(model.settings.random_ray['ray_source'].space.lower_left),[-2,-3,-4])
        self.assertEqual(list(model.settings.random_ray['ray_source'].space.upper_right),[2,7,4])
        self.assertIsInstance(model.settings.random_ray['ray_source'].angle,openmc.stats.Isotropic)
        self.assertIs(model.settings.random_ray['source_region_meshes'][0][0],mesh)
        self.assertIs(model.settings.weight_window_generators[0].mesh,mesh)
        self.assertIs(model.settings.source[0],physical_source)
        self.assertEqual(source_before,[etree.tostring(s.to_xml_element()) for s in model.settings.source])
        self.assertAlmostEqual(record['inactiveDistanceCm'],np.linalg.norm([4,10,8]))
        self.assertAlmostEqual(record['activeDistanceCm'],5*np.linalg.norm([4,10,8]))

    def test_persisted_old_settings_acquire_one_shared_mesh_on_roundtrip(self):
        from pathlib import Path
        import tempfile
        from steel_cadis_pilot import configure_importance_domain
        with tempfile.TemporaryDirectory() as temp:
            model,_,_=self.model();path=Path(temp)/'model.xml'
            model.export_to_model_xml(path=path)
            old=openmc.Model.from_model_xml(path)
            self.assertNotIn('source_region_meshes',old.settings.random_ray)
            mesh=old.settings.weight_window_generators[0].mesh
            configure_importance_domain(old,mesh)
            old.export_to_model_xml(path=path)
            restored=openmc.Model.from_model_xml(path)
            generator=restored.settings.weight_window_generators[0]
            decomposition=restored.settings.random_ray['source_region_meshes'][0][0]
            self.assertEqual(generator.mesh.id,decomposition.id)
            self.assertEqual(list(decomposition.lower_left),[-2,-3,-4])
            self.assertEqual(list(decomposition.upper_right),[2,7,4])
            self.assertEqual(len(restored.settings.source),1)
            self.assertEqual(list(restored.settings.source[0].energy.x),[14e6])

    def test_nonrectangular_or_incomplete_boundary_is_not_guessed(self):
        from steel_cadis_pilot import configure_importance_domain
        for boundary in ['transmission','reflective']:
            model,mesh,planes=self.model();planes[0].boundary_type=boundary
            with self.assertRaisesRegex(ValueError,'vacuum'):
                configure_importance_domain(model,mesh)


if __name__ == '__main__':
    unittest.main()
