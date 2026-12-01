"""Source definition and stale workbook controls."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import openpyxl
from audit_lithium_opm import check_rows, compare_exact_nodes, read_workbook, retained_table, HEADER, SHEETS, BOHR_M


class SourceTests(unittest.TestCase):
    def test_weighted_elastic_moments_are_not_additional_channels(self):
        physical = [[5., 10., 2., 3., 4., 14.]]
        self.assertEqual(check_rows(physical)['physicalTotalFailures'], [])
        published_sum = deepcopy(physical); published_sum[0][5] = 19.
        result = check_rows(published_sum)
        self.assertEqual(result['physicalTotalFailures'], [2])
        self.assertEqual(result['sumFourMomentsMatches'], [2])

    def test_angular_bounds_and_rounding(self):
        # Isotropic scattering has MTCS = ICS and the paper's VCS = ICS.
        row = [5., 10., 10., 10., 4., 14.00001]
        self.assertEqual(check_rows([row])['physicalTotalFailures'], [])
        self.assertEqual(check_rows([row])['elasticMomentBoundFailures'], [])
        row[3] = 15.1
        self.assertEqual(check_rows([row])['elasticMomentBoundFailures'], [2])

    def test_bad_numeric_rows(self):
        row = [5., 10., 2., 3., 4., 14.]
        for rows in [[], [row, row], [row[:-1]], [[4., '=1+1', 2., 3., 4., 14.]],
                     [[4., float('nan'), 2., 3., 4., 14.]], [[4., 1., -1., 1., 1., 2.]]]:
            with self.assertRaises(ValueError):
                check_rows(rows)

    def test_exact_node_units_and_no_interpolation(self):
        candidate = [[5., 10., 2., 3., 4., 14.], [6., 10., 3., 3., 4., 14.]]
        result = compare_exact_nodes(candidate, [[5., 2*BOHR_M**2], [5.5, BOHR_M**2]])
        self.assertEqual(result, [dict(energyEV=5., candidateToRetained=1.)])
        with self.assertRaises(ValueError):
            compare_exact_nodes(candidate, [[4., 1.]])
        with self.assertRaises(ValueError):
            compare_exact_nodes(candidate, [[5., 1.], [5., 2.]])

    def test_stale_headers_projectile_labels_and_formula_cells(self):
        # This synthetic control does not alter or export the source workbook.
        workbook = openpyxl.Workbook(); workbook.remove(workbook.active)
        for name in sorted(SHEETS):
            sheet = workbook.create_sheet(name); sheet.append(HEADER); sheet.append([5., 10., 2., 3., 4., 14.])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'synthetic.xlsx'
            workbook.save(path)
            self.assertEqual(len(read_workbook(path)[0]), 10)
            sheet = workbook['electron-Li']; sheet['C1'] = 'TCS (a_0^2)'; workbook.save(path)
            with self.assertRaisesRegex(ValueError, 'header or units'):
                read_workbook(path)
            sheet['C1'] = HEADER[2]; sheet['C2'] = '=1+1'; workbook.save(path)
            with self.assertRaisesRegex(ValueError, 'finite numeric'):
                read_workbook(path)
            sheet['C2'] = 2.; sheet.title = 'unknown-Li'; workbook.save(path)
            with self.assertRaisesRegex(ValueError, 'sheet set'):
                read_workbook(path)
        workbook.close()

    def test_retained_source_identity_and_conversion_without_solver_dependencies(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            raw = '<TR><TD ALIGN=RIGHT>0.05<TD><TD><TD ALIGN=RIGHT>1e-16\n<TR><TD ALIGN=RIGHT>15<TD><TD><TD ALIGN=RIGHT>2e-16\n'
            (root/'momentum_transfer.html').write_text(raw)
            digest = hashlib.sha256(raw.encode()).hexdigest()
            (root/'inventory.json').write_text(json.dumps(dict(records=[dict(channel='momentum_transfer',sha256=digest,points=2)])))
            rows = [(0.05, 1e-16*1e-4), (15., 2e-16*1e-4)]
            (root/'momentum_transfer.csv').write_text('energy_ev,cross_section_m2\n'+''.join(f'{a},{b}\n' for a,b in rows))
            self.assertEqual(retained_table(root), rows)
            (root/'momentum_transfer.csv').write_text('energy_ev,cross_section_m2\n0.05,1\n15,2\n')
            with self.assertRaisesRegex(ValueError, 'conversion differs'):
                retained_table(root)
            (root/'momentum_transfer.html').write_text('changed')
            with self.assertRaisesRegex(ValueError, 'Changed retained'):
                retained_table(root)


if __name__ == '__main__':
    unittest.main()
