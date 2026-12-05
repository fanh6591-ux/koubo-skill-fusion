#!/usr/bin/env python3
"""Koubo 4.0.1: checked command entry. Content decisions still require a host agent."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'scripts'))


def doctor(profile):
    checks = []
    def add(name, ok, remedy=''):
        checks.append({'name': name, 'ok': bool(ok), 'remedy': '' if ok else remedy})
    add('python>=3.10', sys.version_info >= (3, 10), 'Install Python 3.10+')
    for file in ['SKILL.md', 'capabilities.json', 'scripts/raw_video.py', 'scripts/paper_scene.py']:
        add(file, (ROOT / file).is_file(), 'Unzip the entire package')
    if profile != 'core':
        for command in ['ffmpeg', 'ffprobe']:
            add(command, shutil.which(command), 'Install FFmpeg and put its executables on PATH')
    if profile == 'paper':
        add('Pillow', importlib.util.find_spec('PIL'), 'python3 -m pip install -r requirements-paper.txt')
        from paper_scene import find_font
        add('Chinese font', find_font(), 'Install Noto Sans CJK or set KSF_FONT=/path/to/chinese.ttf')
        if shutil.which('ffmpeg'):
            result = subprocess.run(['ffmpeg', '-hide_banner', '-encoders'], capture_output=True, text=True)
            add('libx264 encoder', result.returncode == 0 and 'libx264' in result.stdout,
                'Use an FFmpeg build that includes libx264')
    if profile == 'asr':
        add('faster_whisper', importlib.util.find_spec('faster_whisper'),
            'bash scripts/install_asr.sh; then use its venv Python to run koubo.py')
    if profile == 'remotion':
        for command in ['node', 'npm', 'npx']:
            add(command, shutil.which(command), 'Install Node 20+ and npm')
        if shutil.which('node'):
            v = subprocess.run(['node', '-p', 'Number(process.versions.node.split(".")[0]) >= 20'], capture_output=True, text=True)
            add('Node>=20', v.returncode == 0 and v.stdout.strip() == 'true', 'Install Node 20+')
        home = Path(os.environ.get('KSF_HOME', str(Path.home() / '.koubo-skill-fusion')))
        add('Remotion runtime', (home / 'full16/runtime/remotion-skills/runtime/node_modules/@remotion/cli').is_dir(),
            'Install the pinned runtime listed in references/quickstart.md')
        add('KSF_CHROME', Path(os.environ.get('KSF_CHROME', '/__not_set__')).is_file(),
            'Set KSF_CHROME to a compatible Chrome/headless-shell executable')
    return {'version': '4.0.1', 'profile': profile, 'ready': all(c['ok'] for c in checks),
            'all_external_engines_verified': False,
            'note': 'Dependency checks only; smoke-render each engine before claiming it works.', 'checks': checks}


def finalize(video, master, output):
    from raw_video import probe
    video, master, output = video.resolve(), master.resolve(), output.resolve()
    audio = master / 'public/audio.m4a'
    if output.exists():
        raise ValueError('Output already exists; choose a new filename')
    timeline = json.loads((master / 'timeline-map.json').read_text())
    duration = timeline['duration']
    meta = probe(video, count=True)
    stream = next(s for s in meta['streams'] if s['codec_type'] == 'video')
    if int(stream['nb_read_frames']) != timeline['duration_frames'] or abs(float(stream['duration']) - duration) > 0.05:
        raise ValueError('Rendered video does not match the edited timeline')
    a = next(s for s in probe(audio)['streams'] if s['codec_type'] == 'audio')
    if a['codec_name'] != 'aac' or abs(float(a['duration']) - duration) > 0.1:
        raise ValueError('Edited audio must be AAC and match timeline duration')
    output.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-n',
                    '-i', str(video), '-i', str(audio), '-map', '0:v:0', '-map', '1:a:0',
                    '-c', 'copy', '-t', str(duration), '-movflags', '+faststart', str(output)], check=True)
    final = probe(output, count=True)
    if any(abs(float(s.get('duration', duration)) - duration) > 0.1 for s in final['streams']):
        raise ValueError('Final duration check failed; do not deliver output')
    print(json.dumps({'output': str(output), 'duration': duration,
                      'audio': 'Copied edited AAC track; listen to speech/cuts before delivery'}, ensure_ascii=False))


def main():
    # Help/doctor remain available to diagnose setup. Actual production commands
    # cannot dispatch until every one of the 16 sources is present and intact.
    production={'setup-visuals','analyze','apply','director','compose','paper','demo','finalize','engine','plan-video','unified'}
    argv=sys.argv[1:]
    if '--home' in argv and argv.index('--home')+1<len(argv):
        os.environ['KSF_HOME']=str(Path(argv[argv.index('--home')+1]).expanduser().resolve())
    if argv and argv[0] in production and not any(x in argv for x in ('--help','-h')) and argv[:2] != ['unified','cache']:
        from bootstrap_full16 import verify, ensure_sources
        try:
            verify()
        except ValueError:
            ensure_sources(offline=os.environ.get('KSF_OFFLINE')=='1')
    if argv and argv[0] == 'setup':
        return subprocess.call([sys.executable,str(ROOT/'scripts/bootstrap_full16.py'),'install',*argv[1:]])
    if argv and argv[0] == 'sources':
        return subprocess.call([sys.executable,str(ROOT/'scripts/bootstrap_full16.py'),*argv[1:]])
    if argv and argv[0] == 'unified':
        return subprocess.call([sys.executable,str(ROOT/'scripts/unified.py'),*argv[1:]])
    if argv and argv[0] in ('engine','plan-video'):
        script='engine_full16.py' if argv[0]=='engine' else 'plan_video.py'
        return subprocess.call([sys.executable,str(ROOT/'scripts'/script),*argv[1:]])
    if len(sys.argv)>1 and sys.argv[1] in ('director','compose','setup-visuals','delivery-check'):
        script={'director':'director.py','compose':'compose_director.py','setup-visuals':'install_visuals.py','delivery-check':'delivery_check.py'}[sys.argv[1]]
        return subprocess.call([sys.executable,str(ROOT/'scripts'/script),*sys.argv[2:]])
    # Forward untouched flags to the established raw-video CLI.
    if len(sys.argv) > 1 and sys.argv[1] in ('analyze', 'apply'):
        return subprocess.call([sys.executable, str(ROOT / 'scripts/raw_video.py'), *sys.argv[1:]])
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='command', required=True)
    for name in ['setup','sources','engine','plan-video','unified','director','compose','setup-visuals','delivery-check']:
        sub.add_parser(name,help='Koubo 4.0.1 entry; use '+name+' --help')
    d = sub.add_parser('doctor', help='Check one dependency profile; never implies all engines work')
    d.add_argument('--profile', choices=['core', 'paper', 'asr', 'remotion'], default='core')
    d.add_argument('--json', action='store_true')
    sub.add_parser('analyze', help='Analyze a raw speaking video; use analyze --help')
    sub.add_parser('apply', help='Apply a checked edit plan; use apply --help')
    demo = sub.add_parser('demo', help='Render the original 12-second paper-filter demo (silent)')
    demo.add_argument('--out', type=Path, required=True)
    paper = sub.add_parser('paper', help='Render a paper-filter insert from a scene JSON (silent)')
    paper.add_argument('scene', type=Path)
    paper.add_argument('--out', type=Path, required=True)
    f = sub.add_parser('finalize', help='Copy the edited audio into the final render')
    f.add_argument('--video', type=Path, required=True)
    f.add_argument('--master', type=Path, required=True)
    f.add_argument('--out', type=Path, required=True)
    args = p.parse_args()
    if args.command == 'doctor':
        report = doctor(args.profile)
        if args.json:
            print(json.dumps(report, ensure_ascii=False, indent=2))
        else:
            for c in report['checks']:
                print(('OK   ' if c['ok'] else 'MISS ') + c['name'] + (' — ' + c['remedy'] if c['remedy'] else ''))
            print(report['note'])
        return 0 if report['ready'] else 1
    if args.command in ('demo', 'paper'):
        from paper_scene import render
        scene = ROOT / 'examples/paper-filter.json' if args.command == 'demo' else args.scene
        render(json.loads(scene.read_text(encoding='utf-8')), args.out)
    elif args.command == 'finalize':
        finalize(args.video, args.master, args.out)
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ValueError, OSError, KeyError, ImportError, subprocess.CalledProcessError) as e:
        sys.exit('FAIL: ' + str(e))
