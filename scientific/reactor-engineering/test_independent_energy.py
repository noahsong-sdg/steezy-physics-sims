import copy
import importlib.util
from pathlib import Path
import unittest
from test_engineering import run,case

path=Path(__file__).resolve().parents[2]/'scripts/audit-target-energy.py'
spec=importlib.util.spec_from_file_location('independent_energy',path)
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)


class IndependentEnergyTests(unittest.TestCase):
    def test_reconstruction_and_corrupted_retained_fields(self):
        source=run();c=case()
        from thermal import solve
        result=solve(source,c)
        self.assertTrue(module.audit(source,c,result)['passed'])
        for change in [lambda r:r['history'][-1]['temperatureK'][0].__setitem__(0,900),
                       lambda r:r['history'][-1].__setitem__('depositedJ',-1),
                       lambda r:r['depthEdgesM'].__setitem__(-1,.2)]:
            damaged=copy.deepcopy(result);change(damaged)
            with self.assertRaises(ValueError):module.audit(source,c,damaged)


if __name__=='__main__':unittest.main()
