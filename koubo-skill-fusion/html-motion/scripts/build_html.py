#!/usr/bin/env python3
"""Validate/project input and build a complete native fragment + standalone preview.

The raw renderer is an internal implementation; this is the guarded public entry.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from manifest import atomic_json, public_projection

BASE=Path(__file__).resolve().parents[1]


def build(source, destination, overwrite=False):
    source=Path(source).resolve();destination=Path(destination).absolute()
    public=public_projection(json.loads(source.read_text(encoding='utf-8')))
    if destination.is_symlink():
        raise ValueError('output directory must not be a symlink')
    destination=destination.resolve()
    if destination==source or destination in source.parents:
        raise ValueError('output directory must not contain the private input')
    if destination==BASE or destination in BASE.parents:
        raise ValueError('output directory must not replace the Skill installation')
    if destination.exists() and not overwrite:
        raise FileExistsError(f'refusing existing output directory: {destination}')
    if destination.exists() and not destination.is_dir():
        raise ValueError('output must be a directory')
    destination.parent.mkdir(parents=True,exist_ok=True)
    staging=Path(tempfile.mkdtemp(prefix='.isaac-html-',dir=destination.parent))
    backup=None
    try:
        candidate=staging/'candidate';candidate.mkdir()
        atomic_json(candidate/'manifest.json',public)
        subprocess.run([sys.executable,str(BASE/'runtime/render_scene.py'),str(candidate/'manifest.json'),
                        '--out',str(candidate)],check=True,capture_output=True,text=True)
        for name in ['paper-motion.css','paper-motion.js']:
            shutil.copyfile(BASE/'runtime'/name,candidate/name)
        # The fragment intentionally has no site-owned outer document or H1.
        body=(candidate/'article.fragment.html').read_text(encoding='utf-8')
        if 'data-isaac-lesson="'+public['id']+'"' not in body:
            raise ValueError('renderer returned the wrong article identity')
        if '<h1' in body.lower() or '<iframe' in body.lower():
            raise ValueError('native fragment contains a document/player wrapper')
        if destination.exists():
            if not overwrite:raise FileExistsError(str(destination))
            backup=staging/'previous';os.rename(destination,backup)
        # Reserve output rather than replacing a concurrent writer's directory.
        destination.mkdir()
        try:
            for item in candidate.iterdir():os.link(item,destination/item.name)
        except BaseException:
            shutil.rmtree(destination)
            if backup:os.rename(backup,destination);backup=None
            raise
        return {'ok':True,'story_id':public['id'],'scenes':len(public['scenes']),
                'output':str(destination),'audio':'none','source_evidence_published':False}
    finally:
        # If failure occurred after backing up but before reservation, restore it.
        if backup and backup.exists() and not destination.exists():os.rename(backup,destination)
        shutil.rmtree(staging)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('manifest',type=Path);p.add_argument('--out',required=True,type=Path)
    p.add_argument('--overwrite',action='store_true');a=p.parse_args()
    print(json.dumps(build(a.manifest,a.out,a.overwrite),ensure_ascii=False))

if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as exc:raise SystemExit(str(exc))
