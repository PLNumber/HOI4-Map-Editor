// New standalone records only. No source deletion or effective load-order claim.
import {parseScript} from './script-document.ts';
import type {SharedScriptRecord} from './shared-script-catalog.ts';
export type NewSharedDomain='scripted_effects'|'scripted_triggers'|'dynamic_modifiers';
export type NewSharedRequest={domain:NewSharedDomain;id:string;raw:string};
export function newSharedRequest(domain:string,id:string,raw:string,records:readonly SharedScriptRecord[],complete:boolean):NewSharedRequest{
 if(!complete)throw Error('Complete loose source catalog required');
 if(domain!=='scripted_effects'&&domain!=='scripted_triggers'&&domain!=='dynamic_modifiers')throw Error('Unsupported new script domain');
 if(!/^[A-Za-z_][A-Za-z0-9_]{0,95}$/.test(id))throw Error('Invalid new script ID');
 if(records.some(r=>r.id.toLowerCase()===id.toLowerCase()))throw Error('Existing script ID candidate');
 if(raw.length>1024*1024)throw Error('New script exceeds preview limit');
 const nodes=parseScript(raw),n=nodes[0];
 if(nodes.length!==1||n.key!==id||n.operator!=='='||!n.children||raw[n.valueStart]!=='{'||n.start!==0||n.end!==raw.length)throw Error('Expected exactly one named block');
 return {domain,id,raw};
}
export function newSharedPath(request:NewSharedRequest):string{
 return 'common/'+request.domain+'/hoi4_editor_'+request.id+'.txt';
}
