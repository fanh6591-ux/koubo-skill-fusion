#!/usr/bin/env node
// Native B1-B4 validation and render. No fabricated upstream user approval.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import crypto from 'node:crypto';
const argv=process.argv.slice(2),arg=n=>{const i=argv.indexOf(n);if(i<0||!argv[i+1])throw Error(`Required ${n}`);return path.resolve(argv[i+1]);};
const source=arg('--source'),project=arg('--project'),output=arg('--output');
if(fs.existsSync(output)&&!argv.includes('--overwrite'))throw Error(`Output exists: ${output}; use --overwrite explicitly`);
const root=path.join(source,'skills/directing-stickman-videos/scripts');
const core=await import(pathToFileURL(path.join(root,'autopilot-core.mjs')));
const native=await import(pathToFileURL(path.join(root,'autopilot-render.mjs')));
const p=core.loadProject(project);
// Native preview is allowed without inventing user approval; cover the full submitted short sample.
const report=await native.render(p,{full:false,seconds:p.duration,replace:true});
fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(report.output,output);
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
fs.copyFileSync(path.join(path.dirname(report.output),'preview-contact-sheet.png'),output.replace(/\.mp4$/,'.png'));
const receipt={engine:'stickman',route:'native B1-B4 full-duration sample via upstream preview renderer',native_report:report,output_sha256:sha(output),source_entry_sha256:sha(path.join(root,'autopilot-render.mjs')),source_approval_claimed:false,agent_visual_review:'pending',limits:['Native preview renderer preserves pending_independent_review. Rendering is not a declaration of sample-effect equivalence or user acceptance.','A provider route, B5 and B6 are separate capabilities, not tested by this B1 sample.']};
fs.writeFileSync(output.replace(/\.mp4$/,'.receipt.json'),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify({output,frames:report.frames,sha256:receipt.output_sha256}));
