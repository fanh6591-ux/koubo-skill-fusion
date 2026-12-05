#!/usr/bin/env python3
"""Inventory a local Skill ZIP/directory without executing or extracting its files."""
import argparse, hashlib, json, stat, zipfile
from pathlib import Path, PurePosixPath

MAX_BYTES = 256 * 1024 * 1024
MAX_FILES = 10000

def inventory(source):
    source = Path(source).resolve()
    rows = []
    total = 0
    def add(name, data):
        nonlocal total
        total += len(data)
        if total > MAX_BYTES: raise ValueError('Bundle exceeds 256 MiB inspection limit')
        rows.append({'path':name, 'bytes':len(data), 'sha256':hashlib.sha256(data).hexdigest()})
    if source.is_dir():
        for p in sorted(source.rglob('*')):
            if p.is_symlink(): raise ValueError('Resolve symlinks explicitly before inspection')
            if not p.is_file() or '__pycache__' in p.parts: continue
            if len(rows) >= MAX_FILES or total + p.stat().st_size > MAX_BYTES: raise ValueError('Bundle too large')
            add(p.relative_to(source).as_posix(), p.read_bytes())
        archive_sha = None
    else:
        with zipfile.ZipFile(source) as z:
            names = set()
            if len(z.infolist()) > MAX_FILES: raise ValueError('Too many archive entries')
            if sum(i.file_size for i in z.infolist()) > MAX_BYTES: raise ValueError('Bundle too large')
            for i in z.infolist():
                p = PurePosixPath(i.filename)
                if p.is_absolute() or '..' in p.parts or '\\' in i.filename or ':' in i.filename or any(ord(c)<32 for c in i.filename):
                    raise ValueError('Unsafe archive member name')
                if stat.S_ISLNK(i.external_attr >> 16): raise ValueError('Archive symlinks are unsupported')
                if i.is_dir(): continue
                name = p.as_posix()
                if name in names: raise ValueError('Duplicate archive member')
                names.add(name)
                add(name, z.read(i))
        with source.open('rb') as f: archive_sha = hashlib.file_digest(f, 'sha256').hexdigest()
    skills = [r['path'] for r in rows if PurePosixPath(r['path']).name == 'SKILL.md']
    if not skills: raise ValueError('No SKILL.md in this bundle')
    read_first = [r['path'] for r in rows if PurePosixPath(r['path']).name in {'SKILL.md','README.md','VERSION','LICENSE','CHEATSHEET.md'}]
    return {'source_name':source.name, 'archive_sha256':archive_sha, 'file_count':len(rows), 'bytes':total,
            'skill_entries':skills, 'read_first':read_first, 'files':rows,
            'understanding_status':'pending_agent_reading', 'scripts_executed':False}

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('bundle');p.add_argument('--output',required=True);a=p.parse_args()
    out=Path(a.output)
    if out.exists(): raise SystemExit('Output exists; choose a new inventory filename')
    result=inventory(a.bundle);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(f"Inventoried {result['file_count']} files. Read the listed Skill entries and complete the understanding template before reuse.")
