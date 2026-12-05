#!/usr/bin/env python3
"""Validate the shared contract; project private input into a public manifest.

No ASR, semantic video understanding, or renderer is implemented by this tool.
"""
import argparse
import copy
import json
import os
from pathlib import Path
import tempfile

from jsonschema import Draft202012Validator

SCHEMA_PATH = Path(__file__).resolve().parents[1] / 'schemas/scene-manifest.schema.json'
SCHEMA = json.loads(SCHEMA_PATH.read_text(encoding='utf-8'))
Draft202012Validator.check_schema(SCHEMA)


def validate(value, public=False):
    errors = sorted(Draft202012Validator(SCHEMA).iter_errors(value), key=lambda e: str(list(e.path)))
    if errors:
        raise ValueError('; '.join(f'{"/".join(map(str, e.path)) or "$"}: {e.message}' for e in errors))
    if public and 'private_evidence' in value['source']:
        raise ValueError('public manifest must not contain source.private_evidence (even an empty list)')
    for name, items in [('section', value['article']['sections']), ('scene', value['scenes'])]:
        ids = [item['id'] for item in items]
        if len(ids) != len(set(ids)):
            raise ValueError(f'duplicate {name} id')
    scene_ids = {s['id'] for s in value['scenes']}
    referenced = {s['scene_id'] for s in value['article']['sections']}
    if referenced - scene_ids:
        raise ValueError('unknown scene references: ' + ', '.join(sorted(referenced - scene_ids)))
    if scene_ids - referenced:
        raise ValueError('unmapped scenes: ' + ', '.join(sorted(scene_ids - referenced)))
    # Reusing one scene in multiple sections would create duplicate DOM scene IDs.
    refs = [s['scene_id'] for s in value['article']['sections']]
    if len(refs) != len(set(refs)):
        raise ValueError('each scene_id may appear in exactly one section')
    return value


def public_projection(value):
    result = copy.deepcopy(validate(value))
    result['source'] = {'kind': result['source']['kind']}
    return validate(result, public=True)


def export_jobs(value):
    """Non-executable records; launcher supplies a local standalone HTML URL."""
    value = validate(value)
    return {
        'schema': 'isaac-motion-export-jobs/1',
        'story_id': value['id'],
        'audio': 'none',
        'jobs': [
            {'scene_id': scene['id'], 'selector': f'[data-paper-scene][data-scene-id="{scene["id"]}"]',
             'duration_ms': scene['duration_ms'], 'fps': 30, 'out': scene['id'] + '.mp4'}
            for section in value['article']['sections']
            for scene in value['scenes'] if scene['id'] == section['scene_id']
        ],
    }


def atomic_json(path, value, overwrite=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix='.' + path.name + '.', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
            stream.write('\n')
        if overwrite:
            os.replace(tmp, path)
        else:
            os.link(tmp, path)  # Atomic no-clobber, including races after preflight.
            os.unlink(tmp)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--public', action='store_true', help='Reject all private_evidence fields')
    parser.add_argument('--public-out', type=Path)
    parser.add_argument('--export-jobs', type=Path)
    parser.add_argument('--overwrite', action='store_true')
    args = parser.parse_args()
    value = validate(json.loads(args.input.read_text(encoding='utf-8')), public=args.public)
    outputs = [(args.public_out, public_projection(value)), (args.export_jobs, export_jobs(value))]
    paths = [path.resolve() for path, _ in outputs if path]
    if len(paths) != len(set(paths)) or args.input.resolve() in paths:
        raise ValueError('output paths must be distinct from one another and from the private input')
    for path in paths:
        if path.exists() and not args.overwrite:
            raise FileExistsError(f'refusing existing output: {path}')
    for path, data in outputs:
        if path:
            atomic_json(path, data, args.overwrite)
    print(json.dumps({'valid': True, 'story_id': value['id'], 'scenes': len(value['scenes']),
                      'source_kind': value['source']['kind'], 'public': args.public}, ensure_ascii=False))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        raise SystemExit(str(exc))
