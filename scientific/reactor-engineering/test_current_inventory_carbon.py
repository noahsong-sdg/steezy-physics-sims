"""Exercise isotope-carbon yields that the natural-carbon archive cannot supply."""
import unittest
import numpy as np
import openmc.data
from current_inventory_transport import DATA
from current_inventory_carbon import fold_with_carbon


class CarbonTest(unittest.TestCase):
    def test_isotope_carbon_mt5_yields_are_not_silently_zeroed(self):
        library=openmc.data.DataLibrary.from_xml(DATA/'activation-library-v3.xml')
        paths={n:e['path'] for e in library.libraries for n in e['materials']}
        rows=fold_with_carbon({'C12','C13'},paths,dict(energyEdgesEV=[30e6,31e6],flux=[[1e10],[2e10]],fluxSE=[[1e8],[2e8]]))
        for name in ('C12','C13'):
            a,b=[r[name] for r in rows]
            self.assertGreater(a['lossPerAtomS'],0)
            self.assertGreater(sum(a['productionPerAtomS'].values()),0)
            self.assertAlmostEqual(b['lossPerAtomS']/a['lossPerAtomS'],2)
            self.assertTrue(all(np.isfinite(v) and v>=0 for v in a['productionPerAtomS'].values()))
            self.assertEqual(set(a['productionPerAtomS']),set(a['productionConservativeSE']))
        below=fold_with_carbon({'C12','C13'},paths,dict(energyEdgesEV=[13e6,14e6],flux=[[1e10]],fluxSE=[[1e8]]))
        self.assertTrue(all(below[0][n]['lossPerAtomS']==0 for n in ('C12','C13')))


if __name__=='__main__':unittest.main()
