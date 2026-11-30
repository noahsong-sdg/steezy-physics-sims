import unittest
from messages import upstream_messages

class UpstreamMessagesTests(unittest.TestCase):
 def test_exact_width_final_fragment_and_next_record(self):
  fields=['UP_FLAT']+['1']*20
  record=','.join(fields)
  fields[-1]='1'*(161-len(record))
  record=','.join(fields)
  self.assertEqual(len(record),160)
  wrapped='\n'.join(' '+record[i:i+80] for i in range(0,len(record),80))
  other='UP_VOID,'+','.join(['1']*16)
  self.assertEqual(upstream_messages(wrapped+'\n  '+other+'\n Done'),record+'\n'+other)
 def test_truncated_record_rejected(self):
  with self.assertRaises(ValueError):upstream_messages(' UP_FLAT,385,1366')
 def test_other_native_records_end_message(self):
  record='UP_VOID,'+','.join(['1']*16)
  self.assertEqual(upstream_messages(' '+record+'\n NEG_ADD,1,2\n ignored'),record)

if __name__=='__main__':unittest.main()
