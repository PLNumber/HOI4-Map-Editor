// Explicit triggered-only runtime events; never executed by the editor.
export type CharacterRuntime={kind:'transfer'|'recipient'|'civil_war';from:string;target:string;size?:number};
const tag=(v:string)=>/^[A-Z][A-Z0-9]{2}$/.test(v)&&!/^D\d{2}$/.test(v);
const token=(v:string)=>/^[A-Za-z0-9_]{1,128}$/.test(v);
export function validateCharacterRuntime(id:string,r:CharacterRuntime|undefined,countries?:readonly string[],groups?:readonly string[]):void{
 if(r===undefined)return;
 if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(id)||!tag(r.from)||countries&&!countries.includes(r.from))throw Error('Invalid runtime character or origin country');
 if(r.kind==='transfer'){if(!tag(r.target)||r.target===r.from||countries&&!countries.includes(r.target)||r.size!==undefined)throw Error('Invalid nationality target');}
 else if(r.kind==='recipient'){if(r.target!==''||r.size!==undefined)throw Error('Recipient must be the event country');}
 else if(r.kind==='civil_war'){if(!token(r.target)||groups&&!groups.includes(r.target)||typeof r.size!=='number'||!Number.isInteger(r.size)||r.size<1||r.size>99)throw Error('Invalid civil war ideology or size');}
 else throw Error('Unsupported character runtime event');
}
export function characterRuntimeEventId(id:string):string{if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(id))throw Error('Invalid runtime event identity');return 'editor_char_'+id.toLowerCase()+'.1';}
export function characterRuntimeEvent(id:string,r:CharacterRuntime):string{
 validateCharacterRuntime(id,r);
 const event=characterRuntimeEventId(id),namespace=event.slice(0,-2);
 const condition='has_character = '+id+(r.kind==='civil_war'?' has_civil_war = no':' '+(r.kind==='recipient'?'ROOT':r.target)+' = { exists = yes }');
 const body=r.kind==='civil_war'?'start_civil_war = { ideology = '+r.target+' size = 0.'+String(r.size).padStart(2,'0')+' keep_all_characters = yes PREV = { '+id+' = { set_nationality = PREV.PREV } } }':'set_nationality = { target_country = '+(r.kind==='recipient'?'ROOT':r.target)+' character = '+id+' }';
 return 'add_namespace = '+namespace+'\ncountry_event = {\n id = '+event+'\n hidden = yes\n is_triggered_only = yes\n immediate = {\n  '+r.from+' = {\n   if = { limit = { '+condition+' }\n    '+body+'\n   }\n  }\n }\n}\n';
}
export function validateRuntimeInitialAssignments(drafts:readonly {id:string;runtime?:CharacterRuntime}[],references:readonly {tag:string;changes:readonly {kind:string;key:string;enabled:boolean}[]}[]):void{
 for(const d of drafts){if(!d.runtime)continue;const origins=references.flatMap(r=>r.changes.filter(c=>c.kind==='recruit_character'&&c.key===d.id&&c.enabled).map(()=>r.tag));if(origins.length!==1||origins[0]!==d.runtime.from)throw Error('Runtime event requires initial recruitment by '+d.runtime.from+': '+d.id);}
}
