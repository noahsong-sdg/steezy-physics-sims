import unittest
import numpy as np
from delayed_transient import reference


class TransientReferenceTests(unittest.TestCase):
    def source(self):
        return dict(beam=dict(beamAreaM2=1),target=dict(filmHeatCapacityJm3K=2,
            backingHeatCapacityJm3K=2,filmConductivityWMK=3,
            backingConductivityWMK=3,backHeatTransferWM2K=4))

    def test_constant_power_reaches_independent_steady_solution(self):
        # Two unit cells: insulated front, unit volumetric heat, Robin back.
        # Exact nodal rises are [7/6, 1, 1/2] for power [1,1].
        result=reference([0,1,2],[[1,1],[1,1]],[0,1000],self.source(),[1000])
        np.testing.assert_allclose(result[0],[7/6,1,1/2],rtol=1e-12,atol=1e-12)

    def test_linear_source_is_invariant_under_knot_subdivision(self):
        source=self.source()
        coarse=reference([0,1,2],[[1,2],[3,4]],[0,2],source,[1,2])
        split=reference([0,1,2],[[1,2],[2,3],[3,4]],[0,1,2],source,[1,2])
        np.testing.assert_allclose(coarse,split,rtol=1e-12,atol=1e-12)
        with self.assertRaisesRegex(ValueError,'skipped a source knot'):
            reference([0,1,2],[[1,2],[2,3],[3,4]],[0,1,2],source,[2])


if __name__=='__main__':unittest.main()
