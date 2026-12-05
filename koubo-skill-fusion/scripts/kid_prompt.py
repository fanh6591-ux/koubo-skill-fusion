"""Bind a supplied Kid Papercraft brief to its complete upstream instructions. No invented renderer."""
import argparse,hashlib,json
from pathlib import Path
from bootstrap_full16 import verify,home_path,read,write,load_lock
p=argparse.ArgumentParser();p.add_argument('--brief',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();verify()
if a.output.exists():raise ValueError('Output exists')
b=read(a.brief)
for key in ['aspect_ratio','character','name','age']:
 if not b.get(key):raise ValueError('Brief needs '+key+'; collect missing preferences only when needed for this birthday workflow')
if b['aspect_ratio'] not in ['9:16','16:9']:raise ValueError('aspect_ratio must be 9:16 or 16:9')
src=home_path()/'full16/sources/kid-papercraft/SKILL.md';text=src.read_text()
write(a.output,{'schema':'koubo-prompt-handoff/3','engine':'kid-papercraft','source_document':str(src),'source_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'brief':b,'instructions':text,'next_action':'Host agent must read the actual instructions and fill three 10-second shot prompts and Chinese voice/caption lines. No video generation has run. Choose an available provider separately if rendering is requested.','state':'prompt-instructions-ready','rendered':False,'provider_requests':0})
print(json.dumps({'output':str(a.output),'state':'prompt-instructions-ready','rendered':False}))
