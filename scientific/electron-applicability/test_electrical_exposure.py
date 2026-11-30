"""Analytic and persisted-data controls for the exposure diagnostic."""
import csv
import itertools
import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
from scipy.integrate import quad
from scipy.special import gammainc
from run_electrical_exposure import reference, load, audit, HEADER, DENSITY, sha


class ExposureTests(unittest.TestCase):
    def test_constant_amplitude_all_none_and_zero(self):
        table = np.array([[.1, 1e-20], [10., 1e-20]])
        for amplitude in [0., .5, 2.]:
            with self.subTest(amplitude=amplitude):
                result = reference(table, 3., .5, amplitude*3*DENSITY*1e-20, False)
                expected = [gammainc(1.5, 10/3)-gammainc(1.5, .1/3),
                            float(amplitude > 1), float(amplitude > 1), .125 if amplitude == 2 else 0.]
                np.testing.assert_allclose(result, expected, atol=1e-12, rtol=0)

    def test_negative_angular_mass_by_direct_integration(self):
        for amplitude in [0., .5, 1., 1.2, 2., 100.]:
            upper = -1/amplitude if amplitude > 1 else -1
            actual = quad(lambda mu: -(1+amplitude*mu)/2, -1, upper)[0]
            expected = (amplitude-1)**2/(4*amplitude) if amplitude > 1 else 0.
            self.assertAlmostEqual(actual, expected, places=12)

    def test_persisted_rows_and_malformed_controls(self):
        rows = [[*key, .5, .2, .3, .1] for key in
                itertools.product((1., 5., 20.), (0., .05, .5), (0, 1), (0, 1), (128, 256, 512))]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'rows.csv'
            def write(header, values):
                with path.open('w') as stream:
                    writer = csv.writer(stream); writer.writerow(header); writer.writerows(values)
            write(HEADER, rows)
            self.assertEqual(len(load(path)), 108)
            variants = [(HEADER[:-1], rows), (HEADER, rows[:-1]), (HEADER, rows+[rows[0]]),
                        (HEADER, [rows[0][:-1], *rows[1:]])]
            for column, value in [(0, 3), (5, float('nan')), (6, -1), (7, 1.1), (8, -1)]:
                bad = [row.copy() for row in rows]; bad[0][column] = value
                variants.append((HEADER, bad))
            for header, values in variants:
                write(header, values)
                with self.assertRaises(ValueError):
                    load(path)

    def test_audit_rejects_changed_source_and_persisted_output(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, output = root/'source', root/'exposure.csv'
            source.write_text('original'); output.write_text('original output')
            record = dict(status='complete', qualified=False, appIntegrationAllowed=False,
                          inputSHA256={str(source): sha(source)}, outputSHA256=sha(output))
            (root/'run.json').write_text(json.dumps(record))
            source.write_text('changed')
            with self.assertRaisesRegex(ValueError, 'Stale exposure input'):
                audit(root, None, None)
            source.write_text('original'); output.write_text('changed output')
            with self.assertRaisesRegex(ValueError, 'Stale exposure output'):
                audit(root, None, None)


if __name__ == '__main__':
    unittest.main()
