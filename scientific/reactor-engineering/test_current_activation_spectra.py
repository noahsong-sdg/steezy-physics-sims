"""Check the target volume and stale-input boundaries."""
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import numpy as np
import openmc
from current_activation_spectra import regions, prepare, verify, sha


class SpectrumTest(unittest.TestCase):
    def test_full_target_volume_includes_outer_annulus(self):
        r, z, volumes = regions(.02, .07, 1e-6, .002, 8)
        self.assertEqual(volumes.shape, (2, 16))
        self.assertAlmostEqual(volumes.sum(), math.pi*7**2*.2001)
        self.assertAlmostEqual(volumes[0].sum()/volumes.sum(), (.02/.07)**2)
        self.assertAlmostEqual(volumes[:, :8].sum(), math.pi*7**2*.0001)
        self.assertTrue(np.all(np.diff(z) > 0))
        self.assertAlmostEqual(r[-1], 7.)

    def test_invalid_and_old_beam_only_domains(self):
        for beam, target in ((.07, .07), (.08, .07), (.02, float('nan'))):
            with self.assertRaises(ValueError):
                regions(beam, target, 1e-6, .002, 8)

    def test_changed_persisted_input_is_rejected(self):
        with TemporaryDirectory() as temporary:
            path = Path(temporary)/'source.json'
            path.write_text('old source')
            record = {str(path): sha(path)}
            verify(record)
            path.write_text('new source')
            with self.assertRaisesRegex(ValueError, 'Changed activation input'):
                verify(record)

    def test_prepare_uses_current_cells_and_target_radius(self):
        with TemporaryDirectory() as temporary:
            folder = Path(temporary)/'case'
            meta = prepare('copper', 8, 1, 10, 101, folder)
            model = openmc.Model.from_xml(*(folder/f'{n}.xml' for n in ('geometry', 'materials', 'settings', 'tallies')))
            spectrum = next(t for t in model.tallies if t.name == 'target spectrum')
            mesh = next(f.mesh for f in spectrum.filters if isinstance(f, openmc.MeshFilter))
            cell_filter = next(f for f in spectrum.filters if isinstance(f, openmc.CellFilter))
            cells = model.geometry.get_all_cells()
            self.assertEqual({cells[int(i)].name for i in cell_filter.bins}, {'film', 'backing'})
            self.assertAlmostEqual(mesh.r_grid[-1], 7.)
            source = json.loads((folder/'source.json').read_text())
            self.assertLess(source['radiusM']*100, mesh.r_grid[-1])
            self.assertEqual(model.settings.statepoint['batches'], [20])
            verify(meta['inputSHA256'])

class AnalysisTest(unittest.TestCase):
    def test_fine_depth_mapping_uses_volume_and_conservative_error(self):
        from audit_current_activation_spectra import collapse
        mean = np.array([[[1.], [3.], [5.], [7.]]]*2)
        error = np.ones_like(mean)*.2
        volume = np.array([[1., 3., 1., 3.]]*2)
        mapped, uncertainty = collapse(mean, error, volume)
        np.testing.assert_allclose(mapped[:, :, 0], [[2.5, 6.5]]*2)
        np.testing.assert_allclose(uncertainty, .2)

    def test_shared_histories_do_not_use_independent_errors(self):
        from audit_current_activation_spectra import comparison
        self.assertTrue(comparison([1.], [.1], [2.], [.1], False)['passed'])
        self.assertFalse(comparison([1.], [.1], [2.], [.1], True)['passed'])

    def test_macroscopic_rate_uses_atom_density_without_extra_barn_factor(self):
        from types import SimpleNamespace
        from fold_current_activation_spectra import macroscopic
        material = SimpleNamespace(get_nuclide_atom_densities=lambda: {'X1': .05})
        library = SimpleNamespace(get_by_material=lambda *args: {'path': 'evaluation.h5'})
        reaction = lambda value: SimpleNamespace(xs={'293K': openmc.data.Tabulated1D([1., 3.], [value, value])})
        data = SimpleNamespace(reactions={102: reaction(3.), 16: reaction(2.)})
        xs, _ = macroscopic(material, library, np.array([1., 2., 3.]), {'evaluation.h5': data})
        np.testing.assert_allclose(xs, [[.15, .15], [.1, .1]])

    def test_missing_initial_evaluation_is_not_zero(self):
        from types import SimpleNamespace
        from fold_current_activation_spectra import macroscopic
        material = SimpleNamespace(get_nuclide_atom_densities=lambda: {'X1': .05})
        library = SimpleNamespace(get_by_material=lambda *args: None)
        with self.assertRaisesRegex(ValueError, 'Missing initial-material'):
            macroscopic(material, library, np.array([1., 2.]), {})


class AngularTest(unittest.TestCase):
    def test_weighted_source_preserves_isotropic_moments_and_original_strengths(self):
        from stratified_activation_spectra import stratify, EDGES
        sources = [openmc.IndependentSource(space=openmc.stats.Point(), angle=openmc.stats.Isotropic(), strength=p)
            for p in (.3, .7)]
        strata = stratify(sources)
        physical = np.array([s.strength for s in strata])
        q = 1/len(strata)
        weights = physical/q
        self.assertAlmostEqual(np.sum(q*weights), 1.)
        np.testing.assert_allclose(physical.reshape(2, -1).sum(axis=1), [.3, .7])
        first = (EDGES[:-1]+EDGES[1:])/2
        second = (EDGES[:-1]**2+EDGES[:-1]*EDGES[1:]+EDGES[1:]**2)/3
        self.assertAlmostEqual(np.sum(physical*np.tile(first, 2)), 0.)
        self.assertAlmostEqual(np.sum(physical*np.tile(second, 2)), 1/3)
        for index, source in enumerate(sources):
            self.assertIs(strata[index*12].space, source.space)
            self.assertIs(strata[index*12].energy, source.energy)

    def test_nonisotropic_source_cannot_enter_isotropic_control(self):
        from stratified_activation_spectra import stratify
        with self.assertRaisesRegex(ValueError, 'isotropic source'):
            stratify([openmc.IndependentSource(angle=openmc.stats.Monodirectional())])


class WeightedAuditTest(unittest.TestCase):
    def settings(self):
        from stratified_activation_spectra import stratify
        parent = openmc.Settings()
        parent.source = [openmc.IndependentSource(space=openmc.stats.Point(), angle=openmc.stats.Isotropic())]
        changed = openmc.Settings()
        changed.source = stratify(parent.source)
        changed.uniform_source_sampling = True
        return changed, parent

    def test_independent_source_audit(self):
        from audit_stratified_activation import source_check
        from stratified_activation_spectra import EDGES
        settings, parent = self.settings()
        np.testing.assert_allclose(source_check(settings, parent, EDGES), [1., 0., 1/3], atol=1e-14)

    def test_old_unweighted_or_changed_source_is_rejected(self):
        from audit_stratified_activation import source_check
        from stratified_activation_spectra import EDGES
        settings, parent = self.settings()
        settings.uniform_source_sampling = False
        with self.assertRaisesRegex(ValueError, 'weighted uniform'):
            source_check(settings, parent, EDGES)
        settings.uniform_source_sampling = True
        settings.source[0].strength *= 2
        with self.assertRaisesRegex(ValueError, 'physical stratum strength'):
            source_check(settings, parent, EDGES)


if __name__ == '__main__':
    unittest.main()
