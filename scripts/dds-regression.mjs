// Read-only local audit. Never writes or publishes game resources.
import fs from 'node:fs/promises';
import path from 'node:path';
import {decodeDds} from '../src/dds-decode.ts';
const MAX_BYTES=16*1024*1024;
const roots=['gfx/interface','gfx/leaders'];
const failures=[],groups={};
async function walk(root,dir,group,depth=0){
 if(depth>32)throw Error('Asset directory nesting limit exceeded');
 if(await fs.realpath(dir)!==dir)throw Error('Redirected directory: '+path.relative(root,dir));
 for(const entry of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const file=path.join(dir,entry.name);
  if(entry.isSymbolicLink())throw Error('Linked asset: '+path.relative(root,file));
  if(entry.isDirectory()){await walk(root,file,group,depth+1);continue;}
  if(!entry.isFile()||!entry.name.toLowerCase().endsWith('.dds'))continue;
  group.total++;
  try{
   if(await fs.realpath(file)!==file)throw Error('Redirected asset');
   const stat=await fs.stat(file);
   if(stat.size>MAX_BYTES)throw Error('Invalid DDS size');
   const bytes=await fs.readFile(file);
   const image=decodeDds(bytes);
   if(image.rgba.length!==image.width*image.height*4)throw Error('Invalid decoded pixel count');
   group.passed++;
  }catch(e){group.failed++;failures.push({path:path.relative(root,file).split(path.sep).join('/'),reason:String(e.message??e)});}
 }
}
try{
 if(process.argv.length!==3)throw Error('Usage: node --experimental-strip-types scripts/dds-regression.mjs "<GAME_ROOT>"');
 const root=await fs.realpath(process.argv[2]);
 for(const name of roots){
  const group=groups[name]={total:0,passed:0,failed:0};
  await walk(root,path.join(root,...name.split('/')),group);
  if(!group.total)throw Error('No DDS files in '+name);
 }
 console.log(JSON.stringify({groups,failures},null,2));
 if(failures.length)process.exitCode=1;
}catch(e){console.error(String(e.message??e));process.exitCode=2;}
