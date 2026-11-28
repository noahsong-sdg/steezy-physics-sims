import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
from discretization import split_depth
from sensitivity import variants
from test_engineering import run

ROOT=Path(__file__).resolve().parents[2]


class DepthRefinementTests(unittest.TestCase):
    def test_fixed_source_refinement_conserves_each_deposition_integral(self):
        source=run();original=copy.deepcopy(source)
        refined=split_depth(source,4)
        self.assertEqual(source,original)
        self.assertEqual(refined['config']['depthCells'],8)
        self.assertEqual(refined['config']['backingCells'],8)
        for old,new in zip(source['history'],refined['history']):
            self.assertAlmostEqual(sum(new['cellDepositedPowerW']),old['assemblyHeatW'],places=10)
            self.assertEqual(new['cellDepositedPowerW'][:8],[old['cellDepositedPowerW'][0]/4]*8)
            self.assertTrue(np.all(np.asarray(new['cellDepositedPowerW'])>=0))
        for factor in [0,1.5,-1]:
            with self.assertRaises(ValueError): split_depth(source,factor)

    def test_variants_do_not_mutate_baseline_or_deposited_power(self):
        source=run();case=json.loads((ROOT/'scientific/reactor-engineering/copper.json').read_text())
        original=copy.deepcopy((source,case));cases=list(variants(source,case))
        self.assertEqual((source,case),original)
        self.assertEqual(len(cases),16)
        self.assertEqual(len({entry[0] for entry in cases}),16)
        for _,s,c,_ in cases:
            self.assertEqual(s['history'],source['history'])
            self.assertIsNot(c,case)


@unittest.skipUnless(importlib.util.find_spec('openmc'),'Native OpenMC environment required')
class PublishedDeckTests(unittest.TestCase):
    def test_photon_lower_edges_are_not_neutron_upper_edges(self):
        from published import align_spectrum
        measured=[dict(Energy=e,Value=v,Error=.01) for e,v in [(.5,10),(.6,20),(.7,30)]]
        rows=align_spectrum(np.array([0,.5,.6,.7]),np.array([999,1,2]),np.array([1,.01,.02]),measured,'photon')
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]['lowerMeV'],.5)
        self.assertAlmostEqual(rows[0]['ratio'],1)
        self.assertAlmostEqual(rows[1]['ratio'],1)
        neutron=align_spectrum(np.array([0,.5,.6,.7]),np.array([999,1,2]),np.ones(3),measured,'neutron')
        self.assertEqual(neutron[0]['measured'],20)
        self.assertEqual(neutron[-1]['upperMeV'],.7)

    def test_copper_materials_are_not_placeholder_isotopes(self):
        from published import materials
        deck=ROOT/'output/published-benchmarks/iaea/jade_open_benchmarks/inputs/Oktavian/Oktavian_Cu/mcnp/Oktavian_Cu.i'
        if not deck.exists(): self.skipTest('Fetch pinned public benchmark first')
        copper,steel=materials(deck.read_text())
        self.assertEqual(copper.density,6.0123)
        fractions={n.name:n.percent for n in copper.nuclides}
        self.assertAlmostEqual(fractions['Cu65'],.308293)
        self.assertIn('Fe56',{n.name for n in steel.nuclides})
        self.assertGreater(len(steel.nuclides),3)

    def test_tally_and_histogram_have_normalized_published_units(self):
        from published import build
        root=ROOT/'output/published-benchmarks/iaea'
        if not (root/'jade_open_benchmarks/inputs/Oktavian/Oktavian_Cu').exists(): self.skipTest('Fetch pinned public benchmark first')
        with tempfile.TemporaryDirectory() as folder:
            model=build(root,Path(folder)/'new','Cu',25,101)
            self.assertAlmostEqual(model.settings.source[0].energy.integral(),1,places=12)
            self.assertNotIn(6,model.geometry.get_all_cells())
            self.assertEqual(model.tallies[0].scores,['current'])
            self.assertTrue(model.settings.photon_transport)
            self.assertEqual(model.settings.cutoff['energy_neutron'],1000)
            with self.assertRaises(FileExistsError): build(root,Path(folder)/'new','Cu',25,101)


class ReportingTests(unittest.TestCase):
    def test_bands_partition_boundary_bins_without_double_counting(self):
        from compare_campaigns import describe_spectrum
        row=dict(lowerMeV=.9,upperMeV=1.1,measured=2,calculated=4,calculatedSE=.1,ratio=2)
        bands=describe_spectrum([row],'photon')['bands']
        self.assertEqual(len(bands),2)
        self.assertAlmostEqual(sum(b['measuredIntegral'] for b in bands),.4)
        self.assertTrue(all(abs(b['ratio']-2)<1e-12 for b in bands))
    def test_old_photon_alignment_report_is_rejected(self):
        from compare_campaigns import report
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);path=root/'published-benchmarks/oktavian-cu-101/comparison-v3.json'
            path.parent.mkdir(parents=True);path.write_text(json.dumps(dict(schemaVersion=2)))
            with self.assertRaisesRegex(ValueError,'corrected photon'):
                report(root,root/'report')

    def test_mctal_parser_excludes_total_and_converts_relative_error(self):
        from official_oktavian import read_mctal
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'mctal'
            path.write_text('tally 21 0\net 3\n .5 1.0\nt 0\nvals\n 2 .1 3 .2 5 .01\ntfc 0\n')
            edges,mean,se=read_mctal(path,21)
            np.testing.assert_allclose(edges,[0,.5,1]);np.testing.assert_allclose(mean,[2,3])
            np.testing.assert_allclose(se,[.2,.6])
            path.write_text(path.read_text().replace('5 .01','9 .01'))
            with self.assertRaisesRegex(ValueError,'total differs'):read_mctal(path,21)

    def test_zero_measured_bins_remain_outside_ratio_statistics_and_plots(self):
        from compare_campaigns import report,describe_spectrum
        row=dict(lowerMeV=.1,upperMeV=.2,measured=1,reportedErrorValue=.1,calculated=2,calculatedSE=.01,ratio=2)
        zero=dict(row,measured=0,ratio=None)
        self.assertEqual(describe_spectrum([zero,row],'neutron')['medianBinRatio'],2)
        self.assertEqual(describe_spectrum([zero,row],'neutron')['bands'][0]['ratio'],4)
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for element in ['cu','cr']:
                for seed in [101,202]:
                    p=root/f'published-benchmarks/oktavian-{element}-{seed}/comparison-v3.json';p.parent.mkdir(parents=True)
                    p.write_text(json.dumps(dict(schemaVersion=3,histories=100,spectra={'neutron':[zero,row],'photon':[zero,row]})))
            for backing in ['copper','steel']:
                for suffix in ['v1','refinement-v1']:
                    p=root/f'sensitivity-{backing}-{suffix}/summary.json';p.parent.mkdir()
                    p.write_text(json.dumps(dict(backing=backing,records=[dict(id='baseline',maximumK=300),dict(id='warmer',maximumK=301)] if suffix=='v1' else [])))
            report(root,root/'report')
            self.assertTrue((root/'report/summary.json').exists())
            self.assertTrue((root/'report/oktavian-cu.png').exists())


if __name__=='__main__': unittest.main()
