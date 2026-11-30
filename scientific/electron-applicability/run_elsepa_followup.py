"""Complete the interrupted native case and run the second declared model."""
import json
from pathlib import Path
import subprocess
import sys
import time


def run(root):
    source = root/'source/elsepa-2020'
    base = (root/'lithium-mabs-1/input.in').read_text()
    prefix = '\n'.join(base.splitlines()[:14])+'\n'
    cases = [('lithium-mabs-1-resume', prefix+'EV      1000\n'),
             ('lithium-mabs-2', prefix.replace('MABS    1\n','MABS    2\n')+
              ''.join(f'EV      {energy}\n' for energy in [5,10,15,20,100,300,1000]))]
    for name, deck in cases:
        directory = root/name
        directory.mkdir()
        (directory/'database').symlink_to(source/'database', target_is_directory=True)
        (directory/'input.in').write_text(deck)
        start = time.monotonic()
        with (directory/'input.in').open('rb') as inp, (directory/'stdout.log').open('wb') as out:
            try:
                result = subprocess.run([str(source/'elscata')], cwd=directory, stdin=inp,
                                        stdout=out, stderr=subprocess.STDOUT, timeout=900)
                status = dict(status='TERMINAL', returncode=result.returncode)
            except subprocess.TimeoutExpired:
                status = dict(status='TIMEOUT', returncode=None)
        status.update(elapsedSeconds=time.monotonic()-start, timeoutSeconds=900)
        (directory/'execution.json').write_text(json.dumps(status,indent=2)+'\n')
        print(json.dumps(dict(directory=name, **status)),flush=True)


if __name__ == '__main__':
    run(Path(sys.argv[1]))
