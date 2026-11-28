import tempfile
import unittest
from pathlib import Path
import numpy as np
from plastic_structure import PlasticStructure
from rust_assembly import ROOT, SOURCE_FILES, check_sources


class RustAssemblyTests(unittest.TestCase):
    def pair(self,support):
        film=dict(youngPa=120e9,poisson=.34,expansionPerK=16e-6,hardeningPa=8e8,yieldTableKPa=[[200,12e6],[600,8e6]])
        backing=dict(youngPa=193e9,poisson=.29,expansionPerK=17e-6,hardeningPa=1e9,yieldTableKPa=[[200,18e6],[600,10e6]])
        args=(np.array([0,.003,.009,.02]),np.array([0,.0002,.0007,.002]),1,dict(film=film,backing=backing),support,300)
        spring=dict(radial_support_pa_per_m=1e12,axial_support_pa_per_m=2e12,support_edge_width_m=.004) if support=='back-spring' else {}
        return [PlasticStructure(*args,backend=backend,**spring) for backend in ['rust','python-reference']]

    def test_independent_reference_matches_full_load_unload_states(self):
        for support in ['back-roller','back-clamped','back-spring']:
            native,reference=self.pair(support)
            for t in [325,350,325,300]:
                temperature=np.full((3,3),t)+np.array([[0,1,2],[2,3,4],[4,5,6]])*(t-300)/50
                a,b=native.solve(temperature,force_tolerance=1e-11),reference.solve(temperature,force_tolerance=1e-11)
                np.testing.assert_allclose(native.displacement,reference.displacement,rtol=1e-8,atol=1e-13)
                np.testing.assert_allclose(native.stress,reference.stress,rtol=1e-7,atol=.05)
                np.testing.assert_allclose(native.plastic,reference.plastic,rtol=1e-8,atol=1e-12)
                for key in ['plasticDissipationIncrementJ','hardeningStoredIncrementJ']:
                    self.assertAlmostEqual(a[key],b[key],delta=max(1e-10,abs(b[key])*1e-8))
                self.assertFalse(a['qualified']);self.assertEqual(a['assemblyBackend']['backend'],'rust-Q4-J2-v1')

    def test_failed_native_step_preserves_all_accepted_state(self):
        native,_=self.pair('back-clamped');native.solve(np.full((3,3),325))
        before=[getattr(native,key).copy() for key in ['displacement','temperature','stress','plastic']]
        for temperature,iterations in [(np.full((3,3),350),1),(np.full((3,3),700),30)]:
            with self.assertRaises(ValueError):native.solve(temperature,max_iterations=iterations)
            for key,expected in zip(['displacement','temperature','stress','plastic'],before):np.testing.assert_array_equal(getattr(native,key),expected)

    def test_stale_compiled_source_is_rejected(self):
        source=b''.join((ROOT/p).read_bytes() for p in SOURCE_FILES)
        self.assertEqual(len(check_sources(source)),64)
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);(root/'src').mkdir()
            for p in SOURCE_FILES:(root/p).write_bytes((ROOT/p).read_bytes())
            for name in ['src/lib.rs','src/thermal.rs']:
                (root/name).write_bytes(b'old implementation')
                with self.assertRaisesRegex(RuntimeError,'stale'):check_sources(source,root)
                (root/name).write_bytes((ROOT/name).read_bytes())

    def test_native_validation_rejects_nonfinite_state(self):
        native,_=self.pair('back-clamped');native.stress[0,0,0]=np.nan
        with self.assertRaises(ValueError):native.solve(np.full((3,3),325))
