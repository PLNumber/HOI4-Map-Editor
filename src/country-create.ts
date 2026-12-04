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
