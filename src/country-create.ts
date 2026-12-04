import {popularityEntries,validPopularity,validElectionDate} from './country-popularity.ts';
import {validNewCountryTag} from './country-tag-policy.ts';
export type CountrySettings={researchSlots:number;convoys:number;stability:number;warSupport:number;elections:boolean;electionFrequency:number};
export const DEFAULT_COUNTRY_SETTINGS:CountrySettings={researchSlots:2,convoys:0,stability:0.5,warSupport:0.5,elections:false,electionFrequency:48};
export type CreationCultures={graphicalCulture:string;graphicalCulture2d:string};
export type CountryCreate={tag:string;name:string;adjective:string;color:string;capital:number;dormant?:boolean;template:string;cultures?:CreationCultures;ideology:string;popularity?:string;lastElection?:string;stateIds?:number[];coreIds?:number[];claimIds?:number[];settings?:CountrySettings;inheritTechnologies?:boolean;inheritIdeas?:string[];flagTemplate?:CloneFlag;cloneCharacters?:string[];cloneLandOob?:LandOobClone};
export type CreationState={id:number;owner:string|null;lossy:boolean};
export const validCreationName=(s:string)=>s===s.trim()&&[...s].length>0&&[...s].length<=100&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(s);
export function validateCountryCreate(input:CountryCreate,tags:readonly string[],state:CreationState|undefined):CountryCreate{
 if(!validNewCountryTag(input.tag)||tags.some(t=>t.toUpperCase()===input.tag))throw Error('Choose an unused three-character uppercase alphanumeric tag starting with a letter; D00–D99 are reserved by editor policy');
 if(!validCreationName(input.name)||!validCreationName(input.adjective))throw Error('Use plain nonempty name and adjective');
 if(!/^#[0-9a-fA-F]{6}$/.test(input.color))throw Error('Invalid RGB color');
 if(!Number.isSafeInteger(input.capital)||input.capital<=0||state?.id!==input.capital||state.lossy||!state.owner||!tags.includes(state.owner))throw Error('Choose an existing owned, lossless state');
 validateCreationCultures(input);
 if(input.template!==''&&(!/^[A-Z0-9]{3}$/.test(input.template)||!tags.includes(input.template))||!/^[A-Za-z0-9_]{1,128}$/.test(input.ideology))throw Error('Choose a resolved template (if used) and ideology identifier');
 if(input.dormant!==undefined&&typeof input.dormant!=='boolean')throw Error('Invalid initial territory mode');
 if(input.dormant){if(input.stateIds?.length||input.cloneLandOob)throw Error('Dormant country cannot transfer territory or clone starting land OOB');}
 else if(input.stateIds)validateTerritoryIds(input.capital,input.stateIds);
 validatePoliticalIds(input.coreIds??[]);validatePoliticalIds(input.claimIds??[]);
 if(input.settings)validateCountrySettings(input.settings);
 validateCloneOptions(input);validateCreationPolitics(input);
 return {...input,color:input.color.toLowerCase()};
}
export function validateCreationPolitics(input:CountryCreate,known?:ReadonlySet<string>):void{
 if(input.popularity!==undefined){if(typeof input.popularity!=='string')throw Error('Invalid popularity allocation');const entries=popularityEntries(input.popularity);if(!validPopularity(input.popularity,known??new Set(entries.map(e=>e.key))))throw Error('Popularity must total exactly 100 percent with unique ideology IDs');}
 if(input.lastElection!==undefined&&(typeof input.lastElection!=='string'||!/^[0-9.]+$/.test(input.lastElection)||!validElectionDate(input.lastElection)))throw Error('Invalid last election date (year.month.day)');
}
export function validatePoliticalIds(ids:readonly number[]):number[]{
 if(!Array.isArray(ids)||ids.length>100||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<=0||id>2147483647))throw Error('Choose up to 100 unique positive state IDs');
 return [...ids].sort((a,b)=>a-b);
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
export type CountryCreateRequest=CountryCreate&{stateSource:string;stateOriginal:string;owner:string;additionalStates?:CreationTransfer[];politicalStates?:CreationTransfer[]};
export function creationTransfers(r:CountryCreateRequest):CreationTransfer[]{
 if(r.dormant!==undefined&&typeof r.dormant!=='boolean')throw Error('Invalid initial territory mode');
 if(r.dormant){if(!Number.isSafeInteger(r.capital)||r.capital<=0||r.capital>2147483647||r.stateIds?.length||r.additionalStates?.length||r.cloneLandOob)throw Error('Dormant country cannot transfer territory or clone starting land OOB');return [];}
 const states=[{id:r.capital,stateSource:r.stateSource,stateOriginal:r.stateOriginal,owner:r.owner},...(r.additionalStates??[])];
 const ids=validateTerritoryIds(r.capital,states.map(s=>s.id));
 if(r.stateIds&&validateTerritoryIds(r.capital,r.stateIds).join(',')!==ids.join(','))throw Error('Territory list differs from transfer sources');
 if(new Set(states.map(s=>s.stateSource.toLowerCase())).size!==states.length||states.some(s=>!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(s.stateSource)||!s.stateOriginal||!/^[A-Z0-9]{3}$/.test(s.owner)))throw Error('Invalid or duplicate creation sources');
 return states.map(s=>({...s}));
}
export function creationStateEdits(r:CountryCreateRequest):CreationTransfer[]{
 const transfers=creationTransfers(r),ids=new Set(transfers.map(s=>s.id)),cores=validatePoliticalIds(r.coreIds??[...ids]),claims=validatePoliticalIds(r.claimIds??[]),extra=new Set([...cores,...claims].filter(id=>!ids.has(id)));
 const rows=r.politicalStates??[];if(!Array.isArray(rows)||rows.length!==extra.size||rows.some(s=>!extra.delete(s.id))||extra.size)throw Error('Political state sources differ from selected core/claim IDs');
 const all=[...transfers,...rows];if(new Set(all.map(s=>s.stateSource.toLowerCase())).size!==all.length||all.some(s=>!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(s.stateSource)||!s.stateOriginal||!/^[A-Z0-9]{3}$/.test(s.owner)))throw Error('Invalid or duplicate political state sources');
 return all.map(s=>({...s}));
}
export type CountryCreatePlan={request:CountryCreateRequest;texts:Record<string,string>};
export function creationPaths(r:CountryCreateRequest){return {tagPath:'common/country_tags/zz_editor_'+r.tag+'.txt',definition:'common/countries/Editor_'+r.tag+'.txt',history:'history/countries/'+r.tag+' - Editor.txt',localisation:'localisation/english/editor_'+r.tag+'_l_english.yml'};}
export function validateCreationTexts(request:CountryCreateRequest,texts:unknown):CountryCreatePlan{
 if(!validNewCountryTag(request.tag)||!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(request.stateSource)||!request.stateOriginal)throw Error('Invalid creation source');
 const transfers=creationStateEdits(request);if(request.settings)validateCountrySettings(request.settings);
 validateCreationCultures(request);validateCloneOptions(request);validateCreationPolitics(request);
 const expected=[...Object.values(creationPaths(request)),...transfers.map(s=>s.stateSource),...(request.cloneCharacters?.length?[characterClonePath(request.tag)]:[]),...(request.cloneLandOob?[landOobClonePath(request.tag)]:[])];
 if(!texts||typeof texts!=='object'||Array.isArray(texts)||Object.keys(texts).length!==expected.length)throw Error('Incomplete country creation plan');
 const records=texts as Record<string,unknown>,copy:Record<string,string>={};
 for(const path of expected){const raw=records[path];if(!Object.prototype.hasOwnProperty.call(records,path)||typeof raw!=='string'||!raw.length||raw.length>16*1024*1024)throw Error('Invalid planned file: '+path);copy[path]=raw;}
 if(transfers.some(s=>copy[s.stateSource]===s.stateOriginal))throw Error('State transfer missing');
 return {request:{...request,...(request.cultures?{cultures:{...request.cultures}}:{}),...(request.stateIds?{stateIds:[...request.stateIds]}:{}),...(request.additionalStates?{additionalStates:request.additionalStates.map(s=>({...s}))}:{}),...(request.politicalStates?{politicalStates:request.politicalStates.map(s=>({...s}))}:{}),...(request.coreIds?{coreIds:[...request.coreIds]}:{}),...(request.claimIds?{claimIds:[...request.claimIds]}:{}),...(request.settings?{settings:{...request.settings}}:{}),...(request.inheritIdeas?{inheritIdeas:[...request.inheritIdeas]}:{}),...(request.cloneCharacters?{cloneCharacters:[...request.cloneCharacters]}:{}),...(request.cloneLandOob?{cloneLandOob:{...request.cloneLandOob}}:{}),...(request.flagTemplate?{flagTemplate:{stem:request.flagTemplate.stem,original:request.flagTemplate.original.map(b=>b.slice())}}:{})},texts:copy};
}
export const TEMPLATE_SETTING_FIELDS={researchSlots:'set_research_slots',convoys:'set_convoys',stability:'set_stability',warSupport:'set_war_support',elections:'elections_allowed',electionFrequency:'election_frequency'} as const;
export function inheritTemplateSettings(current:CountrySettings,values:Readonly<Record<string,string|null|undefined>>){
 let settings=validateCountrySettings(current);const copied:string[]=[],skipped:string[]=[];
 for(const [key,field] of Object.entries(TEMPLATE_SETTING_FIELDS)){
  const value=values[field];
  if(value==null||value.length>20||(key==='elections'?!['yes','no'].includes(value):!(/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)))){skipped.push(field);continue;}
  try{settings=validateCountrySettings({...settings,[key]:key==='elections'?value==='yes':Number(value)});copied.push(field);}catch{skipped.push(field);}
 }
 const ideology=values.ruling_party;
 const rulingParty=typeof ideology==='string'&&/^[A-Za-z0-9_]{1,128}$/.test(ideology)?ideology:undefined;
 (rulingParty?copied:skipped).push('ruling_party');
 return {settings,rulingParty,copied,skipped};
}
export type CloneFlag={stem:string;original:number[][]};
export function validateCreationCultures(input:CountryCreate):void{
 const c=input.cultures,identifier=(s:unknown)=>typeof s==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(s);
 if(input.template===''){
  if(!c||!identifier(c.graphicalCulture)||!identifier(c.graphicalCulture2d))throw Error('Choose both observed graphical cultures for independent country creation');
  if(input.inheritTechnologies||input.inheritIdeas?.length||input.cloneCharacters?.length||input.flagTemplate!==undefined||input.cloneLandOob!==undefined)throw Error('Independent countries cannot inherit template assets');
 }else if(c!==undefined)throw Error('Explicit cultures require independent country creation');
}
export function validateCloneOptions(input:CountryCreate):void{
 validateCreationCultures(input);
 if(input.inheritTechnologies!==undefined&&typeof input.inheritTechnologies!=='boolean')throw Error('Invalid technology inheritance option');
 if(input.inheritIdeas!==undefined&&(!Array.isArray(input.inheritIdeas)||input.inheritIdeas.length>200||new Set(input.inheritIdeas).size!==input.inheritIdeas.length||input.inheritIdeas.some(k=>typeof k!=='string'||!/^[A-Za-z0-9_.-]{1,128}$/.test(k))))throw Error('Invalid or duplicate idea selection');
 if(input.cloneCharacters!==undefined){
  if(!Array.isArray(input.cloneCharacters)||input.cloneCharacters.length>100)throw Error('Invalid character selection');
  const ids=input.cloneCharacters.map(key=>characterCloneId(input.tag,key).toLowerCase());
  if(new Set(ids).size!==ids.length)throw Error('Duplicate character clone identity');
 }
 if(input.cloneLandOob!==undefined)validateLandOobClone(input.template,input.cloneLandOob);
 const flag=input.flagTemplate;if(flag===undefined)return;
 if(!flag||typeof flag.stem!=='string'||flag.stem.length>100||!(flag.stem===input.template||flag.stem.startsWith(input.template+'_')&&/^[A-Za-z0-9_]+$/.test(flag.stem))||!Array.isArray(flag.original)||flag.original.length!==3)throw Error('Invalid template flag');
 const sizes=[[82,52],[41,26],[10,7]];
 for(const [i,[w,h]] of sizes.entries()){
  const b=flag.original[i];if(!Array.isArray(b)||b.length<18||b.length>1024*1024||b.some(n=>!Number.isInteger(n)||n<0||n>255)||b[12]+256*b[13]!==w||b[14]+256*b[15]!==h||b[1]!==0||![2,10].includes(b[2])||![24,32].includes(b[16])||(b[17]&192)!==0)throw Error('Invalid template flag bytes');
 }
}
export function characterCloneId(tag:string,key:string):string{
 if(!validNewCountryTag(tag)||typeof key!=='string'||!/^[A-Za-z0-9_]{1,117}$/.test(key))throw Error('Invalid character clone identity');
 return tag+'_editor_'+key;
}
export function characterClonePath(tag:string):string{
 if(!validNewCountryTag(tag))throw Error('Invalid character clone tag');
 return 'common/characters/zz_editor_'+tag+'.txt';
}
export type LandOobClone={stem:string;destination:number|null};
export function validateLandOobClone(template:string,choice:LandOobClone):void{
 if(!/^[A-Z0-9]{3}$/.test(template)||!choice||typeof choice.stem!=='string'||!/^[A-Za-z0-9_.-]{1,128}$/.test(choice.stem)||!(choice.stem===template||choice.stem.startsWith(template+'_')))throw Error('Choose an original template-tagged OOB filename');
 if(choice.destination!==null&&(!Number.isSafeInteger(choice.destination)||choice.destination<=0||choice.destination>2147483647))throw Error('Choose a positive destination province or templates only');
}
export function landOobClonePath(tag:string):string{
 if(!validNewCountryTag(tag))throw Error('Invalid OOB clone tag');
 return 'history/units/'+tag+'_editor_land.txt';
}
export function landOobCandidates(template:string,paths:readonly string[]):string[]{
 const found=new Map<string,string|null>();
 for(const path of paths){const m=path.match(/^history\/units\/([A-Za-z0-9_.-]{1,128})\.txt$/);if(!m)continue;const key=m[1].toLowerCase();found.set(key,found.has(key)?null:m[1]);}
 return [...found.values()].filter((s):s is string=>{if(s===null)return false;try{validateLandOobClone(template,{stem:s,destination:null});return true;}catch{return false;}}).sort();
}
