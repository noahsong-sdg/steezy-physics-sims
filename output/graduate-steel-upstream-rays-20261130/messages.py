def upstream_messages(log):
 records=[];current=None
 for line in log.splitlines():
  fragment=line.strip()
  if fragment.startswith(('UP_FLAT,','UP_VOID,')):
   if current is not None:records.append(current)
   current=fragment
  elif current is not None:
   if line.startswith(' ') and fragment and not any(c.isspace() for c in fragment) and not fragment.startswith(('NEG_ADD,','NEG_FINAL,')):
    assert len(line)<=81
    current+=fragment
   else:
    records.append(current);current=None
  if current is not None and len(line)<81:
   records.append(current);current=None
 if current is not None:records.append(current)
 for record in records:
  p=record.split(',')
  if len(p)!=(21 if p[0]=='UP_FLAT' else 17):raise ValueError('Invalid upstream record schema.')
 return '\n'.join(records)
