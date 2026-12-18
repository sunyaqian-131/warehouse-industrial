// Invoke Blender, preserving the synchronous runtime factory and offline HTML.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const local='.tools/blender-4.5.3-windows-x64/blender.exe';
const blender=process.env.BLENDER_PATH||(fs.existsSync(local)?path.resolve(local):'blender');
const args=process.argv.slice(2),ix=args.indexOf('--params');
const types={'--amr':'under-ride-amr','--truck':'pallet-truck-agv','--heavy':'heavy-agv','--lift':'lift-agv','--shuttle':'four-way-shuttle','--tote':'tote-robot'};
const stem=types[args.find(flag=>Object.hasOwn(types,flag))]??'under-ride-agv';
const config=ix>=0?args[ix+1]:'models/'+stem+'.parameters.json';
const from=args.indexOf('--from-blend');
let command;
if(from>=0){
  const source=args[from+1];if(!source||!fs.existsSync(source))throw new Error('Missing .blend source');
  command=['--background',path.resolve(source),'--python','scripts/blender/export_under_ride_agv.py'];
}else{
  if(!config||!fs.existsSync(config))throw new Error('Missing parameter JSON');
  command=['--background','--factory-startup','--python','scripts/blender/'+stem.replaceAll('-','_')+'.py','--',path.resolve(config)];
}
const outIndex=args.indexOf('--output-dir');
if(outIndex>=0&&!args[outIndex+1])throw new Error('Missing output directory');
const env={...process.env};
if(outIndex>=0)env.AGV_OUTPUT_ROOT=path.resolve(args[outIndex+1]);
command.splice(command.indexOf('--python'),0,'--python-exit-code','1');
const result=spawnSync(blender,command,{stdio:'inherit',env});
if(result.error)throw new Error('Blender not found: set BLENDER_PATH or use the project portable copy. '+result.error.message);
if(result.status!==0)process.exit(result.status||1);
