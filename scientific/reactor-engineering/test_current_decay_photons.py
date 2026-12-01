"""Check source regions, photon normalization, and stale inventory rejection."""
import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import numpy as np
import openmc
from current_decay_photons import load_history, sources_from_history, summarize, sha


class DecayPhotonTest(unittest.TestCase):
    def test_annular_sources_keep_number_and_energy_separate(self):
        spectrum=openmc.stats.Discrete([1e5],[1.])
        history={'regions':[dict(index=i,r0CM=i,r1CM=i+1,z0CM=0,z1CM=.1,
            samples=[dict(timeS=10,atoms={'H3':1})]) for i in range(2)]}
        with patch('current_decay_photons.source_inventory',side_effect=[([(spectrum,2.)],3.,{}), ([(spectrum,6.)],4.,{})]):
            sources,strength,regions=sources_from_history(history,None,10)
        self.assertEqual(strength,8)
        self.assertEqual([s.strength for s in sources],[.25,.75])
        self.assertEqual([s.space.r.a for s in sources],[0,1])
        self.assertEqual([s.space.r.b for s in sources],[1,2])
        self.assertEqual(sum(r['chargedEmissionW'] for r in regions),7)
        self.assertAlmostEqual(sum(r['photonEmissionW'] for r in regions),8e5*1.602176634e-19)

    def test_persisted_history_requires_completion_bound_and_exact_bytes(self):
        with TemporaryDirectory() as folder:
            folder=Path(folder); raw=folder/'history.gz'; receipt=folder/'receipt.json'
            with gzip.open(raw,'wt') as stream:json.dump({'regions':[]},stream)
            row=dict(energyRefinement=2,path=str(raw),sha256=sha(raw),conditionalOmissionProbabilityUpper=0.,branchOmissionProbabilityUpper=0.)
            record=dict(complete=True,inputSHA256={},levels=[row])
            receipt.write_text(json.dumps(record)); self.assertEqual(load_history(receipt,2)[2],{'regions':[]})
            row['branchOmissionProbabilityUpper']=1.;receipt.write_text(json.dumps(record))
            self.assertEqual(load_history(receipt,2)[1]['branchOmissionProbabilityUpper'],1.)
            row['conditionalOmissionProbabilityUpper']=2e-9; receipt.write_text(json.dumps(record))
            with self.assertRaisesRegex(ValueError,'unsupported-path'):load_history(receipt,2)
            row['conditionalOmissionProbabilityUpper']=0.; record['complete']=False;receipt.write_text(json.dumps(record))
            with self.assertRaisesRegex(ValueError,'complete'):load_history(receipt,2)
            record['complete']=True;receipt.write_text(json.dumps(record));raw.write_bytes(b'old inventory')
            with self.assertRaisesRegex(ValueError,'compressed'):load_history(receipt,2)

    def test_native_balance_result_is_json_serializable(self):
        class Tally:
            def __init__(self,values):
                self.mean=np.asarray(values,dtype=float);self.std_dev=np.zeros_like(self.mean)
        class State:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def get_tally(self,name):
                return Tally(np.zeros(128) if name=='target deposition' else [0.])
        with TemporaryDirectory() as folder:
            folder=Path(folder);(folder/'statepoint.40.h5').write_bytes(b'test fixture')
            meta=dict(photonRateS=1.,regions=[dict(photonEmissionW=np.float64(0.),chargedEmissionW=0.)],inputSHA256={})
            with patch('current_decay_photons.openmc.StatePoint',return_value=State()):result=summarize(folder,meta)
            self.assertIs(result['balancePassed'],True)
            self.assertIs(json.loads((folder/'result.json').read_text())['balancePassed'],True)


if __name__=='__main__':unittest.main()
