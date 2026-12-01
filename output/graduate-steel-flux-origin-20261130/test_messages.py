import unittest
from messages import origin_messages,segment_delta

class OriginMessageTests(unittest.TestCase):
 def test_full_width_end_and_following_record(self):
  fields=['ORIGIN_SEG']+['1']*16
  text=','.join(fields);fields[-1]='1'*(161-len(text));text=','.join(fields)
  self.assertEqual(len(text),160)
  wrapped='\n'.join(' '+text[i:i+80] for i in range(0,len(text),80))
  stage='NEG_ADD,'+','.join(['1']*13)
  self.assertEqual(origin_messages(wrapped+'\n  '+stage+'\n Done'),text+'\n'+stage)
 def test_truncated_record_rejected(self):
  with self.assertRaises(ValueError):origin_messages(' ORIGIN_SEG,384,1')
 def test_other_output_ends_record(self):
  stage='NEG_ADD,'+','.join(['1']*13)
  self.assertEqual(origin_messages(' '+stage+'\n NEG_FINAL,1,2\n ignored'),stage)

class SegmentArithmeticTests(unittest.TestCase):
 def test_void_ignores_stale_loss_and_checks_source(self):
  self.assertIsNone(segment_delta(1.,2.,2.,99.,.5,-1))
  with self.assertRaises(ValueError):segment_delta(1.,2.,3.,99.,.5,-1)
 def test_nonvoid_checks_stored_loss(self):
  self.assertEqual(segment_delta(2.,0.,1.5,.5,1.,0),.5)
  with self.assertRaises(ValueError):segment_delta(2.,0.,1.,.5,1.,0)

if __name__=='__main__':unittest.main()
