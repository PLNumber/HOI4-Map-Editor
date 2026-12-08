import type {GfxDraft} from './gfx-draft.ts';
import type {ContentDraft} from './content-draft.ts';
import {contentSprite} from './content-icon.ts';
export function contentSpriteReferences(drafts:readonly ContentDraft[]){
 return new Set(drafts.flatMap(d=>d.changes.flatMap(c=>c.kind==='focus'&&c.field==='icon'||c.kind==='idea'&&c.field==='picture'?[contentSprite(c.kind,c.value)]:[])));
}
export function assertGfxRemovable(drafts:readonly ContentDraft[],name:string){
 if(contentSpriteReferences(drafts).has(name))throw Error('Sprite is used by project content; restore the reference first');
}
export function stagedSpriteOptions(drafts:readonly GfxDraft[],kind:'focus'|'idea',current:string){
 return drafts.filter(d=>!d.replacement).flatMap(d=>kind==='idea'&&!current.startsWith('GFX_')?(d.name.startsWith('GFX_idea_')?[{name:d.name,value:d.name.slice(9)}]:[]):[{name:d.name,value:d.name}]);
}
