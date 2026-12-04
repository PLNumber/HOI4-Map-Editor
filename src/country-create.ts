export type CountryCreate={tag:string;name:string;adjective:string;color:string;capital:number;template:string;ideology:string};
export type CreationState={id:number;owner:string|null;lossy:boolean};
export const validCreationName=(s:string)=>s===s.trim()&&[...s].length>0&&[...s].length<=100&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(s);
export function validateCountryCreate(input:CountryCreate,tags:readonly string[],state:CreationState|undefined):CountryCreate{
 if(!/^[A-Z]{3}$/.test(input.tag)||tags.some(t=>t.toUpperCase()===input.tag))throw Error('Choose an unused three-letter uppercase tag');
 if(!validCreationName(input.name)||!validCreationName(input.adjective))throw Error('Use plain nonempty name and adjective');
 if(!/^#[0-9a-fA-F]{6}$/.test(input.color))throw Error('Invalid RGB color');
 if(!Number.isSafeInteger(input.capital)||input.capital<=0||state?.id!==input.capital||state.lossy||!state.owner||!tags.includes(state.owner))throw Error('Choose an existing owned, lossless state');
 if(!/^[A-Z0-9]{3}$/.test(input.template)||!tags.includes(input.template)||!/^[A-Za-z0-9_]{1,128}$/.test(input.ideology))throw Error('Choose a resolved template and ideology identifier');
 return {...input,color:input.color.toLowerCase()};
}
export type CountryCreateRequest=CountryCreate&{stateSource:string;stateOriginal:string;owner:string};
export type CountryCreatePlan={request:CountryCreateRequest;texts:Record<string,string>};
export function creationPaths(r:CountryCreateRequest){return {tagPath:'common/country_tags/zz_editor_'+r.tag+'.txt',definition:'common/countries/Editor_'+r.tag+'.txt',history:'history/countries/'+r.tag+' - Editor.txt',localisation:'localisation/english/editor_'+r.tag+'_l_english.yml'};}
export function validateCreationTexts(request:CountryCreateRequest,texts:unknown):CountryCreatePlan{
 if(!/^[A-Z]{3}$/.test(request.tag)||!/^history\/states\/[^/\\:\u0000]+\.txt$/.test(request.stateSource)||!request.stateOriginal)throw Error('Invalid creation source');
 const expected=[...Object.values(creationPaths(request)),request.stateSource];
 if(!texts||typeof texts!=='object'||Array.isArray(texts)||Object.keys(texts).length!==expected.length)throw Error('Incomplete country creation plan');
 const records=texts as Record<string,unknown>,copy:Record<string,string>={};
 for(const path of expected){const raw=records[path];if(!Object.hasOwn(records,path)||typeof raw!=='string'||!raw.length||raw.length>16*1024*1024)throw Error('Invalid planned file: '+path);copy[path]=raw;}
 if(copy[request.stateSource]===request.stateOriginal)throw Error('State transfer missing');
 return {request:{...request},texts:copy};
}
