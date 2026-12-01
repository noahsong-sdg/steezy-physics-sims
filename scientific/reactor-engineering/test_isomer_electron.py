"""Check missing-state coverage and finite-path electron energy balances."""
from copy import deepcopy
import unittest
import json
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch
import numpy as np
import openmc
import openmc.deplete
from activation_bound import bound
from isomer_sensitivity import coverage_chain, group_maximum, add_production, missing_reaction_bound, unresolved_decay_bound
from electron_stopping import StoppingCurve, load_tables, sha
from tritium_beta_transport import beta_spectrum, fractions
from audit_isomer_electron import read_checked, thermal_scaling, require_sum, suppression_record, verify_inputs


class IsomerTest(unittest.TestCase):
    def test_empty_reaction_list_requires_library_membership(self):
        chain=openmc.deplete.Chain()
        for name in ('W180','W180_m1','Hf180'):
            node=openmc.deplete.Nuclide(name)
            chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(node)
        chain['W180_m1'].half_life=.00547
        chain['W180_m1'].add_decay_mode('IT','W180',1.)
        extra={'W180':dict(lossPerAtomS=0.,productionPerAtomS={'W180_m1':.1})}
        checked=coverage_chain(chain,{'W180':'data','Hf180':'data'})
        result=bound(checked,{'W180':1.},{},lumped=extra)
        self.assertAlmostEqual(result['firstArrivalUpperAtoms']['W180_m1'],1.)
        self.assertEqual(chain['W180_m1'].reactions,[])
        self.assertEqual(checked['W180_m1'].half_life,.00547)
        known=coverage_chain(chain,{'W180':'data','W180_m1':'data','Hf180':'data'})
        self.assertEqual(known['W180_m1'].reactions,[])

    def test_unknown_decay_daughter_stays_in_the_bound(self):
        chain=openmc.deplete.Chain()
        for name in ('W180','W180_m1'):
            node=openmc.deplete.Nuclide(name)
            chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(node)
        chain['W180_m1'].half_life=.00547
        chain['W180_m1'].add_decay_mode('IT','W180',1.)
        checked=coverage_chain(chain,{'W180':'data'})
        extra={'W180':dict(lossPerAtomS=0.,productionPerAtomS={'W180_m1':.1,'Hf180':.1})}
        result=unresolved_decay_bound(chain,checked,{'W180':1.},{'W180_m1':{}},['W180_m1'],extra)
        self.assertGreaterEqual(result,1.)
        self.assertEqual(chain['W180_m1'].reactions,[])

    def test_group_maximum_retains_interior_peak_and_threshold(self):
        function=openmc.data.Tabulated1D([1.,2.,3.],[0.,7.,0.])
        np.testing.assert_equal(group_maximum(function,[0.,.5,1.,3.,4.]),[0.,0.,7.,0.])
        with self.assertRaises(ValueError):group_maximum(function,[1.,0.])
        nonlinear=openmc.data.Tabulated1D([1.,2.],[1.,2.],breakpoints=[2],interpolation=[5])
        with self.assertRaises(ValueError):group_maximum(nonlinear,[1.,2.])

    def test_added_production_preserves_existing_channels(self):
        original={'W180':dict(lossPerAtomS=3.,productionPerAtomS={'Hf180':2.,'W180_m1':.1})}
        saved=deepcopy(original)
        result=add_production(original,{'W180':dict(states=['W180_m1'],ratesS=[.2])},0)
        self.assertEqual(original,saved)
        self.assertEqual(result['W180']['productionPerAtomS']['Hf180'],2.)
        self.assertAlmostEqual(result['W180']['productionPerAtomS']['W180_m1'],.3)
        self.assertEqual(result['W180']['lossPerAtomS'],3.)

    def test_long_lifetime_uses_finite_exposure(self):
        chain=openmc.deplete.Chain();node=openmc.deplete.Nuclide('W180_m1');node.half_life=1e20
        chain.nuclide_dict[node.name]=0;chain.nuclides=[node]
        power=dict(stoppedStates=[],nuclides={node.name:dict(activityUpperBq=2.)})
        result=missing_reaction_bound(chain,[node.name],power,3.,exposure=10.)
        self.assertEqual(result['states'][node.name]['atomTimeUpperAtomS'],200.)
        self.assertAlmostEqual(result['firstMissingInteractionUpperPerBarn'],600e-24)

    def test_snapshot_checks_sources_without_relaxing_data_hashes(self):
        with TemporaryDirectory() as folder:
            folder=Path(folder);original=folder/'original';snapshot=folder/'snapshot'
            relative=Path('scientific/example.py')
            for root in (original,snapshot):(root/relative).parent.mkdir(parents=True)
            (snapshot/relative).write_text('retained source');(original/relative).write_text('concurrent edit')
            raw=original/'raw.json';raw.write_text('retained data')
            identities={str(original/relative):sha(snapshot/relative),str(raw):sha(raw)}
            with patch('audit_isomer_electron.ROOT',snapshot):
                verify_inputs(identities,original)
                with self.assertRaises(ValueError):verify_inputs(identities)
                raw.write_text('changed data')
                with self.assertRaisesRegex(ValueError,'Changed retained input'):verify_inputs(identities,original)
                raw.write_text('retained data');(snapshot/relative).write_text('wrong source')
                with self.assertRaisesRegex(ValueError,'Changed retained input'):verify_inputs(identities,original)

    def test_auditor_imports_in_a_fresh_command(self):
        subprocess.run([sys.executable,'-c','import audit_isomer_electron'],
            cwd=Path(__file__).resolve().parent,env={**os.environ,'PYTHONPATH':''},
            text=True,capture_output=True,check=True)

    def test_suppression_receipt_keeps_empty_lists_and_region_differences(self):
        chain=openmc.deplete.Chain()
        for name in ('W180','W180_m1','W181'):
            node=openmc.deplete.Nuclide(name);chain.nuclide_dict[name]=len(chain.nuclides);chain.nuclides.append(node)
        chain['W180'].add_reaction('(n,gamma)','W181',0.,1.)
        library=SimpleNamespace(libraries=[dict(materials=['W180','W181'],path='evaluation')])
        rates=dict(rates=[{'W180':{'(n,gamma)':.1}},{}],conservativeSE=[{},{}])
        with TemporaryDirectory() as folder:
            folder=Path(folder);chain_path=folder/'chain-test.xml';library_path=folder/'activation-library-v3.xml'
            chain_path.with_suffix('.json').write_text(json.dumps(dict(rawReactionMappings={})))
            transport=folder/'activation.json';transport.write_text(json.dumps(dict(spectra=[{}],isotopeReactions=[])))
            record=dict(inputSHA256={str(p):'' for p in (chain_path,library_path,transport)},energyRefinement=1)
            path=folder/'suppressed.json'
            with patch('audit_isomer_electron.openmc.deplete.Chain.from_xml',return_value=chain), \
                 patch('audit_isomer_electron.openmc.data.DataLibrary.from_xml',return_value=library), \
                 patch('audit_isomer_electron.fold',return_value=rates):
                result=suppression_record(record,path)
            receipt=json.loads(path.read_text())
            self.assertEqual(receipt['regionClasses'],[0,1])
            self.assertEqual(receipt['channelClasses'][0],{'W180_m1':[]})
            self.assertEqual(receipt['channelClasses'][1],{'W180':['(n,gamma)'],'W180_m1':[]})
            self.assertEqual(result['sha256'],sha(path))

    def test_sum_audit_accepts_round_off_but_rejects_changed_data(self):
        require_sum(np.nextafter(1e-8,np.inf),1e-8)
        with self.assertRaises(ValueError):require_sum(1.01e-8,1e-8)
        with self.assertRaises(ValueError):require_sum(1e-30,0.)

    def test_fixed_shape_thermal_scaling_preserves_normalization(self):
        case=dict(backing='copper',filmCapacityJm3K=5e4,hypothesis='whole emission in footprint film',
            differenceK=.001,levels=[dict(powerW=2.,maximumRiseK=.2),dict(powerW=2.,maximumRiseK=.3)])
        result=thermal_scaling([case],{'copper':[[1.,2.],[2.,1.]]})[0]
        self.assertEqual(result['powerW'],4.)
        self.assertAlmostEqual(result['maximumRiseK'],.6)
        self.assertAlmostEqual(result['differenceK'],.002)
        case['levels'][1]['powerW']=3.
        with self.assertRaises(ValueError):thermal_scaling([case],{'copper':[[1.,2.]]})


class ElectronTest(unittest.TestCase):
    def test_constant_stopping_range_and_inverse(self):
        curve=StoppingCurve([1000.,25000.],[10.,10.],2.,low_energy='constant')
        np.testing.assert_allclose(curve.range_cm([0.,500.,10000.]),[0.,25.,500.],rtol=1e-12)
        np.testing.assert_allclose(curve.after([10000.,10000.],[100.,600.]),[8000.,0.],rtol=1e-12)

    def test_low_energy_hypothesis_and_invalid_inputs(self):
        curve=StoppingCurve([1000.,25000.],[10.,10.],2.,low_energy='sqrt')
        self.assertAlmostEqual(float(curve.range_cm(250.)),50.,places=4)
        for energy in (-1.,26000.,float('nan')):
            with self.assertRaises(ValueError):curve.range_cm(energy)
        for path in (-1.,float('nan'),float('inf')):
            with self.assertRaises(ValueError):curve.after(1000.,path)
        with self.assertRaises(ValueError):StoppingCurve([1000.,25000.],[10.,10.],0.)

    def test_stale_published_source_is_rejected(self):
        with TemporaryDirectory() as folder:
            folder=Path(folder);source=folder/'G4ESTARStopping.cc';source.write_text('published bytes')
            path=folder/'tables.json';path.write_text(json.dumps({'sourceSHA256':sha(source)}))
            self.assertEqual(load_tables(path)['sourceSHA256'],sha(source))
            source.write_text('different bytes')
            with self.assertRaisesRegex(ValueError,'Changed'):load_tables(path)

    def test_stale_receipt_and_qualification_are_rejected(self):
        with TemporaryDirectory() as folder:
            folder=Path(folder);raw=folder/'raw';raw.write_text('original')
            receipt=folder/'receipt.json'
            record=dict(qualified=False,appIntegrationAllowed=False,inputSHA256={str(raw):sha(raw)})
            receipt.write_text(json.dumps(record));self.assertFalse(read_checked(receipt)['qualified'])
            raw.write_text('stale')
            with self.assertRaises(ValueError):read_checked(receipt)
            raw.write_text('original');record['qualified']=True;receipt.write_text(json.dumps(record))
            with self.assertRaisesRegex(ValueError,'cannot qualify'):read_checked(receipt)

    def test_two_layer_account_has_no_double_deposition(self):
        curve=StoppingCurve([1000.,25000.],[1.,1.],1.,low_energy='constant')
        weak={'film':curve,'backing':curve}
        result=fractions(weak,1e-4,.1,0.,1e-4,18590.,(24,16,4))
        self.assertAlmostEqual(float(result.sum()),1.,places=12)
        self.assertGreater(result[2],.99)
        strong=StoppingCurve([1000.,25000.],[1e12,1e12],1.,low_energy='constant')
        result=fractions({'film':strong,'backing':strong},1e-4,.1,0.,1e-4,18590.,(24,16,4))
        np.testing.assert_allclose(result,[1.,0.,0.],atol=1e-12)

    def test_allowed_shape_matches_evaluated_mean(self):
        energy,weights=beta_spectrum(18590.,192)
        self.assertAlmostEqual(float(weights.sum()),1.)
        self.assertLess(abs(float(energy@weights)/5690.-1),.02)


if __name__=='__main__':unittest.main()
