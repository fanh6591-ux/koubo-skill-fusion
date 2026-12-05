#!/usr/bin/env python3
"""Copy the bundled original fixture; actual agent review remains required."""
import argparse,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2];sys.path.insert(0,str(root/'scripts'))
import unified as u
p=argparse.ArgumentParser();p.add_argument('--kind',choices=['text','script'],default='text');p.add_argument('--out',type=Path,required=True);a=p.parse_args()
name='narration' if a.kind=='script' else 'article';source=Path(__file__).parent/(name+'.txt')
u.init(source,a.out,a.kind,None);plan=u.read(source.with_suffix('.plan.json'));plan['source_sha256']=u.sha(source);plan['review']['status']='pending';u.write(a.out/'plan.json',plan)
print('Read the original fixture and selected upstream guides, then complete review in '+str(a.out/'plan.json'))
