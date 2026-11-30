import math


def mappings(text, expected):
    records=[]
    for line in text.splitlines():
        if not line.startswith('POINT_MAP,'):
            continue
        fields=line.split(',')[1:]
        if len(fields)!=10:
            raise ValueError('Point mapping schema mismatch.')
        ids=[int(v) for v in fields[:4]];values=[float(v) for v in fields[4:]]
        if min(ids)<0 or not all(math.isfinite(v) for v in values):
            raise ValueError('Invalid mapping fields.')
        records.append(dict(sourceIndex=ids[0],cell=ids[1],baseRegion=ids[2],meshBin=ids[3],positionCm=values[:3],lookupDirection=values[3:]))
    if [r['sourceIndex'] for r in records]!=list(range(expected)):
        raise ValueError('Incomplete, duplicate, or reordered source mapping.')
    if any(r['positionCm']!=[0.,0.,0.] or r['lookupDirection']!=[1.,0.,0.] for r in records):
        raise ValueError('Unexpected source position or lookup direction.')
    return records
