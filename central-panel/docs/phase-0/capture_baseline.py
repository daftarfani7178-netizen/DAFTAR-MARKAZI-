"""Capture tracked Git entries from the immutable baseline; no application execution."""
import argparse
import json
from pathlib import Path
import subprocess

BASELINE = '018117829687585049ba5fec588a9563ce87087f'
TREE = '47ede17adf56b633c9f330085bb22d3e2da32f18'


def git(*args):
    return subprocess.check_output(['git', *args])


def capture(commit, expected_tree=None):
    tree = git('rev-parse', commit + '^{tree}').decode().strip()
    if expected_tree and tree != expected_tree:
        raise SystemExit('Baseline tree mismatch; no output written.')
    entries = []
    for record in git('ls-tree', '-r', '-t', '-l', '-z', '--full-tree', commit).split(b'\0'):
        if not record:
            continue
        meta, name = record.split(b'\t', 1)
        mode, kind, oid, size = meta.decode('ascii').split()
        entries.append({'path': name.decode('utf-8'), 'type': kind, 'mode': mode,
                        'gitObject': oid, 'size': None if size == '-' else int(size)})
    return {'baselineCommit': git('rev-parse', commit).decode().strip(), 'baselineTree': tree,
            'entryCount': len(entries), 'blobCount': sum(x['type'] == 'blob' for x in entries),
            'entries': entries}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=Path(__file__).with_name('baseline-manifest.json'))
    args = p.parse_args()
    manifest = capture(BASELINE, TREE)
    if (manifest['entryCount'], manifest['blobCount']) != (341, 245):
        raise SystemExit('Unexpected entry count; no output written.')
    args.output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f"Captured {manifest['entryCount']} entries / {manifest['blobCount']} blobs.")


if __name__ == '__main__':
    main()
