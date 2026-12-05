// Bounded country-scope advisor conditions, not a general Clausewitz evaluator.
export type AdvisorRules={allowed?:boolean;visible:string[];available:string[];aiFactor?:string};
const condition=/^(always (?:yes|no)|(?:has_country_flag|has_global_flag|not_country_flag|not_global_flag) [A-Za-z][A-Za-z0-9_]{0,127})$/;
const factor=/^(?:0|[1-9][0-9]{0,3})(?:\.[0-9]{1,3})?$/;
export function validateAdvisorRules(d:AdvisorRules|undefined):void{
 if(d===undefined)return;
 if(!d||Object.keys(d).some(k=>!['allowed','visible','available','aiFactor'].includes(k))||d.allowed!==undefined&&typeof d.allowed!=='boolean'||d.aiFactor!==undefined&&(typeof d.aiFactor!=='string'||!factor.test(d.aiFactor)))throw Error('Invalid advisor rules');
 for(const rows of [d.visible,d.available]){
  if(!Array.isArray(rows)||rows.length>24||rows.some(x=>typeof x!=='string'||!condition.test(x))||new Set(rows).size!==rows.length)throw Error('Invalid or duplicate advisor condition');
 }
}
export function cloneAdvisorRules(d:AdvisorRules|undefined):AdvisorRules|undefined{return d?{...d,visible:[...d.visible],available:[...d.available]}:undefined;}
function conditionText(row:string):string{
 const [key,value]=row.split(' ');
 if(key==='not_country_flag'||key==='not_global_flag')return 'NOT = { has_'+key.slice(4)+' = '+value+' }';
 return key+' = '+value;
}
export function advisorRulesText(d:AdvisorRules|undefined):string{
 validateAdvisorRules(d);if(!d)return '';
 return (d.allowed!==undefined?'   allowed = { always = '+(d.allowed?'yes':'no')+' }\n':'')+
  (d.visible.length?'   visible = {\n'+d.visible.map(x=>'    '+conditionText(x)+'\n').join('')+'   }\n':'')+
  (d.available.length?'   available = {\n'+d.available.map(x=>'    '+conditionText(x)+'\n').join('')+'   }\n':'')+
  (d.aiFactor!==undefined?'   ai_will_do = { factor = '+d.aiFactor+' }\n':'');
}
