// Only existing literal sprite references. Preserve the idea picture naming convention.
export function contentSprite(kind:'focus'|'idea',value:string):string{
 if(value.length>124||! /^[A-Za-z0-9_]+$/.test(value))throw Error('Unsupported literal sprite reference');
 if(value.startsWith('GFX_')){if(value.length===4)throw Error('Invalid sprite name');return value;}
 if(kind==='idea'&&value.length<=115)return 'GFX_idea_'+value;
 throw Error('Focus icon requires a GFX sprite reference');
}
export function validateContentSpriteChange(kind:'focus'|'idea',before:string,after:string){
 contentSprite(kind,before);const sprite=contentSprite(kind,after);
 if(kind==='idea'&&before.startsWith('GFX_')!==after.startsWith('GFX_'))throw Error('Preserve idea picture reference convention');
 return sprite;
}
