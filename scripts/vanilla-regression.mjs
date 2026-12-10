// Opt-in, read-only installed-game regression checks. No game text is emitted or copied.
import {readdir,readFile,realpath,lstat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseScript} from '../src/script-document.ts';
import {characterCatalog,directCharacterRecruitments} from '../src/character-catalog.ts';
import {originalCharacterFields} from '../src/character-original-edit.ts';
import {countryLeaderTraitIds} from '../src/character-advisor.ts';
import {parseUnitTraitCatalogFile} from '../src/unit-trait-create.ts';
import {scanFocusCatalog} from '../src/focus-catalog.ts';
import {scanReferenceCatalog} from '../src/country-initial-refs.ts';
import {readCatalogSources,scanSourceCatalog,scanCatalogRecords,combineCatalogScan} from '../src/source-catalog-scan.ts';

const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const MAX=160*1024*1024;
const folders=['common/characters','history/countries','common/country_leader','common/unit_leader','common/national_focus','common/ideas','common/technologies'];
const audited={characters:232,histories:364,countryTraits:4,unitTraits:13,focus:82,ideas:214,technologies:13};
function inside(root,target){const rel=path.relative(root,target);return rel!==''&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);}
async function readFolder(root,folder){
 const requested=path.join(root,...folder.split('/')),dir=await realpath(requested);
 if(!inside(root,dir)||(await lstat(requested)).isSymbolicLink())throw Error('Invalid source folder: '+folder);
 const entries=await readdir(dir,{withFileTypes:true});
 if(entries.some(e=>e.isDirectory()||e.isSymbolicLink()))throw Error('Nested or linked source: '+folder);
 const names=entries.filter(e=>/\.txt$/i.test(e.name)).map(e=>folder+'/'+e.name).sort();
 if(!names.length||names.length>4000)throw Error('Invalid source file count: '+folder);
 const read=await readCatalogSources(names,async relative=>{
  const file=path.join(root,...relative.split('/')),canonical=await realpath(file),stat=await lstat(file);
  if(!inside(root,canonical)||!stat.isFile()||stat.isSymbolicLink()||stat.size>16*1024*1024)throw Error('Invalid source file');
  return decoder.decode(await readFile(file));
 },MAX);
 return {...read,files:names.length};
}
const info=(read,scan,count)=>({files:read.files,count,complete:scan.complete,diagnostics:scan.diagnostics});
export async function runVanillaRegression(gameRoot,{auditBaseline=false}={}){
 const root=await realpath(gameRoot),reads={};
 const marker=await lstat(path.join(root,'map','definition.csv'));
 if(!marker.isFile()||marker.isSymbolicLink())throw Error('Missing vanilla map definition marker');
 for(const folder of folders)reads[folder]=await readFolder(root,folder);
 const ch=reads[folders[0]],hist=reads[folders[1]],ct=reads[folders[2]],ut=reads[folders[3]],fo=reads[folders[4]],id=reads[folders[5]],te=reads[folders[6]];
 const chars=characterCatalog(ch.value.map(s=>({...s,origin:'source'})));
 const chScan=combineCatalogScan(ch,{value:chars.records,complete:ch.value.length>0&&!chars.diagnostics.length,diagnostics:chars.diagnostics});
 const history=combineCatalogScan(hist,scanCatalogRecords(hist.value,s=>directCharacterRecruitments(s.path,s.raw)));
 const countryTraits=combineCatalogScan(ct,scanSourceCatalog(ct.value,raws=>countryLeaderTraitIds(raws,true)));
 const unitTraits=combineCatalogScan(ut,scanCatalogRecords(ut.value,s=>parseUnitTraitCatalogFile(s.path,s.raw)));
 const focus=combineCatalogScan(fo,scanFocusCatalog(fo.value));
 const ideas=combineCatalogScan(id,scanReferenceCatalog(id.value,'add_ideas'));
 const technologies=combineCatalogScan(te,scanReferenceCatalog(te.value,'set_technology'));
 const okada=ch.value.find(s=>s.path==='common/characters/JAP.txt');
 const okadaFields=okada?originalCharacterFields(okada.raw,'JAP_keisuke_okada').map(f=>f.field):[];
 const dynamicFocus=fo.value.find(s=>s.path==='common/national_focus/germany.txt');
 let germanyParsed=null;if(dynamicFocus){try{parseScript(dynamicFocus.raw);germanyParsed=true;}catch{germanyParsed=false;}}
 const domains={characters:info(ch,chScan,chars.records.length),histories:info(hist,history,history.value.length),countryTraits:info(ct,countryTraits,countryTraits.value.length),unitTraits:info(ut,unitTraits,unitTraits.value.length),focus:info(fo,focus,focus.value.length),ideas:info(id,ideas,ideas.value.size),technologies:info(te,technologies,technologies.value.size)};
 const failures=[],limitations=[];
 for(const key of ['characters','countryTraits','unitTraits','technologies'])if(!domains[key].complete||!domains[key].count)failures.push(key+': expected nonempty complete catalog');
 for(const key of ['histories','focus','ideas'])if(!domains[key].complete)limitations.push(key+': incomplete; authoring safety gates remain required');
 for(const key of ['histories','focus','ideas'])if(!domains[key].count)failures.push(key+': no valid records');
 for(const [folder,read] of Object.entries(reads))if(!read.complete)failures.push(folder+': file read incomplete');
 if(auditBaseline){
  for(const [key,count] of Object.entries(audited))if(domains[key].files!==count)failures.push(key+': audit file count differs; verify installed build before using this baseline');
  if(chars.records.length<5470)failures.push('characters: fewer than audited total 5470 definitions');
  if(!countryTraits.value.includes('AST_standard-bearer'))failures.push('countryTraits: audited hyphen ID missing');
  if(unitTraits.value.length<196)failures.push('unitTraits: fewer than audited 196 definitions');
  if(!okadaFields.includes('name'))failures.push('characters: audited original name field not available');
  if(germanyParsed!==true)failures.push('focus: audited Germany dynamic-token parse not recovered');
  const expected={histories:['history/countries/NOR - Norway.txt'],focus:['common/national_focus/australia_taog.txt','common/national_focus/ethiopia.txt','common/national_focus/horn_of_africa.txt','common/national_focus/TSR_lingguang_incident_joint_branch.txt'],ideas:['common/ideas/SOV.txt','common/ideas/persia.txt','common/ideas/switzerland.txt']};
  for(const [key,known] of Object.entries(expected))for(const diagnostic of domains[key].diagnostics)if(!known.some(p=>diagnostic.startsWith(p+': ')))failures.push(key+': unexpected diagnostic: '+diagnostic);
 }
 return {mode:auditBaseline?'2026-12-06 audit baseline (operator-selected)':'installed-source smoke',status:failures.length?'FAIL':limitations.length?'PARTIAL':'PASS',domains,uniqueCharacters:chars.registry.ids('character').length,okadaFields,germanyParsed,failures,limitations,scope:'TypeScript source/model only; no GUI, IPC, export, engine or source-integrity comparison claimed'};
}
// Partial original reference collections must not masquerade as an installed game.
export async function runVanillaReferenceRegression(referenceRoot){
 const root=await realpath(referenceRoot),domains={},failures=[],limitations=[];
 const specs=[
  ['characters','common/characters',read=>{const chars=characterCatalog(read.value.map(s=>({...s,origin:'source'})));return {value:chars.records,complete:!chars.diagnostics.length,diagnostics:chars.diagnostics};}],
  ['countryTraits','common/country_leader',read=>scanSourceCatalog(read.value,raws=>countryLeaderTraitIds(raws,true))],
  ['unitTraits','common/unit_leader',read=>scanCatalogRecords(read.value,s=>parseUnitTraitCatalogFile(s.path,s.raw))],
  ['histories','history/countries',read=>scanCatalogRecords(read.value,s=>directCharacterRecruitments(s.path,s.raw))],
  ['focus','common/national_focus',read=>scanFocusCatalog(read.value)],
  ['ideas','common/ideas',read=>scanReferenceCatalog(read.value,'add_ideas')],
  ['technologies','common/technologies',read=>scanReferenceCatalog(read.value,'set_technology')]
 ];
 for(const [key,folder,parse] of specs){
  try{await lstat(path.join(root,folder));}catch(e){if(e.code!=='ENOENT')throw e;domains[key]={files:0,count:0,complete:false,diagnostics:[],status:'MISSING'};limitations.push(folder+': not in reference collection');continue;}
  try{const read=await readFolder(root,folder),scan=combineCatalogScan(read,parse(read));const count=Array.isArray(scan.value)?scan.value.length:scan.value.size;const ok=scan.complete&&count>0;domains[key]={...info(read,scan,count),status:ok?'PASS':'PARTIAL'};if(!ok)failures.push(folder+': incomplete or empty parser result');}
  catch(e){domains[key]={files:0,count:0,complete:false,diagnostics:[String(e)],status:'FAIL'};failures.push(folder+': read or parser failed');}
 }
 const required=['map/provinces.bmp','map/definition.csv','map/strategicregions','history/states','common/country_tags','common/countries/colors.txt','common/ideologies','localisation','gfx/flags'];
 const missing=[];for(const relative of required){try{const stat=await lstat(path.join(root,relative));if(stat.isSymbolicLink())missing.push(relative);}catch(e){if(e.code!=='ENOENT')throw e;missing.push(relative);}}
 if(missing.length)limitations.push('Missing installed-game paths: '+missing.join(', '));
 if(!Object.values(domains).some(d=>d.files>0))failures.push('No supported source files found');
 limitations.push('Reference-only mode never proves complete installation, native GUI, export or game compatibility');
 return {mode:'original reference subset',status:failures.length?'FAIL':'PARTIAL',domains,missing,failures,limitations};
}

async function main(){
 const args=process.argv.slice(2),baseline=args.includes('--audit-baseline'),reference=args.includes('--reference-only'),pos=args.filter(x=>x!=='--audit-baseline'&&x!=='--reference-only');
 if(baseline&&reference)throw Error('Reference-only mode cannot assert the full installed audit baseline');
 if(pos.length>1||pos.some(x=>x.startsWith('--')))throw Error('Usage: npm run test:vanilla -- "<GAME_ROOT>" [--audit-baseline]');
 const root=pos[0]||process.env.HOI4_GAME_ROOT;if(!root)throw Error('Set HOI4_GAME_ROOT or pass the installation path explicitly');
 const result=reference?await runVanillaReferenceRegression(root):await runVanillaRegression(root,{auditBaseline:baseline});console.log(JSON.stringify(result,null,2));
 // Partial is deliberately not reported as a passing full acceptance test.
 process.exitCode=result.status==='FAIL'?1:result.status==='PARTIAL'?2:0;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(error=>{console.error(String(error));process.exitCode=1;});
