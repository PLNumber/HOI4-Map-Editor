// Browser fixture smoke tests, not a Tauri/WebView2 or game test.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4179','--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:4179/tests/ui-smoke.html')).ok)break;}catch{}if(i===99)throw Error('Vite fixture unavailable');await delay(200);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1280,height:720}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4179/tests/ui-smoke.html');
 await page.evaluate(async()=>{
  const {editorTabs,mountStudioShell,guardStudioOptions}=await import('/src/studio-ui.ts');
  const {referenceSearch,installStudioValidation}=await import('/src/studio-components.ts');
  const {traitCatalogView}=await import('/src/studio-trait-catalog.ts');
  const {tr}=await import('/src/atlas-i18n.ts');
  const assert=(x,msg)=>{if(!x)throw Error(msg);};const label=x=>x;
  const form=document.createElement('form');const a=document.createElement('input'),b=document.createElement('input'),c=document.createElement('input');a.required=b.required=c.required=true;
  const nest=document.createElement('div');const inner=editorTabs(nest,label,[{key:'b',label:'B',nodes:[b]},{key:'c',label:'C',nodes:[c]}],'c');
  const tabs=editorTabs(form,label,[{key:'a',label:'A',nodes:[a]},{key:'nested',label:'Nested',nodes:[nest]}],'nested');document.body.append(form);installStudioValidation(form,label);
  assert(!form.reportValidity(),'blank form should fail');await Promise.resolve();assert(document.activeElement===a,'first invalid field must receive focus');assert(!a.closest('[role=tabpanel]').hidden,'first invalid tab should be revealed');assert(inner.root.querySelector('[aria-selected=true]').textContent==='C','later invalid field must not switch unrelated nested tabs');
  a.value='valid';form.reportValidity();await Promise.resolve();assert(document.activeElement===b,'first nested invalid should receive focus');assert(!b.closest('[role=tabpanel]').hidden,'nested tab must be revealed');
  const labelEl=document.createElement('div'),select=document.createElement('select');select.multiple=true;for(let i=0;i<205;i++){const o=new Option('Trait '+i,'id_'+i);o.selected=i===204;select.append(o);}labelEl.append(select);document.body.append(labelEl);const picker=referenceSearch(select,label);const q=picker.root.querySelector('input[type=search]');q.value='Trait 10';q.dispatchEvent(new Event('input'));assert(select.selectedOptions[0].value==='id_204','filter must preserve selection');const check=picker.root.querySelector('input[type=checkbox]');check.click();assert(select.selectedOptions.length===2,'checkbox must update native select');
  const list=document.createElement('select');let calls=0;const view=traitCatalogView(label,list,()=>[{id:'alpha',origin:'draft'},{id:'beta',origin:'source'}],()=>calls++);document.body.append(view.root);view.selectDraft('alpha');const before=calls;const search=view.root.querySelector('input');search.value='missing';search.dispatchEvent(new Event('input'));assert(calls===before,'filtering must not reset editor');assert(tr('ko','Apply capital')!=='Apply capital','new Korean labels present');
  document.body.innerHTML='<header><strong>Studio</strong><span class="tag"></span><button id="v-export"></button><button id="v-back"></button><button id="v-undo"></button><button id="v-redo"></button><button id="v-sidebar"></button><select id="v-renderer"></select><select id="v-language"></select><select id="v-mode"></select><select id="v-metric"></select><form id="v-find"></form><details class="v-layer-menu"><div class="v-layer-panel"></div></details><button id="v-sources"></button><button data-studio-domain="countries">Countries</button></header><div class="vanilla-layout"><main></main></div><dialog data-studio-domain="countries"><input value="keep"></dialog>';
  const d=document.querySelector('dialog');const nav=document.querySelector('button[data-studio-domain]');nav.addEventListener('click',()=>d.show());const shell=mountStudioShell(label);let mutations=0;const guarded=guardStudioOptions('countries',{apply:()=>mutations++});nav.click();assert(d.open,'domain should open');guarded.apply();assert(mutations===1,'active edit allowed');document.querySelector('#studio-work-map').click();assert(d.open&&d.querySelector('input').value==='keep','inactive tab retains input');let blocked=false;try{guarded.apply();}catch{blocked=true;}assert(blocked,'inactive mutation blocked');nav.click();shell.invalidate(true);assert(d.hidden,'stale editor hidden');blocked=false;try{guarded.apply();}catch{blocked=true;}assert(blocked,'stale mutation blocked');
 });assert.deepEqual(errors,[]);console.log('Studio browser smoke passed');
}finally{await browser?.close();server.kill();}
