export const FLAG_SIZES=[{dir:'',width:82,height:52},{dir:'medium/',width:41,height:26},{dir:'small/',width:10,height:7}] as const;
export type FlagImage={width:number;height:number;rgba:Uint8ClampedArray};
export type FlagSet={tag:string;stem:string;original:number[][];modified:number[][]};
export function flagStem(tag:string,stem:string):boolean{return /^[A-Z0-9]{3}$/.test(tag)&&stem.length<=100&&(stem===tag||stem.startsWith(tag+'_')&&/^[A-Za-z0-9_]+$/.test(stem));}
export function decodeFlagTga(bytes:Uint8Array):FlagImage{
 if(bytes.length<18||bytes.length>32*1024*1024||bytes[1]!==0||![2,10].includes(bytes[2])||![24,32].includes(bytes[16])||(bytes[17]&192))throw Error('Unsupported TGA format');
 const w=bytes[12]+256*bytes[13],h=bytes[14]+256*bytes[15],stride=bytes[16]/8;
 if(!w||!h||w*h>4_194_304)throw Error('Invalid TGA dimensions');
 const rgba=new Uint8ClampedArray(w*h*4);let at=18+bytes[0],pixel=0;
 function put(b:number,g:number,r:number,a:number){if(pixel>=w*h)throw Error('TGA pixel overflow');const x=pixel%w,y=Math.floor(pixel/w),i=((bytes[17]&32?y:h-1-y)*w+(bytes[17]&16?w-1-x:x))*4;rgba.set([r,g,b,a],i);pixel++;}
 function read(){if(at+stride>bytes.length)throw Error('Truncated TGA pixels');const b=bytes[at],g=bytes[at+1],r=bytes[at+2],a=stride===4&&(bytes[17]&15)!==0?bytes[at+3]:255;at+=stride;return [b,g,r,a] as const;}
 while(pixel<w*h){if(bytes[2]===2){put(...read());continue;}if(at>=bytes.length)throw Error('Truncated TGA packet');const packet=bytes[at++],n=(packet&127)+1;if(pixel+n>w*h)throw Error('TGA packet overflow');if(packet&128){const p=read();for(let i=0;i<n;i++)put(...p);}else for(let i=0;i<n;i++)put(...read());}
 return {width:w,height:h,rgba};
}
export function encodeFlagTga(image:FlagImage):Uint8Array{
 const {width:w,height:h,rgba}=image;if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>65535||h>65535||w*h>4_194_304||rgba.length!==w*h*4)throw Error('Invalid RGBA image');
 const out=new Uint8Array(18+w*h*4);out[2]=2;out[12]=w&255;out[13]=w>>8;out[14]=h&255;out[15]=h>>8;out[16]=32;out[17]=8;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,j=18+((h-1-y)*w+x)*4;out[j]=rgba[i+2];out[j+1]=rgba[i+1];out[j+2]=rgba[i];out[j+3]=rgba[i+3];}return out;
}
export function sameFlagBytes(a:number[][],b:number[][]):boolean{return a.length===b.length&&a.every((v,i)=>v.length===b[i].length&&v.every((n,j)=>n===b[i][j]));}
export function flagDraft(tag:string,stem:string,original:number[][],current:number[][],previous:FlagSet|undefined,modified:number[][]):FlagSet|undefined{
 if(!flagStem(tag,stem)||original.length!==3||current.length!==3||modified.length!==3)throw Error('Invalid flag set');
 if(previous&&(previous.tag!==tag||previous.stem!==stem||!sameFlagBytes(previous.original,original)||!sameFlagBytes(previous.modified,current)))throw Error('Stale flag draft');
 if(!previous&&!sameFlagBytes(original,current))throw Error('Stale flag source');
 for(let i=0;i<3;i++){const size=FLAG_SIZES[i],old=decodeFlagTga(Uint8Array.from(original[i])),next=Uint8Array.from(modified[i]);if(old.width!==size.width||old.height!==size.height||next.length!==18+size.width*size.height*4||next[2]!==2||next[16]!==32||next[17]!==8||next[12]!==size.width||next[13]!==0||next[14]!==size.height||next[15]!==0||next.slice(0,18).some((n,j)=>![2,12,14,16,17].includes(j)&&n!==0)||modified[i].some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('Invalid flag dimensions or encoding');}
 if(sameFlagBytes(original,modified))return undefined;
 return {tag,stem,original:original.map(b=>b.slice()),modified:modified.map(b=>b.slice())};
}
