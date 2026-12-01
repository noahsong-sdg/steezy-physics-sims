"""Retain source-record failures while inventorying all acquired NIFS blocks."""
import hashlib
import json
from pathlib import Path
import re
import sys
from inventory_nifs_excitation import records


def inventory(text):
    chunks = re.split(r'Data Number \d+\s*<br>', text)[1:]
    if not chunks: raise ValueError('No source record blocks.')
    result = []
    for chunk in chunks:
        number = int(re.search(r'Record No=(\d+)', chunk)[1])
        block = 'Data Number 1\n<br>'+chunk
        try:
            metadata, _ = records(block)[0]
            result.append(dict(recordNo=number, passed=True, metadata=metadata))
        except ValueError as error:
            values = [[float(v) for v in re.findall(r'<td align="right">([^<]+)</td>', row)]
                for row in re.findall(r'<tr>((?:<td align="right">[^<]+</td>){4})</tr>', chunk)]
            result.append(dict(recordNo=number, passed=False, reason=str(error),
                declaredPointCount=int(re.search(r'NDP = (\d+)', chunk)[1]),
                parsedPointCount=len(values), negativeColumnCounts=[sum(row[i] < 0 for row in values) for i in range(4)]))
    if len({r['recordNo'] for r in result}) != len(result): raise ValueError('Duplicate source record identifier.')
    return result


if __name__ == '__main__':
    source, output, private_output = map(Path, sys.argv[1:])
    result = inventory(source.read_text())
    private_output.write_text(json.dumps(result, indent=2)+'\n')
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    valid = [r for r in result if r['passed']]
    summary = dict(recordCount=len(result), passingRecords=len(valid), failedRecords=[r for r in result if not r['passed']],
        passingRecordNumbers=[r['recordNo'] for r in valid],
        totalDeclaredPoints=sum(r['metadata']['pointCount'] if r['passed'] else r['declaredPointCount'] for r in result),
        validSchweinzerRecordNumbers=[r['recordNo'] for r in valid if 'Schweinzer' in r['metadata']['author']],
        sourceSHA256=digest(source), sourceBytes=source.stat().st_size, privateResultSHA256=digest(private_output),
        runnerSHA256=digest(Path(__file__)), strictParserSHA256=digest(Path(__file__).with_name('inventory_nifs_excitation.py')),
        physicalValidation=False, completeSetAdmitted=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps({k: summary[k] for k in ['recordCount', 'passingRecords', 'failedRecords', 'totalDeclaredPoints']}))
    sys.exit(0 if len(valid) == len(result) else 1)
