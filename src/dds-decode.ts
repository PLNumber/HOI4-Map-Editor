// Legacy 2D DDS top mip only, BC1/2/3 (DXT1/3/5); reject DX10 and other layouts.
export function decodeDds(bytes:Uint8Array):{width:number;height:number;rgba:Uint8Array}{
 if(bytes.length<128||bytes.length>16*1024*1024)throw Error('Invalid DDS size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=(n:number)=>v.getUint32(n,true);
 if(u(0)!==0x20534444||u(4)!==124||u(76)!==32||!(u(80)&4)||u(112)!==0||u(24)>1)throw Error('Unsupported DDS header or texture layout');
 const width=u(16),height=u(12),four=u(84);
 if(!width||!height||width>4096||height>4096||width*height>4_194_304)throw Error('DDS dimensions exceed limit');
 const bc=four===0x31545844?1:four===0x33545844?2:four===0x35545844?3:0;
 if(!bc)throw Error('DDS supports DXT1, DXT3 and DXT5 only');
 const stride=bc===1?8:16,bw=Math.ceil(width/4),bh=Math.ceil(height/4);
 if(128+bw*bh*stride>bytes.length)throw Error('Truncated DDS pixel data');
 const rgba=new Uint8Array(width*height*4);
 const color=(n:number)=>[Math.round(((n>>11)&31)*255/31),Math.round(((n>>5)&63)*255/63),Math.round((n&31)*255/31),255];
 const mix=(a:number[],b:number[],x:number,y:number,d:number)=>[0,1,2].map(i=>Math.floor((x*a[i]+y*b[i])/d)).concat(255);
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){
  const at=128+(by*bw+bx)*stride,co=at+(bc===1?0:8),c0=v.getUint16(co,true),c1=v.getUint16(co+2,true),a=color(c0),b=color(c1);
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
