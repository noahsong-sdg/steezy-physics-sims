"""Explain native total residuals through retained printed arithmetic."""
from decimal import Decimal
import json
from pathlib import Path
import re
import sys
from audit_elsepa import ENERGIES, read_dcs, sha, total_check

NUMBER = r'[+-]?\d+\.\d+E[+-]\d+'


def token(text, pattern):
    values = re.findall(pattern, text)
    if len(values) != 1:
        raise ValueError('Require one matching printed value.')
    value = Decimal(values[0])
    if not value.is_finite() or value < 0:
        raise ValueError('Require a finite nonnegative cross section.')
    return value


def radius(value):
    return Decimal(5).scaleb(value.as_tuple().exponent-1)


def identity(positive, negative):
    residual = sum(positive)-sum(negative)
    allowance = sum(radius(value) for value in positive+negative)
    return dict(residual=str(residual), allowance=str(allowance), roundingPass=abs(residual) <= allowance)


def explain(log, dcs, energy, mode):
    sections = re.split(r'E \(eV\)=\s*('+NUMBER+')', log)
    blocks = [sections[index+1] for index in range(1,len(sections)-1,2)
              if Decimal(sections[index]) == Decimal(energy)]
    if len(blocks) != 1:
        raise ValueError('Missing or duplicate native energy block.')
    block = blocks[0]
    phase = token(block,r'\n\s*Total elastic cross section =\s*('+NUMBER+r') cm\*\*2')
    table = token(block,r'Total elastic cross section =[^\n]+\n\s*From DCS table =\s*('+NUMBER+')')
    total = token(block,r'Grand total cross section =\s*('+NUMBER+r') cm\*\*2')
    absorption = token(block,r'Absorption cross section =\s*('+NUMBER+r') cm\*\*2')
    header = Path(dcs).read_text()
    displayed = [token(header,re.escape(label)+r' cross section =\s*('+NUMBER+r') cm\*\*2')
                 for label in ['Total elastic','Absorption','Grand total']]
    if min(phase,table) <= 0:
        raise ValueError('Require positive elastic cross sections.')
    original = total_check(read_dcs(dcs,energy,3,mode))
    checks = dict(phaseBalance=identity([total],[phase,absorption]),
                  elasticHeader=identity([displayed[0]],[table]),
                  absorptionHeader=identity([displayed[1]],[absorption]),
                  totalHeader=identity([displayed[2]],[total]),
                  residualDecomposition=identity([displayed[2],table],
                                                 [displayed[0],displayed[1],phase]))
    return dict(mode=mode,energyEV=energy,unit='cm^2',phaseElastic=str(phase),tableElastic=str(table),
                relativeElasticDifference=str(abs(phase-table)/phase),originalTotalScreen=original,
                checks=checks,allArithmeticChecksPass=all(row['roundingPass'] for row in checks.values()))


def audit(root, output):
    if output.exists():
        raise ValueError('Preserve the earlier arithmetic audit.')
    records, hashes = [], {}
    for mode in (1,2):
        for energy in ENERGIES:
            directory = root/('lithium-mabs-1-resume' if mode == 1 and energy == 1000 else f'lithium-mabs-{mode}')
            log = directory/'stdout.log'
            name = 'dcs_'+f'{energy:.3e}'.replace('.','p').replace('+','')+'.dat'
            path = directory/name
            records.append(explain(log.read_text(),path,energy,mode))
            for item in [log,path]:
                hashes[str(item.relative_to(root))] = sha(item)
    report = dict(schemaVersion=1,decision='ARITHMETIC_EXPLANATION_ONLY',records=records,hashes=hashes,
                  protocolSHA256=sha(Path(__file__).resolve().parents[2]/
                      'docs/reviews/graduate-lithium-elsepa-20261130/TOTAL-PROTOCOL.md'))
    output.write_text(json.dumps(report,indent=2)+'\n')
    return report


if __name__ == '__main__':
    result = audit(*(Path(value) for value in sys.argv[1:]))
    print(json.dumps(dict(cases=len(result['records']),
                         arithmeticPasses=sum(row['allArithmeticChecksPass'] for row in result['records']))))
