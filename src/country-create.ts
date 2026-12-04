export type CountrySettings={researchSlots:number;convoys:number;stability:number;warSupport:number;elections:boolean;electionFrequency:number};
export const DEFAULT_COUNTRY_SETTINGS:CountrySettings={researchSlots:2,convoys:0,stability:0.5,warSupport:0.5,elections:false,electionFrequency:48};
export type CountryCreate={tag:string;name:string;adjective:string;color:string;capital:number;template:string;ideology:string;stateIds?:number[];settings?:CountrySettings};
export type CreationState={id:number;owner:string|null;lossy:boolean};
export const validCreationName=(s:string)=>s===s.trim()&&[...s].length>0&&[...s].length<=100&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(s);
export function validateCountryCreate(input:CountryCreate,tags:readonly string[],state:CreationState|undefined):CountryCreate{
 if(!/^[A-Z]{3}$/.test(input.tag)||tags.some(t=>t.toUpperCase()===input.tag))throw Error('Choose an unused three-letter uppercase tag');
 if(!validCreationName(input.name)||!validCreationName(input.adjective))throw Error('Use plain nonempty name and adjective');
 if(!/^#[0-9a-fA-F]{6}$/.test(input.color))throw Error('Invalid RGB color');
 if(!Number.isSafeInteger(input.capital)||input.capital<=0||state?.id!==input.capital||state.lossy||!state.owner||!tags.includes(state.owner))throw Error('Choose an existing owned, lossless state');
 if(!/^[A-Z0-9]{3}$/.test(input.template)||!tags.includes(input.template)||!/^[A-Za-z0-9_]{1,128}$/.test(input.ideology))throw Error('Choose a resolved template and ideology identifier');
 if(input.stateIds)validateTerritoryIds(input.capital,input.stateIds);
 if(input.settings)validateCountrySettings(input.settings);
 return {...input,color:input.color.toLowerCase()};
}
export function validateTerritoryIds(capital:number,ids:readonly number[]):number[]{
 if(!Number.isSafeInteger(capital)||capital<=0||!ids.length||ids.length>100||!ids.includes(capital)||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<=0||id>2147483647))throw Error('Choose 1–100 unique states including the capital');
 return [...ids].sort((a,b)=>a-b);
}
export function validateCountrySettings(s:CountrySettings):CountrySettings{
 const int=(v:number,max:number,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const ratio=(v:number)=>Number.isFinite(v)&&v>=0&&v<=1;
 if(!int(s.researchSlots,100)||!int(s.convoys,2147483647)||!ratio(s.stability)||!ratio(s.warSupport)||typeof s.elections!=='boolean'||!int(s.electionFrequency,1200,1))throw Error('Invalid initial country settings');
 return {...s};
}
export type CreationTransfer={id:number;stateSource:string;stateOriginal:string;owner:string};
export type CountryCreateRequest=CountryCreate&{stateSource:string;stateOriginal:string;owner:string;additionalStates?:CreationTransfer[]};
export function creationTransfers(r:CountryCreateRequest):CreationTransfer[]{
 const states=[{id:r.capital,stateSource:r.stateSource,stateOriginal:r.stateOriginal,owner:r.owner},...(r.additionalStates??[])];
 const ids=validateTerritoryIds(r.capital,states.map(s=>s.id));
 if(r.stateIds&&validateTerritoryIds(r.capital,r.stateIds).join(',')!==ids.join(','))throw Error('Territory list differs from transfer sources');
 if(new Set(states.map(s=>s.stateSource.toLowerCase())).size!==states.length||states.some(s=>!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(s.stateSource)||!s.stateOriginal||!/^[A-Z0-9]{3}$/.test(s.owner)))throw Error('Invalid or duplicate creation sources');
 return states.map(s=>({...s}));
}
export type CountryCreatePlan={request:CountryCreateRequest;texts:Record<string,string>};
export function creationPaths(r:CountryCreateRequest){return {tagPath:'common/country_tags/zz_editor_'+r.tag+'.txt',definition:'common/countries/Editor_'+r.tag+'.txt',history:'history/countries/'+r.tag+' - Editor.txt',localisation:'localisation/english/editor_'+r.tag+'_l_english.yml'};}
export function validateCreationTexts(request:CountryCreateRequest,texts:unknown):CountryCreatePlan{
 if(!/^[A-Z]{3}$/.test(request.tag)||!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(request.stateSource)||!request.stateOriginal)throw Error('Invalid creation source');
 const transfers=creationTransfers(request);if(request.settings)validateCountrySettings(request.settings);
 const expected=[...Object.values(creationPaths(request)),...transfers.map(s=>s.stateSource)];
 if(!texts||typeof texts!=='object'||Array.isArray(texts)||Object.keys(texts).length!==expected.length)throw Error('Incomplete country creation plan');
 const records=texts as Record<string,unknown>,copy:Record<string,string>={};
 for(const path of expected){const raw=records[path];if(!Object.hasOwn(records,path)||typeof raw!=='string'||!raw.length||raw.length>16*1024*1024)throw Error('Invalid planned file: '+path);copy[path]=raw;}
 if(transfers.some(s=>copy[s.stateSource]===s.stateOriginal))throw Error('State transfer missing');
 return {request:{...request,...(request.stateIds?{stateIds:[...request.stateIds]}:{}),...(request.additionalStates?{additionalStates:request.additionalStates.map(s=>({...s}))}:{}),...(request.settings?{settings:{...request.settings}}:{})},texts:copy};
}
