import unittest
from messages import mappings


class MappingTests(unittest.TestCase):
    row='POINT_MAP,0,10,26,1144,0,0,0,1,0,0\n'

    def test_fields_and_irrelevant_native_output(self):
        self.assertEqual(mappings('Native output\n'+self.row,1)[0]['cell'],10)

    def test_missing_duplicate_and_stale_schema(self):
        for text in ['',self.row+self.row,self.row.replace(',1144','')]:
            with self.assertRaises(ValueError):mappings(text,1)

    def test_nonfinite_and_changed_domain(self):
        for text in [self.row.replace(',1,0,0',',nan,0,0'),self.row.replace(',1,0,0',',0,1,0')]:
            with self.assertRaises(ValueError):mappings(text,1)


if __name__=='__main__':unittest.main()
