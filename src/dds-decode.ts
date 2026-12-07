// Bounded 2D DDS preview: decode only mip level zero; never mutate source bytes.
type DecodedDds={width:number;height:number;rgba:Uint8Array};
function channel(mask:number,bits:number,absent:number){
 if(!mask)return (_value:number)=>absent;
 if(bits<32&&mask>=2**bits)throw Error('DDS channel mask exceeds pixel width');
 let shift=0,m=mask;
 while((m&1)===0){m=m>>>1;shift++;}
 if((m&(m+1))!==0)throw Error('Noncontiguous DDS channel mask');
 return (value:number)=>Math.round(((value&mask)>>>shift)*255/m);
}
function decodeRgb(bytes:Uint8Array,v:DataView,width:number,height:number,start:number,bits:number,masks:number[],pitch:number):DecodedDds{
 if(![16,24,32].includes(bits))throw Error('Unsupported DDS RGB bit depth');
 if(!masks[0]||!masks[1]||!masks[2])throw Error('Missing DDS RGB channel mask');
 for(let i=0;i<masks.length;i++)for(let j=0;j<i;j++)if((masks[i]&masks[j])!==0)throw Error('Overlapping DDS channel masks');
 const read=masks.map((mask,i)=>channel(mask,bits,i===3?255:0));
 const pixelBytes=bits/8,tight=width*pixelBytes;
 // Accept tightly packed or DWORD-aligned rows, not arbitrary ambiguous pitches.
 const row=pitch||tight;
 if(row!==tight&&row!==Math.ceil(tight/4)*4)throw Error('Unsupported DDS row pitch');
 if(start+row*height>bytes.length)throw Error('Truncated DDS pixel data');
 const rgba=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const at=start+y*row+x*pixelBytes;
  const value=bits===16?v.getUint16(at,true):bits===24?bytes[at]+bytes[at+1]*256+bytes[at+2]*65536:v.getUint32(at,true);
  const off=(y*width+x)*4;
  for(let i=0;i<4;i++)rgba[off+i]=read[i](value);
 }
 return {width,height,rgba};
}
export function decodeDds(bytes:Uint8Array):DecodedDds{
 if(bytes.length<128||bytes.length>16*1024*1024)throw Error('Invalid DDS size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=(n:number)=>v.getUint32(n,true);
 if(u(0)!==0x20534444||u(4)!==124||u(76)!==32||u(112)!==0||u(24)>1)throw Error('Unsupported DDS header or texture layout');
 const width=u(16),height=u(12),four=u(84),flags=u(80),pitch=(u(8)&8)?u(20):0;
 if(!width||!height||width>4096||height>4096||width*height>4_194_304)throw Error('DDS dimensions exceed limit');
 if(u(28)>1+Math.floor(Math.log2(Math.max(width,height))))throw Error('Invalid DDS mipmap count');
 const start=128;
 if(flags&4){
  if(four===0x30315844){
   if(bytes.length<148||u(132)!==3||u(136)!==0||u(140)!==1)throw Error('Unsupported DDS DX10 texture layout');
   const format=u(128),alpha=u(144);
   if(![0,1,3].includes(alpha))throw Error('Unsupported DDS DX10 alpha mode');
   const a=alpha===3?0:0xff000000;
   if(format===29||format===28)return decodeRgb(bytes,v,width,height,148,32,[0xff,0xff00,0xff0000,a],pitch);
   if(format===91||format===87)return decodeRgb(bytes,v,width,height,148,32,[0xff0000,0xff00,0xff,a],pitch);
   throw Error('Unsupported DDS DXGI format: '+format);
  }
 }else{
  if(!(flags&0x40)||(flags&~0x41)!==0)throw Error('Unsupported DDS pixel format');
  return decodeRgb(bytes,v,width,height,start,u(88),[u(92),u(96),u(100),(flags&1)?u(104):0],pitch);
 }
 const bc=four===0x31545844?1:four===0x33545844?2:four===0x35545844?3:0;
 if(!bc)throw Error('Unsupported DDS compression');
 const stride=bc===1?8:16,bw=Math.ceil(width/4),bh=Math.ceil(height/4);
 if(start+bw*bh*stride>bytes.length)throw Error('Truncated DDS pixel data');
 const rgba=new Uint8Array(width*height*4);
 const color=(n:number)=>[Math.round(((n>>11)&31)*255/31),Math.round(((n>>5)&63)*255/63),Math.round((n&31)*255/31),255];
 const mix=(a:number[],b:number[],x:number,y:number,d:number)=>[0,1,2].map(i=>Math.floor((x*a[i]+y*b[i])/d)).concat(255);
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){
  const at=start+(by*bw+bx)*stride,co=at+(bc===1?0:8),c0=v.getUint16(co,true),c1=v.getUint16(co+2,true),a=color(c0),b=color(c1);
  const colors=[a,b,...(bc===1&&c0<=c1?[mix(a,b,1,1,2),[0,0,0,0]]:[mix(a,b,2,1,3),mix(a,b,1,2,3)])];
  const selectors=u(co+4),alpha:number[]=[];
  if(bc===3){alpha.push(bytes[at],bytes[at+1]);const [a0,a1]=alpha;if(a0>a1){for(let i=1;i<=6;i++)alpha.push(Math.floor(((7-i)*a0+i*a1)/7));}else{for(let i=1;i<=4;i++)alpha.push(Math.floor(((5-i)*a0+i*a1)/5));alpha.push(0,255);}}
  for(let p=0;p<16;p++){const x=bx*4+p%4,y=by*4+Math.floor(p/4);if(x>=width||y>=height)continue;const col=colors[(selectors>>>(p*2))&3],off=(y*width+x)*4;rgba.set(col,off);
   if(bc===2)rgba[off+3]=((bytes[at+(p>>1)]>>((p&1)*4))&15)*17;
   if(bc===3){const bit=p*3,i=at+2+(bit>>3),shift=bit&7;rgba[off+3]=alpha[((bytes[i]|((i<at+7?bytes[i+1]:0)<<8))>>shift)&7];}
  }
 }
 return {width,height,rgba};
}
