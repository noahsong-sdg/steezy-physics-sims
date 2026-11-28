"""Archive a complete campaign with source snapshots and per-file checksums."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile


def stream_digest(stream):
    result=hashlib.sha256()
    for block in iter(lambda:stream.read(65536),b''):result.update(block)
    return result.hexdigest()


def digest(path):
    with Path(path).open('rb') as stream:return stream_digest(stream)


def archive(root, destination):
    root,destination=Path(root).resolve(),Path(destination).resolve()
    if destination.is_relative_to(root):raise ValueError('Store the archive outside its input campaign.')
    manifest=json.loads((root/'campaign.json').read_text())
    if manifest['status']!='complete':raise ValueError('Only complete campaigns can receive a final evidence archive.')
    for path,expected in manifest['codeAndInputSHA256'].items():
        if digest(root/'source'/path)!=expected:raise ValueError('Stale campaign source snapshot: '+path)
    for case in manifest['cases']:
        if digest(root/case['id']/'summary.json')!=case['summarySHA256']:raise ValueError('Stale case summary.')
    paths=sorted(p for p in root.rglob('*') if p.is_file())
    if any(p.is_symlink() for p in paths):raise ValueError('Campaign archives must contain regular files, not links.')
    checksums={str(p.relative_to(root)):digest(p) for p in paths}
    destination.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(destination,'x',compression=zipfile.ZIP_DEFLATED) as bundle:
        for p in paths:bundle.write(p,str(p.relative_to(root)))
        bundle.writestr('SHA256SUMS.json',json.dumps(checksums,indent=2)+'\n')
    verify(destination)
    return dict(path=str(destination),sha256=digest(destination),files=len(paths),bytes=destination.stat().st_size,
                scope='Local integrity archive. This is not an off-machine backup or an authenticity signature.')


def verify(path):
    with zipfile.ZipFile(path) as bundle:
        checksums=json.loads(bundle.read('SHA256SUMS.json'))
        if set(bundle.namelist())!=set(checksums)|{'SHA256SUMS.json'}:raise ValueError('Archive file list differs from checksums.')
        for name,expected in checksums.items():
            with bundle.open(name) as stream:actual=stream_digest(stream)
            if actual!=expected:raise ValueError('Archive checksum failed: '+name)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('campaign');parser.add_argument('destination')
    args=parser.parse_args();print(json.dumps(archive(args.campaign,args.destination),indent=2))
