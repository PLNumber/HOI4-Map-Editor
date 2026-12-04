import {validIconBytes,IDEOLOGY_ICON_SIZE} from './ideology-icons.ts';
export const TRAIT_ICON_SIZE=IDEOLOGY_ICON_SIZE;
export const TRAIT_ICON_GFX='interface/zz_editor_unit_trait_icons.gfx';
export function traitIconSprite(id:string):string{if(!/^[a-z][a-z0-9_]{0,63}$/.test(id))throw Error('Invalid unit trait icon identity');return 'GFX_trait_'+id;}
export function traitIconPath(id:string):string{traitIconSprite(id);return 'gfx/interface/traits/editor_'+id+'.tga';}
export function validateTraitIcon(id:string,bytes:readonly number[]):void{traitIconSprite(id);if(!Array.isArray(bytes)||!validIconBytes(bytes))throw Error('Invalid unit trait icon data');}
export function unitTraitIconGfx(drafts:readonly {id:string;icon?:number[]}[]):string{
 const seen=new Set<string>();let text='spriteTypes = {\n';
 for(const d of drafts){if(d.icon===undefined)continue;validateTraitIcon(d.id,d.icon);const sprite=traitIconSprite(d.id);if(seen.has(sprite))throw Error('Duplicate unit trait sprite');seen.add(sprite);text+=' spriteType = {\n  name = "'+sprite+'"\n  texturefile = "'+traitIconPath(d.id)+'"\n  legacy_lazy_load = no\n }\n';}
 return text+'}\n';
}
