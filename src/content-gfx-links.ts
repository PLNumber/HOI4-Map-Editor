import type {GfxDraft} from './gfx-draft.ts';
import {isFocusInsertion,patchContent,type ContentDraft} from './content-draft.ts';
import {structuralFocusIcon} from './focus-structure-preview.ts';
import {contentSprite} from './content-icon.ts';
export function contentSpriteReferences(drafts:readonly ContentDraft[]){
 const refs=new Set<string>();
 for(const d of drafts){let raw=d.original;for(const c of d.changes){
  if(c.kind==='focus'&&c.field==='icon'||c.kind==='idea'&&c.field==='picture')refs.add(contentSprite(c.kind,c.value));
  raw=patchContent(raw,c);
  if(isFocusInsertion(c))refs.add(structuralFocusIcon(raw,c.container,c.id));
 }}
 return refs;
}
export function assertGfxRemovable(drafts:readonly ContentDraft[],name:string){
 if(contentSpriteReferences(drafts).has(name))throw Error('Sprite is used by project content; restore the reference first');
}
export function stagedSpriteOptions(drafts:readonly GfxDraft[],kind:'focus'|'idea',current:string){
 return drafts.filter(d=>!d.replacement).flatMap(d=>kind==='idea'&&!current.startsWith('GFX_')?(d.name.startsWith('GFX_idea_')?[{name:d.name,value:d.name.slice(9)}]:[]):[{name:d.name,value:d.name}]);
}
