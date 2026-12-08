// Full application browser acceptance with synthetic game files and an explicit
// mock Tauri IPC boundary. This is not a native game installation or native export.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const out='studio-batch-evidence';await mkdir(out,{recursive:true});
const sources={
 'common/country_tags/00_fixture.txt':'AAA = "countries/Fixture.txt"\nBBB = "countries/Neighbor.txt"',
 'common/countries/Fixture.txt':'color = { 90 130 160 } graphical_culture = western_european_gfx graphical_culture_2d = western_european_2d',
 'common/countries/Neighbor.txt':'color = { 180 130 80 } graphical_culture = western_european_gfx graphical_culture_2d = western_european_2d',
 'common/countries/colors.txt':'AAA = { color = rgb { 90 130 160 } color_ui = rgb { 90 130 160 } } BBB = { color = rgb { 180 130 80 } color_ui = rgb { 180 130 80 } }',
 'history/countries/AAA - Fixture.txt':'capital = 1 recruit_character = AAA_leader add_ideas = AAA_spirit set_politics = { ruling_party = democratic elections_allowed = yes } set_popularities = { democratic = 100 }',
 'history/countries/BBB - Neighbor.txt':'capital = 2',
 'common/characters/AAA.txt':'characters = { AAA_leader = { name = AAA_leader portraits = { civilian = { large = "gfx/fixture.tga" small = "gfx/fixture.tga" } } country_leader = { ideology = liberalism traits = { } } } }',
 'common/ideologies/00_fixture.txt':'ideologies = { democratic = { types = { liberalism = { } } color = { 60 120 180 } rules = { can_declare_war_on_same_ideology = no } modifiers = { } } }',
 'common/national_focus/AAA.txt':'focus_tree = { id = AAA_tree country = { factor = 0 modifier = { add = 10 tag = AAA } } focus = { id = AAA_start icon = GFX_fixture x = 0 y = 0 cost = 5 completion_reward = { add_political_power = 10 } } focus = { id = AAA_next icon = GFX_fixture x = 0 y = 1 cost = 5 prerequisite = { focus = AAA_start } } }',
 'common/ideas/AAA.txt':'ideas = { country = { AAA_spirit = { picture = fixture allowed = { always = yes } modifier = { stability_factor = 0.1 } } } }',
 'common/country_leader/00_traits.txt':'leader_traits = { fixture_trait = { political_power_factor = 0.1 } }',
 'common/unit_leader/00_traits.txt':'leader_traits = { fixture_general = { attack_skill = 1 } }',
 'common/idea_tags/00_fixture.txt':'idea_categories = { political_advisor = { } }',
 'common/special_projects/specialization/00_fixture.txt':'specialization_land = { }',
 'common/scientist_traits/00_fixture.txt':'scientist_traits = { fixture_scientist = { } }',
 'common/resources/00_resources.txt':'resources = { steel = { icon_frame = 1 } }',
 'common/buildings/00_buildings.txt':'buildings = { infrastructure = { state_max = 5 } industrial_complex = { state_max = 20 shares_slots = yes } }',
 'common/state_category/00_categories.txt':'state_categories = { rural = { local_building_slots = 2 } }',
 'map/railways.txt':'1 2 1 2\n','map/supply_nodes.txt':'1 1\n',
 'map/adjacencies.csv':'From;To;Type;Through;start_x;start_y;stop_x;stop_y;adjacency_rule_name;Comment\n-1;-1;;-1;-1;-1;-1;-1;;\n',
 'map/adjacency_rules.txt':'','map/buildings.txt':'','map/continent.txt':'continents = { europe }',
 'localisation/english/fixture_focus_l_english.yml':'l_english:\n AAA_start:0 "Fixture first focus"\n AAA_next:0 "Fixture second focus"\n',
 'localisation/english/fixture_ideas_l_english.yml':'l_english:\n AAA_spirit:0 "Fixture spirit"\n',
 'localisation/english/fixture_characters_l_english.yml':'l_english:\n AAA_leader:0 "Fixture leader"\n',
 'localisation/english/countries_l_english.yml':'l_english:\n AAA:0 "Fixture Republic"\n BBB:0 "Neighbor Republic"\n',
 'localisation/english/state_names_l_english.yml':'l_english:\n STATE_1:0 "Fixture State"\n STATE_2:0 "Neighbor State"\n',
 'interface/fixture.gfx':'spriteTypes = { spriteType = { name = "GFX_fixture" texturefile = "gfx/fixture.tga" } spriteType = { name = "GFX_idea_fixture" texturefile = "gfx/fixture.tga" } }'
};
const state=(id,tag)=>({id,name:'STATE_'+id,members:[id],base_owner:tag,manpower:'10000',category:'rural',impassable:null,local_supplies:null,fields:[],history:[],source:'history/states/'+id+'-Fixture.txt',raw:'state = { id = '+id+' name = "STATE_'+id+'" manpower = 10000 state_category = rural provinces = { '+id+' } history = { owner = '+tag+' add_core_of = '+tag+' } }',lossy_utf8:false});
const a=state(1,'AAA'),b=state(2,'BBB');sources[a.source]=a.raw;sources[b.source]=b.raw;
const region={...state(1,'AAA'),name:'Fixture region',members:[1,2],source:'map/strategicregions/1-Fixture.txt',raw:'strategic_region = { id = 1 name = "Fixture region" provinces = { 1 2 } }'};sources[region.source]=region.raw;
const bundle={schema:'hoi4-vanilla-map/1',width:100,height:60,political_status:'fixture',country_colors:{AAA:'#5a82a0',BBB:'#b48250'},blocked_pairs:[],states:{1:a,2:b},regions:{1:region},provinces:[{id:1,rgb:'#010203',kind:'land',coastal:'false',terrain:'plains',continent:'1',state:1,region:1,area:3000,path:'M0 0 L50 0 L50 60 L0 60 Z'},{id:2,rgb:'#040506',kind:'land',coastal:'false',terrain:'forest',continent:'1',state:2,region:1,area:3000,path:'M50 0 L100 0 L100 60 L50 60 Z'}],boundaries:[{a:0,b:1,path:'M50 0 L0 0 L0 60 L50 60'},{a:0,b:2,path:'M50 0 L100 0 L100 60 L50 60'},{a:1,b:2,path:'M50 0 L50 60'}]};
const files=Object.entries(sources).map(([path,raw])=>({path,category:path.startsWith('common/resources/')?'Resources':path.startsWith('common/buildings/')?'Buildings':path.startsWith('common/state_category/')?'State categories':'Synthetic fixture',bytes:Buffer.byteLength(raw),text:true}));
const img=[0,0,2,0,0,0,0,0,0,0,0,0,2,0,2,0,24,32,0,140,230,0,140,230,190,80,30,190,80,30];
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4180','--strictPort'],{stdio:'inherit'});
const results=[];let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:4180/')).ok)break;}catch{}if(i===99)throw Error('Vite unavailable');await delay(200);}
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(8000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.addInitScript(({sources,bundle,files,img})=>{
  window.isTauri=true;window.__TAURI__={};window.__qa={calls:[],drafts:[],saved:null,exported:null};
  window.__TAURI_INTERNALS__={invoke:async(cmd,args={})=>{
   window.__qa.calls.push(cmd);
   switch(cmd){
    case 'get_vanilla_root':case 'select_vanilla_root':return '/synthetic/fixture';
    case 'load_default_vanilla':return Array.from(new TextEncoder().encode(JSON.stringify(bundle)));
    case 'list_vanilla_sources':return {files,missing:[],warnings:[]};
    case 'read_vanilla_source':case 'read_sprite_source':if(Object.hasOwn(sources,args.path))return sources[args.path];throw Error('Missing fixture file: '+args.path);
    case 'list_image_sources':return {files:[{path:'gfx/fixture.tga',bytes:img.length}],warnings:[]};
    case 'list_sprite_sources':return {files:[{path:'interface/fixture.gfx',bytes:sources['interface/fixture.gfx'].length}],warnings:[]};
    case 'read_image_source':return img;
    case 'list_original_ideology_icons':return {targets:[],diagnostics:[]};
    case 'list_country_flags':return [];
    case 'preflight_content_edits':window.__qa.drafts=structuredClone(args.drafts);return null;
    case 'save_project_checkpoint':window.__qa.saved=JSON.parse(args.payload);return {id:'fixture_1',bytes:args.payload.length};
    case 'list_project_checkpoints':return {entries:window.__qa.saved?[{id:'fixture_1',bytes:100,created_ms:1}]:[],skipped:0,truncated:false};
    case 'read_project_checkpoint':case 'read_project_checkpoint_for_restore':return JSON.stringify(window.__qa.saved);
    case 'export_state_changes':window.__qa.exported=structuredClone(args);return '/synthetic/exports/hoi4_fixture_1';
    case 'list_export_packages':return {entries:[],skipped:0,truncated:false};
    default:throw Error('Unimplemented fixture IPC: '+cmd);
   }
  }};
 },{sources,bundle,files,img});
 const screenshot=async(name)=>{await page.screenshot({path:out+'/'+name+'.png',fullPage:false});};
 const step=async(name,fn)=>{let error;try{await fn();}catch(e){error=String(e);}try{if(!['13-graphics','15-checkpoint-browser','16-export-preview'].includes(name)||error)await screenshot(name);}catch(e){error??=String(e);}results.push({name,pass:!error,error});console.log(name,error??'PASS');};
 const menu=async(name,id)=>{await page.locator('.studio-menu').filter({has:page.locator('summary',{hasText:new RegExp('^'+name+'$')})}).locator('summary').click();await page.locator(id).click();};
 const open=async(id)=>{await page.locator('.studio-navigation button[data-studio-domain="'+id+'"]').click();const d=page.locator('dialog[data-studio-domain="'+id+'"]');await d.waitFor({state:'visible'});return d;};
 const options=async(d,label)=>{const l=d.getByLabel(label,{exact:true});await l.locator('option').first().waitFor({state:'attached'});return l;};
 const detail=(d,name)=>d.locator('details').filter({has:page.locator('summary',{hasText:new RegExp('^'+name+';
 const draftHas=(field)=>page.waitForFunction(f=>window.__qa.drafts.some(d=>d.changes.some(c=>c.field===f)),field);
 await page.goto('http://127.0.0.1:4180/');await screenshot('00-startup');await page.locator('#vanilla-default').click();
 await page.locator('#studio-page-map').waitFor({state:'visible'});
 await page.waitForFunction(()=>window.__qa.calls.includes('list_vanilla_sources'));
 await delay(300);
 await step('01-map-provinces',async()=>{await page.locator('#v-mode').selectOption('province');await page.locator('#v-query').fill('1');await page.locator('#v-find button').click();assert.ok((await page.locator('#v-inspect').innerText()).length>0);});
 await step('02-map-states',async()=>{await page.locator('#v-mode').selectOption('state');await page.locator('#v-query').fill('2');await page.locator('#v-find button').click();});
 await step('03-countries',async()=>{const d=await open('countries');const list=await options(d,'Countries');assert.ok((await list.locator('option').allTextContents()).some(s=>s.includes('AAA')));});
 await step('04-ideologies',async()=>{const d=await open('ideologies');const list=await options(d,'Ideology groups');assert.ok((await list.locator('option').allTextContents()).some(s=>/democratic/i.test(s)));});
 await step('05-characters',async()=>{const d=await open('characters');const list=await options(d,'Characters');assert.ok((await list.locator('option').allTextContents()).some(s=>/AAA_leader|Fixture leader/.test(s)));});
 await step('06-focus-tree',async()=>{const d=await open('focus');await options(d,'Focus trees');const ids=await options(d,'National focus IDs');assert.equal(await ids.locator('option').count(),2);});
 await step('07-focus-create',async()=>{const d=await open('focus');const box=detail(d,'Create or duplicate focus');await box.locator('summary').click();await box.getByLabel('New focus ID',{exact:true}).fill('AAA_new');await box.getByLabel('x',{exact:true}).fill('1');await box.getByLabel('y',{exact:true}).fill('1');await box.getByLabel('Icon',{exact:true}).fill('GFX_fixture');await box.getByRole('button',{name:'Create focus',exact:true}).click();await draftHas('focus_create');});
 await step('08-focus-localisation',async()=>{const d=await open('focus');const box=detail(d,'Content localisation');await box.locator('summary').click();await box.getByRole('button',{name:'Load localisation',exact:true}).click();await box.getByLabel('Localisation text').fill('Fixture new focus');await box.getByRole('button',{name:'Apply',exact:true}).click();await draftHas('name');});
 await step('09-focus-conditions',async()=>{const d=await open('focus');const box=detail(d,'Conditions and effects');await box.locator('summary').first().click();await box.getByLabel('Script block',{exact:true}).first().selectOption('available');await box.getByLabel('Script field',{exact:true}).selectOption('has_war');await box.getByRole('button',{name:'Apply to project',exact:true}).click();await draftHas('script.available.has_war');});
 await step('10-national-spirit',async()=>{const d=await open('ideas');const list=await options(d,'Ideas and national spirits');assert.ok((await list.locator('option').allTextContents()).some(s=>/AAA_spirit/.test(s)));});
 await step('11-spirit-create',async()=>{const d=await open('ideas');const box=detail(d,'Create or duplicate national spirit');await box.locator('summary').click();await box.getByLabel('New national spirit ID',{exact:true}).fill('AAA_new_spirit');await box.getByLabel('Picture reference',{exact:true}).fill('fixture');await box.getByRole('button',{name:'Create national spirit',exact:true}).click();await draftHas('idea_create');});
 await step('12-spirit-modifier',async()=>{const d=await open('ideas');const box=detail(d,'Conditions and effects');await box.locator('summary').first().click();await box.getByLabel('Script block',{exact:true}).first().selectOption('modifier');await box.getByLabel('Script field',{exact:true}).selectOption('research_speed_factor');await box.locator('input[type=number]').first().fill('0.15');await box.getByRole('button',{name:'Apply to project',exact:true}).click();await draftHas('modifier.research_speed_factor');});
 await step('13-graphics',async()=>{await menu('File','#v-assets');const d=page.locator('#v-asset-browser');await d.waitFor();await d.locator('select').first().selectOption('gfx/fixture.tga');await delay(200);assert.ok(await d.locator('canvas').count());await screenshot('13-graphics');await d.getByRole('button',{name:'Close',exact:true}).click();});
 await step('14-save-checkpoint',async()=>{await menu('File','#v-save-project');await page.waitForFunction(()=>window.__qa.saved!==null);const saved=await page.evaluate(()=>window.__qa.saved);assert.ok(saved.contentEdits?.length>=2,'checkpoint must contain both content domains');});
 await step('15-checkpoint-browser',async()=>{await menu('File','#v-open-project');await page.locator('#v-checkpoint-dialog').waitFor();await page.locator('#v-checkpoint-dialog select option').first().waitFor({state:'attached'});await screenshot('15-checkpoint-browser');await page.evaluate(()=>document.querySelector('#v-checkpoint-dialog').close());});
 await step('16-export-preview',async()=>{await menu('File','#v-export');await page.locator('#v-export-dialog').waitFor();await screenshot('16-export-preview');await page.locator('#v-export-confirm').click();await page.waitForFunction(()=>window.__qa.exported!==null);assert.ok((await page.evaluate(()=>window.__qa.exported)).contentEdits?.length>=2);});
 await writeFile(out+'/browser-errors.json',JSON.stringify(errors,null,2));await writeFile(out+'/ipc-calls.json',JSON.stringify(await page.evaluate(()=>window.__qa.calls),null,2));
 if(errors.length)results.push({name:'page errors',pass:false,error:errors.join('\n')});
}finally{await writeFile(out+'/results.json',JSON.stringify(results,null,2));await browser?.close();server.kill();}
if(results.length<16||results.some(r=>!r.pass))process.exitCode=1;
)})}).last();
 const draftHas=(field)=>page.waitForFunction(f=>window.__qa.drafts.some(d=>d.changes.some(c=>c.field===f)),field);
 await page.goto('http://127.0.0.1:4180/');await screenshot('00-startup');await page.locator('#vanilla-default').click();
 await page.locator('#studio-page-map').waitFor({state:'visible'});
 await page.waitForFunction(()=>window.__qa.calls.includes('list_vanilla_sources'));
 await delay(300);
 await step('01-map-provinces',async()=>{await page.locator('#v-mode').selectOption('province');await page.locator('#v-query').fill('1');await page.locator('#v-find button').click();assert.ok((await page.locator('#v-inspect').innerText()).length>0);});
 await step('02-map-states',async()=>{await page.locator('#v-mode').selectOption('state');await page.locator('#v-query').fill('2');await page.locator('#v-find button').click();});
 await step('03-countries',async()=>{const d=await open('countries');const list=await options(d,'Countries');assert.ok((await list.locator('option').allTextContents()).some(s=>s.includes('AAA')));});
 await step('04-ideologies',async()=>{const d=await open('ideologies');const list=await options(d,'Ideology groups');assert.ok((await list.locator('option').allTextContents()).some(s=>/democratic/i.test(s)));});
 await step('05-characters',async()=>{const d=await open('characters');const list=await options(d,'Characters');assert.ok((await list.locator('option').allTextContents()).some(s=>/AAA_leader|Fixture leader/.test(s)));});
 await step('06-focus-tree',async()=>{const d=await open('focus');await options(d,'Focus trees');const ids=await options(d,'National focus IDs');assert.equal(await ids.locator('option').count(),2);});
 await step('07-focus-create',async()=>{const d=await open('focus');const box=detail(d,'Create or duplicate focus');await box.locator('summary').click();await box.getByLabel('New focus ID',{exact:true}).fill('AAA_new');await box.getByLabel('x',{exact:true}).fill('1');await box.getByLabel('y',{exact:true}).fill('1');await box.getByLabel('Icon',{exact:true}).fill('GFX_fixture');await box.getByRole('button',{name:'Create focus',exact:true}).click();await draftHas('focus_create');});
 await step('08-focus-localisation',async()=>{const d=await open('focus');const box=detail(d,'Content localisation');await box.locator('summary').click();await box.getByRole('button',{name:'Load localisation',exact:true}).click();await box.getByLabel('Localisation text').fill('Fixture new focus');await box.getByRole('button',{name:'Apply',exact:true}).click();await draftHas('name');});
 await step('09-focus-conditions',async()=>{const d=await open('focus');const box=detail(d,'Conditions and effects');await box.locator('summary').first().click();await box.getByLabel('Script block',{exact:true}).first().selectOption('available');await box.getByLabel('Script field',{exact:true}).selectOption('has_war');await box.getByRole('button',{name:'Apply to project',exact:true}).click();await draftHas('script.available.has_war');});
 await step('10-national-spirit',async()=>{const d=await open('ideas');const list=await options(d,'Ideas and national spirits');assert.ok((await list.locator('option').allTextContents()).some(s=>/AAA_spirit/.test(s)));});
 await step('11-spirit-create',async()=>{const d=await open('ideas');const box=detail(d,'Create or duplicate national spirit');await box.locator('summary').click();await box.getByLabel('New national spirit ID',{exact:true}).fill('AAA_new_spirit');await box.getByLabel('Picture reference',{exact:true}).fill('fixture');await box.getByRole('button',{name:'Create national spirit',exact:true}).click();await draftHas('idea_create');});
 await step('12-spirit-modifier',async()=>{const d=await open('ideas');const box=detail(d,'Conditions and effects');await box.locator('summary').first().click();await box.getByLabel('Script block',{exact:true}).first().selectOption('modifier');await box.getByLabel('Script field',{exact:true}).selectOption('research_speed_factor');await box.locator('input[type=number]').first().fill('0.15');await box.getByRole('button',{name:'Apply to project',exact:true}).click();await draftHas('modifier.research_speed_factor');});
 await step('13-graphics',async()=>{await menu('File','#v-assets');const d=page.locator('#v-asset-browser');await d.waitFor();await d.locator('select').first().selectOption('gfx/fixture.tga');await delay(200);assert.ok(await d.locator('canvas').count());await screenshot('13-graphics');await d.getByRole('button',{name:'Close',exact:true}).click();});
 await step('14-save-checkpoint',async()=>{await menu('File','#v-save-project');await page.waitForFunction(()=>window.__qa.saved!==null);const saved=await page.evaluate(()=>window.__qa.saved);assert.ok(saved.contentEdits?.length>=2,'checkpoint must contain both content domains');});
 await step('15-checkpoint-browser',async()=>{await menu('File','#v-open-project');await page.locator('#v-checkpoint-dialog').waitFor();await page.locator('#v-checkpoint-dialog select option').first().waitFor({state:'attached'});await screenshot('15-checkpoint-browser');await page.evaluate(()=>document.querySelector('#v-checkpoint-dialog').close());});
 await step('16-export-preview',async()=>{await menu('File','#v-export');await page.locator('#v-export-dialog').waitFor();await screenshot('16-export-preview');await page.locator('#v-export-confirm').click();await page.waitForFunction(()=>window.__qa.exported!==null);assert.ok((await page.evaluate(()=>window.__qa.exported)).contentEdits?.length>=2);});
 await writeFile(out+'/browser-errors.json',JSON.stringify(errors,null,2));await writeFile(out+'/ipc-calls.json',JSON.stringify(await page.evaluate(()=>window.__qa.calls),null,2));
 if(errors.length)results.push({name:'page errors',pass:false,error:errors.join('\n')});
}finally{await writeFile(out+'/results.json',JSON.stringify(results,null,2));await browser?.close();server.kill();}
if(results.length<16||results.some(r=>!r.pass))process.exitCode=1;
