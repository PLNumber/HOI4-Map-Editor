// Imported textures are canonical uncompressed 32-bit TGA; source files never change.
export type ImportedSpriteKind='generic'|'idea';
export function importedSpriteIdentity(id:string,kind:ImportedSpriteKind='generic'){if(kind!=='generic'&&kind!=='idea')throw Error('Invalid imported sprite kind');if(!/^[a-z][a-z0-9_]{0,63}$/.test(id))throw Error('Invalid imported sprite ID');return kind==='idea'?{name:'GFX_idea_editor_import_'+id,texture:'gfx/hoi4_editor_idea_import_'+id+'.tga'}:{name:'GFX_editor_import_'+id,texture:'gfx/hoi4_editor_import_'+id+'.tga'};}
export function importedTextureDimensions(bytes:readonly number[]){
 if(!Array.isArray(bytes)||bytes.length<22||bytes.length>18+256*256*4||bytes.some(b=>!Number.isInteger(b)||b<0||b>255))throw Error('Invalid imported texture bytes');
 const width=bytes[12]+256*bytes[13],height=bytes[14]+256*bytes[15];
 if(width<1||height<1||width>256||height>256||bytes.length!==18+width*height*4||bytes.slice(0,18).some((b,i)=>![12,13,14,15].includes(i)&&b!==(i===2?2:i===16?32:i===17?8:0)))throw Error('Invalid imported TGA header or dimensions');
 return {width,height};
}
export function importedGfxRequest(id:string,bytes:readonly number[],kind:ImportedSpriteKind='generic'){
 const {name,texture}=importedSpriteIdentity(id,kind);importedTextureDimensions(bytes);
 const expected='spriteTypes = {\n\tspriteType = {\n\t\tname = "'+name+'"\n\t\ttexturefile = "'+texture+'"\n\t}\n}\n';
 return {name,texture,expected,imported:[...bytes]};
}
export function verifyImportedGfx(request:{name:string;texture:string;expected:string;imported?:number[];replacement?:unknown}){
 if(request.imported===undefined)return;
 const kind=request.name.startsWith('GFX_idea_editor_import_')?'idea':'generic';const prefix=kind==='idea'?'GFX_idea_editor_import_':'GFX_editor_import_';
 if(request.replacement!==undefined||!request.name.startsWith(prefix))throw Error('Imported textures require a new dedicated sprite');
 const expected=importedGfxRequest(request.name.slice(prefix.length),request.imported,kind);
 if(request.texture!==expected.texture||request.expected!==expected.expected)throw Error('Imported GFX identity or preview mismatch');
}
