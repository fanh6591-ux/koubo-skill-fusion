"""Create our minimal native-input samples; upstream component code stays in its downloaded runtime."""
import argparse,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--engine',choices=['remotion-skills','shotcraft','talkcraft','anima-edu'],required=True);p.add_argument('--runtime',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();out=a.out.resolve()
if out.exists():raise ValueError('Choose a new project folder')
out.mkdir(parents=True);runtime=a.runtime.resolve();name='remotion' if a.engine=='remotion-skills' else a.engine;ext='ts' if a.engine=='anima-edu' else 'tsx';source=Path(__file__).parent/(name+'.'+ext+'.in');text=source.read_text().replace('__NATIVE_SOURCE__',str(runtime));(out/('scene.ts' if ext=='ts' else 'entry.tsx')).write_text(text)
(out/'package.json').write_text('{"name":"koubo-native-example","private":true}');(out/'tsconfig.json').write_text('{"compilerOptions":{"jsx":"react-jsx","esModuleInterop":true,"resolveJsonModule":true}}')
if ext=='tsx':
 deps=runtime/('workbench/node_modules' if a.engine=='shotcraft' else 'runtime/node_modules')
 if not deps.is_dir():raise ValueError('Call engine prepare first; runtime dependencies missing')
 (out/'node_modules').symlink_to(deps,target_is_directory=True)
if a.engine=='talkcraft':(out/'shots.json').write_text('[{"id":"practice","start":0,"end":6.3}]')
print(out)
