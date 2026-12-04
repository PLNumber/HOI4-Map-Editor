import type {ContentRegistry} from './content-registry.ts';
export const IDEOLOGY_ICON_SIZE=64;
export type IdeologyIconTarget={domain:'ideology'|'ideology_type';id:string};
export type IdeologyIconDraft=IdeologyIconTarget&{bytes:number[]};
export function ideologySpriteName(t:IdeologyIconTarget):string{
 if(!/^[a-z][a-z0-9_]{0,63}$/.test(t.id)||!['ideology','ideology_type'].includes(t.domain))throw Error('Invalid icon target');
 return 'GFX_ideology_'+t.id+(t.domain==='ideology'?'_group':'');
}
export function validIconBytes(b:readonly number[]):boolean{
 const n=IDEOLOGY_ICON_SIZE;return b.length===18+n*n*4&&b.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&b.slice(0,18).every((x,i)=>x===(i===2?2:i===12||i===14?n:i===16?32:i===17?8:0));
}
export function validateIdeologyIcons(registry:ContentRegistry,icons:readonly IdeologyIconDraft[]):void{
 if(icons.length>200)throw Error('Too many ideology icons');const seen=new Set<string>();
 for(const icon of icons){const name=ideologySpriteName(icon);if(registry.resolve(icon.domain,icon.id)?.origin!=='draft'||!validIconBytes(icon.bytes)||seen.has(name))throw Error('Invalid, referenced or colliding ideology icon: '+name);seen.add(name);}
}
export function stageIdeologyIcon(registry:ContentRegistry,before:readonly IdeologyIconDraft[],target:IdeologyIconTarget,bytes:number[]|null):IdeologyIconDraft[]{
 ideologySpriteName(target);const next=before.filter(e=>e.id!==target.id||e.domain!==target.domain);if(bytes!==null)next.push({...target,bytes:bytes.slice()});validateIdeologyIcons(registry,next);return next;
}
