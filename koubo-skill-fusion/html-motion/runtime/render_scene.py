#!/usr/bin/env python3
"""Seeded, semantic SVG paper objects; standalone HTML and native article share this geometry."""
import html,random,json,re
from pathlib import Path
E=lambda x:html.escape(str(x),quote=True)

def torn(points,seed):
 r=random.Random(seed);out=[]
 for i,(x,y) in enumerate(points):
  nx,ny=points[(i+1)%len(points)];n=max(2,int(((nx-x)**2+(ny-y)**2)**.5/9))
  for j in range(n):
   t=j/n;out.append((round(x+(nx-x)*t+(r.random()-.5)*2.2,2),round(y+(ny-y)*t+(r.random()-.5)*2.2,2)))
 return ' '.join(f'{x},{y}' for x,y in out)

def text(value,x,y,size=24,fill='#222',weight=500,anchor='middle'):
 return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{size}" fill="{fill}" font-weight="{weight}">{E(value)}</text>'

def sheet(prefix,key,w,h,seed=1,color='#e6e6e6',content='',points=None,pose='translate(260 250)'):
 points=points or [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]
 edge=torn(points,seed);pid=f'{prefix}-{key}';r=random.Random(seed+981)
 fibres=''.join(f'<path d="M{r.uniform(-w/2+5,w/2-10):.1f} {r.uniform(-h/2+5,h/2-5):.1f}l{r.uniform(2,8):.1f} {r.uniform(-2,2):.1f}"/>' for _ in range(int(w*h/290)))
 return f'''<g data-part="{key}" transform="{pose}"><defs><clipPath id="{pid}-clip"><polygon points="{edge}"/></clipPath></defs><polygon points="{edge}" fill="#000" opacity=".6" transform="translate(4 10)" filter="url(#{prefix}-shadow)"/><polygon points="{edge}" fill="#fafafa" stroke="#fafafa" stroke-width="3"/><polygon points="{edge}" fill="{color}"/><g clip-path="url(#{pid}-clip)"><rect x="{-w/2}" y="{-h/2}" width="{w}" height="{h}" fill="url(#{prefix}-grain)"/><g stroke="#444" stroke-opacity=".17" stroke-width=".7">{fibres}</g>{content}</g></g>'''

def lines(x=-42,y=-15,w=84,n=4):
 return '<g class="paper-lines">'+''.join(f'<path d="M{x} {y+i*13}h{w-(i%3)*12}" opacity="{.45+i*.1}"/>' for i in range(n))+'</g>'

def scene(conf):
 sid=conf['id'];kind=conf['kind'];labels=conf.get('labels',{});parts=[]
 if not isinstance(sid,str) or not re.fullmatch(r'[a-z][a-z0-9-]{0,63}',sid):raise ValueError('Scene id must be a safe slug')
 if not isinstance(conf['title'],str):raise ValueError('Scene title must be text')
 if not 1000 <= int(conf.get('duration_ms',10500)) <= 120000:raise ValueError('Scene duration out of range')
 for key,value in labels.items():
  if key in ('sheets','checks'):
   if not isinstance(value,list) or len(value)!=3 or any(not isinstance(x,str) for x in value):raise ValueError('Scene sheet/check labels require three strings')
  elif not isinstance(value,str):raise ValueError('Scene labels must be text')
 lab=lambda k,d:labels.get(k,d)
 if kind=='unpack':
  parts.append(sheet(sid,'folder-back',320,186,81,'#8e8e8e',points=[(-160,-80),(-125,-112),(-31,-110),(-5,-84),(160,-84),(156,94),(-160,92)],pose='translate(260 302)'))
  parts.append(sheet(sid,'flap',309,90,82,'#bbb',points=[(-155,-39),(155,-39),(136,38),(-136,38)],pose='translate(260 269)'))
  for i,label in enumerate(lab('sheets',['SKILL.md','脚本','资源'])):
   c=text(label,0,-36,25,weight=700)+lines(-48,-12,94,5)
   c+='<path d="M48 -88v25h24" fill="#c7c7c7" stroke="#a6a6a6"/>'
   parts.append(sheet(sid,'sheet'+str(i),146,188,11+i,['#dedede','#f3f3f3','#d4d4d4'][i],c,pose=f'translate({115+i*145} {176 if i!=1 else 155}) rotate({(i-1)*9})'))
  front=text(lab('package','完整技能包'),0,-10,29,weight=750)+text(lab('detail','说明 · 工具 · 素材'),0,31,21,fill='#555')
  parts.append(sheet(sid,'folder-front',336,131,95,'#d0d0d0',front,points=[(-166,-64),(-81,-63),(-62,-45),(64,-46),(83,-64),(166,-64),(161,64),(-162,65)],pose='translate(260 329)'))
  parts.append('<g data-part="seal" transform="translate(397 336) rotate(-13)"><circle r="31" fill="#252525" stroke="#eee" stroke-width="2"/><path d="m-14 0 9 10 20-24" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>')
  parts.append('<g data-part="arrow" transform="translate(260 414)">'+text(lab('footer','先检查齐全，再安装'),0,10,22,'#c0c0c0')+'</g>')
 elif kind=='transfer':
  parts.append('<g data-part="guide"><path class="paper-guide" d="M119 142C196 57 351 88 354 190"/><path d="m342 177 12 13 9-16" stroke="#aaa" fill="none" stroke-width="2"/></g>')
  c='<path d="M-147 -102h294" stroke="#888" stroke-width="2"/>'+text(lab('workspace','技能管理'),-126,-117,22,anchor='start',weight=700)
  c+='<circle cx="119" cy="-124" r="4" fill="#777"/><rect x="-118" y="-72" width="238" height="112" rx="1" fill="#d1d1d1" stroke="#999" stroke-dasharray="5 5"/>'
  c+=text(lab('drop','上传 ZIP'),0,-26,27,fill='#666',weight=650)+text(lab('hint','核对名称与说明'),0,14,21,fill='#777')
  parts.append(sheet(sid,'workspace',310,295,48,'#e7e7e7',c,pose='translate(294 263)'))
  c=text('ZIP',0,-13,42,weight=800)+text(lab('file','完整安装包'),0,32,21,fill='#444')+'<path d="M35 -77v26h27" fill="#bbb" stroke="#aaa"/>'
  parts.append(sheet(sid,'upload',130,159,52,'#f4f4f4',c,pose='translate(110 161) rotate(-11)'))
  parts.append('<g data-part="cursor" transform="translate(151 227)"><path d="M0 0v43l11-11 9 18 11-6-10-17 16-3z" fill="#222" stroke="#ddd" stroke-width="2"/></g>')
  parts.append('<g data-part="check" transform="translate(300 214)"><rect x="-113" y="-25" width="226" height="114" fill="#d1d1d1"/><path d="m-67 9 11 10 21-26" fill="none" stroke="#333" stroke-width="4"/>'+text(lab('check','结构完整'),20,17,25,weight=700)+text(lab('hint','核对名称与说明'),0,63,21,fill='#666')+'</g>')
  parts.append(sheet(sid,'installed',250,62,60,'#303030',text(lab('result','已加入个人技能'),-9,8,23,'#eee',650)+'<path d="m91 0 6 7 12-15" stroke="#eee" stroke-width="3" fill="none"/>',pose='translate(294 328) rotate(-3)'))
 elif kind=='verify':
  c=text(lab('task','真实任务'),0,-68,27,weight=700)+text(lab('task_detail','材料 + 目标'),0,-24,23,fill='#555')+lines(-62,7,123,4)
  parts.append(sheet(sid,'task',205,235,72,'#bfbfbf',c,pose='translate(151 184) rotate(-8)'))
  c=text(lab('result','检查交付'),0,-84,29,weight=750)
  for i,label in enumerate(lab('checks',['名称正确','遵循规则','产物可用'])):
   y=-34+i*53;c+=f'<rect x="-85" y="{y-21}" width="24" height="24" fill="none" stroke="#888" stroke-width="1.5"/>'+text(label,-43,y,25,anchor='start')
   c+=f'<g data-part="tick{i}"><path d="m-83 {y-10} 8 8 19-24" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>'
  c+='<path d="M86 -135v27h32" fill="#c8c8c8" stroke="#aaa"/>'
  parts.append(sheet(sid,'result',240,278,75,'#f0f0f0',c,pose='translate(332 249) rotate(5)'))
  parts.append('<g data-part="stamp" transform="translate(360 372) rotate(-13)"><rect x="-100" y="-31" width="200" height="62" rx="3" stroke="#ddd" stroke-width="2" fill="#222"/><rect x="-94" y="-25" width="188" height="50" rx="1" stroke="#888" fill="none"/>'+text(lab('stamp','调用通过'),0,10,29,'#eee',750)+'</g>')
 elif kind=='feedback':
  # A persistent task identity passes through a check, repair and recheck.
  def words(value,w,y,size=25):
   units=sum(1 if ord(c)>0x2e80 else .58 for c in value)
   return text(value,0,y,min(size,(w-28)/max(1,units)),weight=650)
  def flow(key,d,arrow):
   return f'<g data-part="{key}"><path data-line pathLength="1" d="{d}" fill="none" stroke="#c8c8c8" stroke-width="3" stroke-linecap="round" stroke-dasharray="1"/><path data-arrow d="{arrow}" fill="none" stroke="#c8c8c8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>'
  parts.append(flow('link-in','M260 111V153','m252 143 8 10 8-10'))
  parts.append(flow('link-fail','M210 280L135 337','m136 324-1 13 13 1'))
  parts.append(flow('link-pass','M310 280L385 337','m372 336 13 1-1-13'))
  parts.append(flow('link-retry','M16 394H8V220H132','m122 212 10 8-10 8'))
  parts.append('<g>'+text(lab('fail_label','缺项'),149,301,19,'#b5b5b5')+text(lab('pass_label','通过'),370,301,19,'#b5b5b5')+text(lab('retry_label','再检查'),73,205,18,'#b5b5b5')+'</g>')
  c=words(lab('input','提交任务'),230,-9,27)
  c+='<g data-part="input-empty" opacity="0">'+text(lab('missing','目标待补'),0,22,20,'#666')+'</g><g data-part="input-full">'+text(lab('repaired','目标已补齐'),0,22,20,'#444')+'</g>'
  parts.append(sheet(sid,'feedback-input',230,84,201,'#e8e8e8',c,pose='translate(260 65)'))
  c=words(lab('check','检查材料'),242,-17,29)
  for key,label,opacity in [('status-wait',lab('waiting','核对目标与要求'),0),('status-fail',lab('reason','缺少验收目标'),0),('status-retry',lab('retry','重新核验'),0),('status-pass',lab('passed','符合要求'),1)]:
   c+=f'<g data-part="{key}" opacity="{opacity}">'+text(label,0,24,21,'#555')+'</g>'
  parts.append(sheet(sid,'feedback-check',242,112,202,'#f0f0f0',c,pose='translate(260 220)'))
  c=words(lab('repair','补充缺项'),190,-9,25)+text(lab('repair_detail','补目标 · 加示例'),0,26,18,'#555')
  parts.append(sheet(sid,'feedback-repair',190,100,203,'#c9c9c9',c,pose='translate(115 394) rotate(-2)'))
  c=words(lab('deliver','完成交付'),190,-9,25)+text(lab('deliver_detail','结果符合要求'),0,26,18,'#555')
  parts.append(sheet(sid,'feedback-deliver',190,100,204,'#e5e5e5',c,pose='translate(405 394) rotate(2)'))
  parts.append('<g data-part="feedback-stamp" transform="translate(404 445) rotate(-6)"><rect x="-71" y="-19" width="142" height="38" fill="#252525" stroke="#ddd"/><path d="m-55 0 5 6 12-15" stroke="#eee" stroke-width="3" fill="none"/>'+text(lab('stamp','验证通过'),12,7,20,'#eee',650)+'</g>')
 else:raise ValueError('Unsupported scene kind: '+kind)
 desc=lab('description',conf['title'])
 return f'''<figure class="paper-scene" data-paper-scene data-paper-motion data-scene-id="{E(sid)}" data-kind="{E(kind)}" data-duration-ms="{int(conf.get('duration_ms',10500))}"><svg viewBox="0 0 520 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="{sid}-title {sid}-desc"><title id="{sid}-title">{E(conf['title'])}</title><desc id="{sid}-desc">{E(desc)}</desc><defs><filter id="{sid}-shadow" x="-30%" y="-30%" width="160%" height="180%"><feGaussianBlur stdDeviation="4"/></filter><linearGradient id="{sid}-grain" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/><stop offset=".51" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>{''.join(parts)}</svg><figcaption>{E(conf['title'])}</figcaption></figure>'''

def standalone(body,title,css=None,js=None):
 here=Path(__file__).parent
 css=css if css is not None else (here/'paper-motion.css').read_text()
 js=js if js is not None else (here/'paper-motion.js').read_text()
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+E(title)+'</title><style>body{margin:0;background:#080808;color:#f1f1f1;font:18px/1.95 system-ui,sans-serif}main{max-width:760px;margin:auto;padding:48px 22px 90px}h1{font-size:34px;line-height:1.4}h2{font-size:25px;margin-top:56px}p{color:#ccc}.eyebrow{font-size:12px;letter-spacing:.2em;color:#999}'+css+'</style><main><p class="eyebrow">ISAAC · PAPER MOTION</p><h1>'+E(title)+'</h1><div class="ioa-body isaac-lesson" data-isaac-lesson="paper-demo">'+body+'</div></main><script>'+js+'</script></html>'

if __name__=='__main__':
 import argparse
 a=argparse.ArgumentParser();a.add_argument('manifest');a.add_argument('--out',required=True);args=a.parse_args();m=json.loads(Path(args.manifest).read_text());out=Path(args.out);out.mkdir(parents=True,exist_ok=True)
 sc={s['id']:s for s in m['scenes']};body=''
 for sec in m['article']['sections']:
  ps=''.join('<p>'+E(p)+'</p>' for p in sec['paragraphs']);pair='paper-pair paper-pair-wide' if sc[sec['scene_id']]['kind']=='feedback' else 'paper-pair';body+='<section id="'+E(sec['id'])+'"><h2>'+E(sec['title'])+'</h2><div class="'+pair+'"><div class="paper-copy">'+ps+'</div>'+scene(sc[sec['scene_id']])+'</div></section>'
 (out/'article.fragment.html').write_text('<div class="ioa-body isaac-lesson" data-isaac-lesson="'+E(m['id'])+'">'+body+'</div>')
 (out/'index.html').write_text(standalone(body,m['article']['title']))
 for asset in ('paper-motion.css','paper-motion.js'):(out/asset).write_bytes((Path(__file__).parent/asset).read_bytes())
 print(json.dumps({'scenes':len(sc),'html_bytes':(out/'index.html').stat().st_size}))
