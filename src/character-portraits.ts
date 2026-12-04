export const PORTRAIT_CATEGORIES=['civilian','army','navy'] as const;
export const PORTRAIT_SIZES=['large','small'] as const;
export type PortraitCategory=typeof PORTRAIT_CATEGORIES[number];
export type PortraitSize=typeof PORTRAIT_SIZES[number];
export type CharacterPortrait={category:PortraitCategory;size:PortraitSize;bytes:number[]};
export function portraitDimensions(size:PortraitSize){return size==='large'?{width:156,height:210}:{width:65,height:67};}
export function portraitPath(id:string,category:PortraitCategory,size:PortraitSize):string{
 if(!/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id)||!PORTRAIT_CATEGORIES.includes(category)||!PORTRAIT_SIZES.includes(size))throw Error('Invalid portrait identity');
 return 'gfx/leaders/editor_characters/'+id.toLowerCase()+'_'+category+'_'+size+'.tga';
}
export function validateCharacterPortraits(id:string,portraits:readonly CharacterPortrait[]):void{
 if(!Array.isArray(portraits)||portraits.length>6)throw Error('Invalid portrait count');const seen=new Set<string>();
 for(const p of portraits){const path=portraitPath(id,p.category,p.size);const {width,height}=portraitDimensions(p.size),b=p.bytes;
  if(seen.has(path)||!Array.isArray(b)||b.length!==18+width*height*4||b.some(n=>!Number.isInteger(n)||n<0||n>255)||b[2]!==2||b[12]!==width||b[13]!==0||b[14]!==height||b[15]!==0||b[16]!==32||b[17]!==8||b.slice(0,18).some((n,i)=>![2,12,13,14,15,16,17].includes(i)&&n!==0))throw Error('Invalid or duplicate portrait');seen.add(path);
 }
}
export function characterPortraitText(id:string,portraits:readonly CharacterPortrait[]):string{
 validateCharacterPortraits(id,portraits);if(!portraits.length)return '';
 return '  portraits = {\n'+PORTRAIT_CATEGORIES.map(category=>{const slots=PORTRAIT_SIZES.filter(size=>portraits.some(p=>p.category===category&&p.size===size));return slots.length?'   '+category+' = {\n'+slots.map(size=>'    '+size+' = "'+portraitPath(id,category,size)+'"\n').join('')+'   }\n':'';}).join('')+'  }\n';
}
