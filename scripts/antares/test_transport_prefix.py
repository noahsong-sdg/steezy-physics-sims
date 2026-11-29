"""Check legacy prefix identity and reject changed preparation or raw measurements."""

from pathlib import Path
import shutil
import tempfile
import unittest

from check_transport_prefix import check


class PrefixTest(unittest.TestCase):
    root = Path(__file__).resolve().parents[2] / 'scientific/antares/runs'
    short = root / 'transport-l12-long-seed829173'
    long = root / 'transport-l12-480ps-seed829173'

    def test_completed_legacy_extension(self):
        report = check(self.short, self.long)
        self.assertTrue(report['passed'])
        self.assertEqual(report['matching_energy_rows'], 1601)
        self.assertEqual(report['matching_profile_blocks'], 160)

    def test_changed_preparation_or_measurement_is_rejected(self):
        files = ['input.lmp', 'config.json', 'metadata.json', 'energy.dat',
                 'temperature.profile', 'prepared.data', 'measurement-initial.data',
                 'final.data', 'npt.dat', 'nvt.dat']
        for changed in ['npt.dat', 'energy.dat', 'temperature.profile']:
            with self.subTest(file=changed), tempfile.TemporaryDirectory() as directory:
                run = Path(directory)
                for name in files:
                    shutil.copyfile(self.long / name, run / name)
                path = run / changed
                if changed == 'npt.dat':
                    path.write_text(path.read_text() + '# changed preparation\n')
                    expected = 'Preparation differs'
                else:
                    lines = path.read_text().splitlines()
                    index = next(i for i, line in enumerate(lines)
                                 if line and not line.startswith('#'))
                    if changed == 'temperature.profile':
                        index += 1
                        column = 3
                        expected = 'profile record'
                    else:
                        column = 1
                        expected = 'energy record'
                    fields = lines[index].split()
                    fields[column] = str(float(fields[column]) + .001)
                    lines[index] = ' '.join(fields)
                    path.write_text('\n'.join(lines) + '\n')
                with self.assertRaisesRegex(ValueError, expected):
                    check(self.short, run)


if __name__ == '__main__':
    unittest.main()
