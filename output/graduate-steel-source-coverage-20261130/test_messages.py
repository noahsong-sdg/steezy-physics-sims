import unittest
from messages import coverage


class CoverageTests(unittest.TestCase):
    def test_cumulative_segments_and_zero_track(self):
        rows=coverage('SOURCE_COVER,1,1,2,0.5\nSOURCE_COVER,2,1,2,0\n',2)
        self.assertEqual([r['activeSegments'] for r in rows],[2,0])

    def test_stale_missing_duplicate_and_reordered_records(self):
        for text in ['', 'SOURCE_COVER,1,1,2\n', 'SOURCE_COVER,2,1,2,1\n', 'SOURCE_COVER,1,1,2,1\nSOURCE_COVER,1,1,2,1\n']:
            with self.assertRaises(ValueError):coverage(text,2)

    def test_nonfinite_or_inconsistent_observations(self):
        for row in ['1,1,2,nan','1,0,1,1','1,1,0,1','1,1,1,0','1,2,1,1']:
            with self.assertRaises(ValueError):coverage('SOURCE_COVER,'+row+'\n',1)

    def test_cumulative_counter_must_not_decrease(self):
        with self.assertRaises(ValueError):coverage('SOURCE_COVER,1,1,2,1\nSOURCE_COVER,2,1,1,1\n',2)


if __name__=='__main__':unittest.main()
