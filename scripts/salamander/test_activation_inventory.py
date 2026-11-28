"""Independent Bateman and coverage controls for the full inventory solver."""
import unittest
import numpy as np
import openmc.deplete
from activation_inventory import evolve
from reaction_energy import ARCHIVE,evaluations,reaction_q
from fusion_chain import FNS,supplement
from activation_coverage import frontier
import zipfile
import io
import openmc.data


class FullInventoryTest(unittest.TestCase):
    def chain(self):
        chain=openmc.deplete.Chain()
        for i,name in enumerate(['H3','He3','He4','H2']):
            n=openmc.deplete.Nuclide(name)
            if name=='H3':
                n.half_life=2;n.decay_energy=5690;n.add_decay_mode('beta-','He3',1)
                n.add_reaction('(n,2n)','H2',-1.,1.)
            chain.nuclides.append(n);chain.nuclide_dict[name]=i
        chain.reactions=['(n,2n)']
        return chain

    def test_parent_loss_reaction_products_decay_and_fusion(self):
        chain=self.chain();decay=np.log(2)/2;reaction=.2;fusion=.1;loss=decay+reaction+fusion
        rows=evolve(chain,{'H3':100},{'H3':{'(n,2n)':reaction}},[0,10,15],fusion_per_tritium_s=fusion)
        at10=100*np.exp(-loss*10)
        self.assertAlmostEqual(rows[1]['atoms']['H3'],at10)
        self.assertAlmostEqual(rows[2]['atoms']['H3'],at10*np.exp(-decay*5))
        self.assertAlmostEqual(rows[1]['atoms']['H2'],100*reaction/loss*(1-np.exp(-loss*10)))
        self.assertAlmostEqual(rows[1]['atoms']['He4'],100*fusion/loss*(1-np.exp(-loss*10)))
        self.assertAlmostEqual(sum(rows[2]['atoms'].values()),100)
        crossed=evolve(chain,{'H3':100},{'H3':{'(n,2n)':reaction}},[15],fusion_per_tritium_s=fusion)
        self.assertAlmostEqual(crossed[0]['atoms']['H3'],rows[2]['atoms']['H3'])

    def test_missing_and_old_rate_records_are_rejected(self):
        for rates in [{},{'H3':{}}]:
            with self.assertRaisesRegex(ValueError,'reaction rates'):
                evolve(self.chain(),{'H3':100},rates,[10])

    def test_reactions_on_generated_products(self):
        chain=self.chain();chain['H3'].half_life=None;chain['H3'].decay_modes=[]
        chain['H2'].add_reaction('(n,gamma)','H3',1.,1.)
        chain.reactions.append('(n,gamma)')
        rates={'H3':{'(n,2n)':.2},'H2':{'(n,gamma)':.3}}
        row=evolve(chain,{'H3':100},rates,[10])[0]
        expected=100*(.3/.5+.2/.5*np.exp(-.5*10))
        self.assertAlmostEqual(row['atoms']['H3'],expected)
        self.assertAlmostEqual(row['atoms']['H2'],100-expected)

    def test_lumped_loss_is_applied_once_for_multiple_products(self):
        chain=self.chain();chain['H3'].half_life=None;chain['H3'].decay_modes=[]
        lumped={'H3':{'lossPerAtomS':.2,'productionPerAtomS':{'H2':.2,'H1':.4}}}
        h1=openmc.deplete.Nuclide('H1');chain.nuclide_dict['H1']=len(chain.nuclides);chain.nuclides.append(h1)
        row=evolve(chain,{'H3':100},{'H3':{'(n,2n)':0}},[10],lumped_rates=lumped)[0]
        lost=100*(1-np.exp(-2))
        self.assertAlmostEqual(row['atoms']['H3'],100-lost)
        self.assertAlmostEqual(row['atoms']['H2'],lost)
        self.assertAlmostEqual(row['atoms']['H1'],2*lost)

    def test_unknown_lumped_excitation_is_not_mapped_to_ground_state(self):
        chain=self.chain();rates={'H3':{'(n,2n)':0}}
        lumped={'H3':{'lossPerAtomS':.1,'productionPerAtomS':{'He3_e1':.1}}}
        self.assertEqual(frontier(chain,{'H3':1},rates,lumped)['unresolvedDaughters'],['He3_e1'])
        with self.assertRaisesRegex(ValueError,'Missing decay data'):
            evolve(chain,{'H3':1},rates,[1],lumped_rates=lumped)
        lumped['H3']['productionPerAtomS']['He3_e1']=0
        evolve(chain,{'H3':1},rates,[1],lumped_rates=lumped)

    def test_lithium_breakup_uses_physical_Q_and_produces_tritium(self):
        chain=openmc.deplete.Chain.from_xml(FNS)
        with zipfile.ZipFile(ARCHIVE) as files:
            raw=files.read(evaluations(ARCHIVE)['Li7']).decode()
        evaluation=openmc.data.endf.Evaluation(io.StringIO(raw))
        info,_=reaction_q(evaluation,52)
        self.assertEqual(info['breakup'],33)
        self.assertEqual(info['qmEV'],-2466700.)
        self.assertEqual(info['qiEV'],-2750000.)
        mappings,added=supplement(chain,'Li7',evaluation)
        self.assertIn(52,[r['mt'] for r in mappings['(n,nt)']])
        self.assertTrue(any(r['reaction']=='(n,nt)' and r['target']=='He4' for r in added))
        self.assertIn('H3',openmc.deplete.chain.REACTIONS['(n,nt)'].secondaries)


if __name__=='__main__':unittest.main()
