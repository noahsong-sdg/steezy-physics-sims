import unittest
from steel_native_messages import stage_messages, typed_stage_messages


class NativeMessageTests(unittest.TestCase):
    def test_fixed_width_splits_inside_numbers(self):
        record='NEG_ADD,'+'1.23456789e-12,'*14+'true,hit'
        wrapped='\n'.join(' '+record[i:i+80] for i in range(0,len(record),80))
        self.assertEqual(stage_messages(' Simulating batch 67\n'+wrapped),record)

    def test_short_record_and_other_output(self):
        self.assertEqual(stage_messages('Ignored\n NEG_FINAL,1,2,0,1,2,3,6\n Done'),
                         'NEG_FINAL,1,2,0,1,2,3,6')

    def test_float_source_is_decoded_at_native_precision(self):
        line='NEG_ADD,67,10,0,-3e-17,1.4440302e-08,.01,1e-7,-1e-8,.008,2e-8,1,false,hit'
        decoded=typed_stage_messages(line).split(',')
        self.assertEqual(float(decoded[5]),1.4440302287255236e-08)
        self.assertEqual(decoded[4],'-3e-17')

    def test_truncated_or_unrelated_continuation(self):
        partial=' '+'NEG_ADD,'+'1'*72
        for tail in ['', '\n Simulating batch 68', '\n NEG_FINAL,1,2']:
            with self.assertRaises(ValueError):stage_messages(partial+tail)


if __name__=='__main__':unittest.main()
