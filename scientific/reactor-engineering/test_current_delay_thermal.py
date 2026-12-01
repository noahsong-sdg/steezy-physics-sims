"""Check deposition conservation and the intended thermal execution path."""
import json
from pathlib import Path
import subprocess
import sys
import unittest
import numpy as np


class DelayedThermalTest(unittest.TestCase):
    def test_film_concentration_preserves_global_power(self):
        field=np.arange(64,dtype=float).reshape(2,32)*1e-9
        record={'volumesCM3':list(range(1,65))}
        folder=Path(__file__).resolve().parent
        code='import json,numpy as np;from current_delay_thermal import deposition_fields;print(json.dumps({k:v.tolist() for k,v in deposition_fields('+repr(record)+',np.asarray('+repr(field.tolist())+')).items()}))'
        process=subprocess.run([sys.executable,'-c',code],cwd=folder,text=True,capture_output=True,check=True)
        concentrated=np.asarray(json.loads(process.stdout)['whole emission in footprint film'])
        self.assertAlmostEqual(float(concentrated.sum()),float(field.sum()))
        np.testing.assert_array_equal(concentrated[1],0)
        np.testing.assert_array_equal(concentrated[0,16:],0)
        np.testing.assert_allclose(concentrated[0,:16]/np.arange(1,17),np.repeat(field.sum()/136,16))

    def test_fresh_import_selects_two_dimensional_thermal_solver(self):
        folder=Path(__file__).resolve().parent
        code='import current_delay_thermal,thermal,json;print(json.dumps(thermal.__file__))'
        result=subprocess.run([sys.executable,'-c',code],cwd=folder,text=True,capture_output=True,check=True)
        self.assertEqual(Path(json.loads(result.stdout)).resolve(),folder/'thermal.py')


if __name__=='__main__':unittest.main()
