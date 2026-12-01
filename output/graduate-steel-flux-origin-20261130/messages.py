def origin_messages(log):
 records=[];current=None
 for line in log.splitlines():
  fragment=line.strip()
  if fragment.startswith(('ORIGIN_SEG,','NEG_ADD,')):
   if current is not None:records.append(current)
   current=fragment
  elif current is not None:
   if line.startswith(' ') and fragment and not any(c.isspace() for c in fragment) and not fragment.startswith(('NEG_FINAL,',)):
    assert len(line)<=81
    current+=fragment
   else:
    records.append(current);current=None
  if current is not None and len(line)<81:
   records.append(current);current=None
 if current is not None:records.append(current)
 for record in records:
  p=record.split(',')
  if len(p)!=(17 if p[0]=='ORIGIN_SEG' else 14):raise ValueError('Invalid origin record schema.')
 return '\n'.join(records)


def segment_delta(incoming,source,outgoing,stored_delta,distance,material):
 import struct
 f32=lambda value:struct.unpack('!f',struct.pack('!f',value))[0]
 if material==-1:
  if f32(incoming+source*distance)!=outgoing:raise ValueError('Void source arithmetic differs.')
  return None
 if f32(incoming-stored_delta)!=outgoing:raise ValueError('Material attenuation arithmetic differs.')
 return stored_delta
