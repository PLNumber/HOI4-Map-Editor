import type {ContentRegistry} from './content-registry.ts';
export const IDEOLOGY_ICON_SIZE=64;
export type IdeologyIconBinding={path:string;texture:string;digest:string};
export type IdeologyIconTarget={domain:'ideology'|'ideology_type';id:string;tag?:string;binding?:IdeologyIconBinding};
export type IdeologyIconDraft=IdeologyIconTarget&{bytes:number[]};
export function ideologySpriteName(t:IdeologyIconTarget):string{
 if(!/^[a-z][a-z0-9_]{0,63}$/.test(t.id)||!['ideology','ideology_type'].includes(t.domain))throw Error('Invalid icon target');
 if(t.tag!==undefined&&(!/^[A-Z][A-Z0-9]{2}$/.test(t.tag)||/^D\d{2}$/.test(t.tag)||t.binding))throw Error('Invalid country icon target');
 return 'GFX_ideology_'+(t.tag?t.tag+'_':'')+t.id+(t.domain==='ideology'?'_group':'');
}
export function validIconBytes(b:readonly number[]):boolean{
 const n=IDEOLOGY_ICON_SIZE;return b.length===18+n*n*4&&b.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&b.slice(0,18).every((x,i)=>x===(i===2?2:i===12||i===14?n:i===16?32:i===17?8:0));
}
export function validateIdeologyIcons(registry:ContentRegistry,icons:readonly IdeologyIconDraft[],countries:readonly string[]=[]):void{
 if(icons.length>200)throw Error('Too many ideology icons');const seen=new Set<string>();
 for(const icon of icons){const name=ideologySpriteName(icon);const origin=registry.resolve(icon.domain,icon.id)?.origin;const b=icon.binding;if((icon.tag?(!origin||!countries.includes(icon.tag)):origin!==(b?'source':'draft'))||(b&&(!/^interface\/(?:[^/\\:\x00-\x1f]+\/)*[^/\\:\x00-\x1f]+\.gfx$/i.test(b.path)||b.path.split('/').some(p=>p==='.'||p==='..')||!/^gfx\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+\.(dds|png|tga)$/i.test(b.texture)||b.texture.split('/').some(p=>p==='.'||p==='..')||!/^[0-9a-f]{64}$/.test(b.digest)))||!validIconBytes(icon.bytes)||seen.has(name))throw Error('Invalid, referenced or colliding ideology icon: '+name);seen.add(name);}
}
export function stageIdeologyIcon(registry:ContentRegistry,before:readonly IdeologyIconDraft[],target:IdeologyIconTarget,bytes:number[]|null,countries:readonly string[]=[]):IdeologyIconDraft[]{
 ideologySpriteName(target);const next=before.filter(e=>e.id!==target.id||e.domain!==target.domain||e.tag!==target.tag);if(bytes!==null){const previous=before.find(e=>e.id===target.id&&e.domain===target.domain&&e.tag===target.tag);if(previous&&JSON.stringify(previous.binding)!==JSON.stringify(target.binding))throw Error('Stale ideology sprite source');next.push({...target,binding:target.binding?{...target.binding}:undefined,bytes:bytes.slice()});}validateIdeologyIcons(registry,next,countries);return next;
}

export type IdeologyIconChange={target:IdeologyIconTarget;bytes:number[]|null};
// Compose a batch in memory, then validate the final result before any journal mutation.
export function stageIdeologyIconBatch(registry:ContentRegistry,before:readonly IdeologyIconDraft[],changes:readonly IdeologyIconChange[],countries:readonly string[]=[]):IdeologyIconDraft[]{
 if(!changes.length||changes.length>50)throw Error('Invalid icon batch size');
 const seen=new Set<string>();let next=[...before];
 for(const {target,bytes} of changes){
  const name=ideologySpriteName(target).toLowerCase();
  if(seen.has(name))throw Error('Duplicate icon batch target: '+name);seen.add(name);
  next=stageIdeologyIcon(registry,next,target,bytes,countries);
 }
 return next;
}
