import math


def coverage(text, batches=80):
    rows=[];previous_hits=0
    for line in text.splitlines():
        if not line.startswith('SOURCE_COVER,'):continue
        fields=line.split(',')[1:]
        if len(fields)!=4:raise ValueError('Coverage schema mismatch.')
        batch,count,hits=map(int,fields[:3]);length=float(fields[3])
        if batch!=len(rows)+1 or count not in (0,1) or hits<previous_hits or not math.isfinite(length) or length<0:
            raise ValueError('Invalid or reordered coverage observation.')
        segments=hits-previous_hits
        if (length==0)!=(segments==0) or (count==0 and hits!=0):raise ValueError('Track length and hit count disagree.')
        rows.append(dict(batch=batch,discoveredEmittingRegions=count,cumulativeActiveSegments=hits,activeSegments=segments,activeTrackLengthCm=length))
        previous_hits=hits
    if len(rows)!=batches:raise ValueError('Incomplete coverage observations.')
    return rows
