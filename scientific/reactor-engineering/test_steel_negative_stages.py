import unittest
from steel_negative_stages import audit_stages


def sample():
    return '\n'.join(line for batch in [67,73] for region in [10,11] for line in [
        f'NEG_ADD,{batch},{region},0,-3,1,2,.5,-2,1,.2,1,true,hit',
        f'NEG_FINAL,{batch},{region},0,-2,.1,2,-.4'])


class NegativeStageTests(unittest.TestCase):
    def test_source_addition_and_unchanged_stabilization(self):
        rows=audit_stages(sample(),{67:-.8,73:-.8})
        self.assertEqual(len(rows),4)
        self.assertTrue(all(r['classification']=='transport-correction-exceeds-flat-source' for r in rows))
        self.assertTrue(all(not r['stabilizationApplied'] for r in rows))

    def test_native_stabilization_formula(self):
        text=sample().replace('-2,1,.2,1,true','-2,-1,4,1,true').replace('0,-2,.1,2,-.4','0,0,.1,2,0')
        rows=audit_stages(text,{67:0.,73:0.})
        self.assertTrue(all(r['stabilizationApplied'] for r in rows))

    def test_invalid_stale_and_arithmetic_records(self):
        for text in [sample()+'\n'+sample().splitlines()[0],
                     '\n'.join(sample().splitlines()[1:]),
                     sample().replace('true','yes'),sample().replace('-3','nan'),
                     sample().replace(',.5,',',0,'),sample().replace(',-.4',',-.3')]:
            with self.subTest(text=text),self.assertRaises(ValueError):
                audit_stages(text,{67:-.8,73:-.8})


if __name__=='__main__':unittest.main()
