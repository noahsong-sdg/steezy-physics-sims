"""Check material boundaries, source births, and branch-envelope invariants."""
from copy import deepcopy
import unittest
import numpy as np
import openmc
import openmc.deplete
from current_inventory_transport import alternate_sources, EDGES
from current_inventory_history import initial_atoms, replace_initial_rates, fusion_births, all_residual_states
from audit_stratified_activation import source_check


class InventoryTest(unittest.TestCase):
    def test_alternate_proposal_preserves_physical_source(self):
        source=openmc.IndependentSource(space=openmc.stats.Point((0,0,0)),energy=openmc.stats.Discrete([14e6],[1]),strength=3.,angle=openmc.stats.Isotropic())
        parent=openmc.Settings();parent.source=[source]
        settings=openmc.Settings();settings.source=alternate_sources(parent.source);settings.uniform_source_sampling=True
        np.testing.assert_allclose(source_check(deepcopy(settings),parent,EDGES),[1,0,1/3],atol=1e-14)
        self.assertEqual(len(settings.source),14)
        settings.source[2].strength*=1.01
        with self.assertRaisesRegex(ValueError,'strength'):
            source_check(settings,parent,EDGES)

    def test_atom_normalization_uses_full_region_and_material(self):
        record=dict(volumesCM3=[2.]*64,initialDensities={'film':{'H3':.03},'backing':{'Cu63':.04}})
        self.assertEqual(initial_atoms(record,0),{'H3':.06e24})
        self.assertEqual(initial_atoms(record,32),{'H3':.06e24})
        self.assertEqual(initial_atoms(record,16),{'Cu63':.08e24})

    def test_native_initial_rates_do_not_zero_generated_products_elsewhere(self):
        means=[{'H3':{'(n,2n)':7.}} for _ in range(64)]
        errors=deepcopy(means)
        record={'isotopeReactions':[dict(cell='film',nuclide='H3',mts=[16],channels={'(n,2n)':[16]},
            perAtomS=[[2.]]*64,perAtomSE=[[.1]]*64)]}
        replace_initial_rates(record,means,errors)
        for i in range(64):
            self.assertEqual(means[i]['H3']['(n,2n)'],2. if i%32<16 else 7.)

    def test_fusion_consumption_stays_in_the_beam_footprint(self):
        record={'zCM':np.r_[np.linspace(0,.0001,17),np.linspace(.0001,.1,17)[1:]].tolist()}
        source={'result':{'particleRateS':100.},'bins':[dict(z0M=0,z1M=1e-6,probability=.2)]}
        values=[fusion_births(record,i,source) for i in range(64)]
        self.assertAlmostEqual(sum(values),20.)
        self.assertTrue(all(v==0 for v in values[16:]))

    def test_branch_envelope_preserves_decay_and_covers_each_residual(self):
        chain=openmc.deplete.Chain()
        for name in ('Cu63','Cu64','Cu64_m1'):
            node=openmc.deplete.Nuclide(name);chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(node)
        chain['Cu63'].add_reaction('(n,gamma)','Cu64',0.,1.)
        chain['Cu64_m1'].half_life=1.
        upper,changed=all_residual_states(chain)
        self.assertEqual({r.target:r.branching_ratio for r in upper['Cu63'].reactions},{'Cu64':1.,'Cu64_m1':1.})
        self.assertEqual(len(chain['Cu63'].reactions),1)
        self.assertEqual(upper['Cu64_m1'].half_life,1.)
        self.assertIn('Cu63',changed)
        chain['Cu63'].reactions[0]=chain['Cu63'].reactions[0]._replace(branching_ratio=2.)
        chain['Cu63'].reactions.append(chain['Cu63'].reactions[0]._replace(branching_ratio=.5))
        upper,_=all_residual_states(chain)
        self.assertEqual({r.target:r.branching_ratio for r in upper['Cu63'].reactions},{'Cu64':2.5,'Cu64_m1':2.5})


if __name__=='__main__':
    unittest.main()
