// Bounded country-scope advisor conditions and character-scope lifecycle effects.
export type AdvisorRules={allowed?:boolean;visible:string[];available:string[];aiFactor?:string;onAdd?:string[];onRemove?:string[]};
const condition=/^(always (?:yes|no)|(?:has_country_flag|has_global_flag|not_country_flag|not_global_flag|has_completed_focus|not_completed_focus) [A-Za-z][A-Za-z0-9_]{0,127})$/;
const effect=/^(?:set|clr)_(?:character|country|global)_flag [A-Za-z][A-Za-z0-9_]{0,127}$/;
const factor=/^(?:0|[1-9][0-9]{0,3})(?:\.[0-9]{1,3})?$/;
export function conditionGroup(row:string):string[]{
 if(typeof row!=='string'||row.length>4096)throw Error('Invalid advisor condition');
 const group=row.startsWith('any: ')?row.slice(5).split(' | '):[row];
 if((row.startsWith('any: ')&&(group.length<2||group.length>8))||group.some(x=>!condition.test(x))||new Set(group).size!==group.length)throw Error('Invalid or duplicate advisor condition');
 return group;
}
export function validateVisibility(rows:readonly string[]|undefined):void{
 if(rows===undefined)return;if(!Array.isArray(rows)||rows.length>24||new Set(rows).size!==rows.length)throw Error('Invalid or duplicate visibility condition');for(const row of rows)conditionGroup(row);
}
export function visibilityText(rows:readonly string[]|undefined,owner=false):string{
 validateVisibility(rows);if(!rows?.length)return '';
 return '   visible = {\n'+(owner?'    owner = {\n'+rows.map(x=>'     '+groupText(x)+'\n').join('')+'    }\n':rows.map(x=>'    '+groupText(x)+'\n').join(''))+'   }\n';
}
export function conditionFocusIds(rows:readonly string[]|undefined):string[]{
 validateVisibility(rows);return (rows??[]).flatMap(row=>conditionGroup(row).flatMap(leaf=>{const [key,id]=leaf.split(' ');return key==='has_completed_focus'||key==='not_completed_focus'?[id]:[];}));
}
export function validateAdvisorRules(d:AdvisorRules|undefined):void{
 if(d===undefined)return;
 if(!d||Object.keys(d).some(k=>!['allowed','visible','available','aiFactor','onAdd','onRemove'].includes(k))||d.allowed!==undefined&&typeof d.allowed!=='boolean'||d.aiFactor!==undefined&&(typeof d.aiFactor!=='string'||!factor.test(d.aiFactor)))throw Error('Invalid advisor rules');
 for(const rows of [d.visible,d.available]){
  if(!Array.isArray(rows)||rows.length>24||new Set(rows).size!==rows.length)throw Error('Invalid or duplicate advisor condition');
  for(const row of rows)conditionGroup(row);
 }
 for(const rows of [d.onAdd,d.onRemove]){
  if(rows===undefined)continue;
  if(!Array.isArray(rows)||rows.length>24||rows.some(x=>typeof x!=='string'||!effect.test(x)))throw Error('Invalid advisor lifecycle effect');
 }
}
export function cloneAdvisorRules(d:AdvisorRules|undefined):AdvisorRules|undefined{return d?{...d,visible:[...d.visible],available:[...d.available],onAdd:d.onAdd?.slice(),onRemove:d.onRemove?.slice()}:undefined;}
function conditionText(row:string):string{
 const [key,value]=row.split(' ');
 if(key==='not_completed_focus')return 'NOT = { has_completed_focus = '+value+' }';
 if(key==='not_country_flag'||key==='not_global_flag')return 'NOT = { has_'+key.slice(4)+' = '+value+' }';
 return key+' = '+value;
}
export function groupText(row:string):string{
 const group=conditionGroup(row);
 return group.length===1?conditionText(group[0]):'OR = { '+group.map(conditionText).join(' ')+' }';
}
function effectText(row:string):string{
 const [key,value]=row.split(' ');
 const script=key+' = '+value;
 return key.endsWith('_country_flag')?'owner = { '+script+' }':script;
}
export function advisorRulesText(d:AdvisorRules|undefined):string{
 validateAdvisorRules(d);if(!d)return '';
 return (d.allowed!==undefined?'   allowed = { always = '+(d.allowed?'yes':'no')+' }\n':'')+
  (d.visible.length?'   visible = {\n'+d.visible.map(x=>'    '+groupText(x)+'\n').join('')+'   }\n':'')+
  (d.available.length?'   available = {\n'+d.available.map(x=>'    '+groupText(x)+'\n').join('')+'   }\n':'')+
  (d.aiFactor!==undefined?'   ai_will_do = { factor = '+d.aiFactor+' }\n':'')+
  (d.onAdd?.length?'   on_add = {\n'+d.onAdd.map(x=>'    '+effectText(x)+'\n').join('')+'   }\n':'')+
  (d.onRemove?.length?'   on_remove = {\n'+d.onRemove.map(x=>'    '+effectText(x)+'\n').join('')+'   }\n':'');
}
