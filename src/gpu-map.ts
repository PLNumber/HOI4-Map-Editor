import { rectangles, segments } from './vector-mesh';
import { projection, visibleBox } from './render-geometry';
import { batchInstances, overlaps, contains, type InstanceBatch, type Bounds } from './gpu-batches';
type Province={id:number;path:string;area:number};
type DrawBatch=InstanceBatch & {vao:WebGLVertexArrayObject;buffer:WebGLBuffer;corners:WebGLBuffer};
const fillVertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 rect;
layout(location=1) in float slot;layout(location=2) in vec2 corner;
uniform vec3 camera;uniform vec2 size;
flat out int vSlot;
void main(){
 vec2 q=corner;
 vec2 p=(rect.xy+q*rect.zw)*camera.x+camera.yz;
 gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);vSlot=int(slot);
}`;
// Triangle corners: (0,0),(1,0),(1,1),(0,0),(1,1),(0,1).
const fillFragment=`#version 300 es
precision highp float;precision highp int;
flat in int vSlot;uniform sampler2D palette;uniform int hatch;uniform float dpr;
out vec4 color;
void main(){vec4 p=texelFetch(palette,ivec2(vSlot%1024,vSlot/1024),0);int flags=int(round(p.a*255.));vec3 rgb=p.rgb;
 if(hatch==1&&(flags&1)!=0&&mod((gl_FragCoord.x-gl_FragCoord.y)/dpr*.70710678,18.)<3.)rgb=mix(rgb,vec3(.89,.29,.29),.48);
 if((flags&2)!=0)rgb=mix(rgb,vec3(1.,.82,.40),.27);else if((flags&4)!=0)rgb=mix(rgb,vec3(.36,.65,.94),.25);color=vec4(rgb,1.);}`;
const lineVertex=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec4 ends;layout(location=1) in vec2 flags;layout(location=2) in vec2 corner;
uniform vec3 camera;uniform vec2 size;uniform int enabled;
out float side;out float phase;flat out float halfWidth;flat out int layer;
void main(){int mask=int(flags.x)&enabled;layer=-1;
 for(int i=0;i<9;i++)if((mask&(1<<i))!=0)layer=i;
 side=0.;phase=0.;halfWidth=0.;if(layer<0){gl_Position=vec4(2.,2.,0.,1.);return;}
 float widths[9]=float[9](.6,.6,.6,1.,1.2,1.4,1.,1.,1.);halfWidth=widths[layer]*.5;
 vec2 a=ends.xy*camera.x+camera.yz,b=ends.zw*camera.x+camera.yz;vec2 d=b-a;float len=length(d);if(len<=0.){gl_Position=vec4(2.,2.,0.,1.);return;}
 vec2 n=vec2(-d.y,d.x)/len;float t=corner.x;
 side=(corner.y*2.-1.)*(halfWidth+.65);
 vec2 p=mix(a,b,t)+side*n;phase=flags.y*camera.x+t*len;
 gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);
}`;
const lineFragment=`#version 300 es
precision highp float;precision highp int;
in float side;in float phase;flat in float halfWidth;flat in int layer;out vec4 color;
void main(){if(layer<0)discard;if(layer==7&&mod(phase,7.)>=4.)discard;
 vec3 colors[9]=vec3[9](vec3(.510,.624,.667),vec3(.455,.486,.502),vec3(.408,.475,.502),vec3(.188235,.219608,.247059),vec3(.125490,.149020,.168627),vec3(.553,.416,.745),vec3(.843,.290,.290),vec3(.843,.290,.290),vec3(1.,.855,.475));
 float alpha=1.-smoothstep(max(0.,halfWidth-.45),halfWidth+.45,abs(side));color=vec4(colors[layer],alpha);
}`;
export class GpuMap {
 private gl:WebGL2RenderingContext;private fillProgram:WebGLProgram;private lineProgram:WebGLProgram;
 private fills:DrawBatch[];private lines:DrawBatch[];private selection:WebGLVertexArrayObject;private selectionBuffer:WebGLBuffer;private selectionCorners:WebGLBuffer;
 private texture:WebGLTexture;private pixels:Uint8Array;private ids:number[];private slots=new Map<number,number>();private hovered=new Set<number>();
 private uniforms=new Map<WebGLProgram,Map<string,WebGLUniformLocation|null>>();
 readonly rendererInfo:string;submittedRects=0;submittedEdges=0;
 private selectedCount=0;private checkedDraw=false;private paletteHeight:number;
 readonly buildMs:number;rectangles:number;edges:number;
 constructor(readonly canvas:HTMLCanvasElement,provinces:Province[],edges:Float32Array){
  const start=performance.now(),gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true,powerPreference:'high-performance'});if(!gl)throw Error('Hardware WebGL 2 unavailable or blocked');this.gl=gl;
  const debug=gl.getExtension('WEBGL_debug_renderer_info');this.rendererInfo=String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  const program=(vs:string,fs:string)=>{const p=gl.createProgram()!;for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]] as const){const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader compilation failed');gl.attachShader(p,s);gl.deleteShader(s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Shader link failed');return p;};
  this.fillProgram=program(fillVertex,fillFragment);this.lineProgram=program(lineVertex,lineFragment);
  this.ids=provinces.map(p=>p.id);this.ids.forEach((id,i)=>this.slots.set(id,i));
  const data:number[]=[];for(const [i,p] of provinces.entries())for(const [x,y,w,h] of rectangles(p.path,p.area))data.push(x,y,w,h,i);
  this.rectangles=data.length/5;this.edges=edges.length/6;
  this.fills=batchInstances(new Float32Array(data),'fill').map(b=>({...b,...this.buffer(b.data,5,1)}));
  this.lines=batchInstances(edges,'edge').map(b=>({...b,...this.buffer(b.data,6,2)}));
  const selection=this.buffer(new Float32Array(0),6,2);this.selection=selection.vao;this.selectionBuffer=selection.buffer;this.selectionCorners=selection.corners;
  this.paletteHeight=Math.max(1,Math.ceil(provinces.length/1024));if(Math.max(1024,this.paletteHeight)>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('Palette too large');
  this.pixels=new Uint8Array(1024*this.paletteHeight*4);this.texture=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1024,this.paletteHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,this.pixels);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(.067,.106,.137,1);if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL buffer initialization failed');this.buildMs=performance.now()-start;
 }
 private buffer(data:Float32Array,stride:number,extra:number){const gl=this.gl,vao=gl.createVertexArray()!,buffer=gl.createBuffer()!;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);for(const [i,n,offset] of [[0,4,0],[1,extra,16]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset);gl.vertexAttribDivisor(i,1);}const corners=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,corners);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(2,0);gl.bindVertexArray(null);return {vao,buffer,corners};}
 dispose(){
  const gl=this.gl;
  for(const b of [...this.fills,...this.lines]){gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.corners);}
  gl.deleteVertexArray(this.selection);gl.deleteBuffer(this.selectionBuffer);gl.deleteBuffer(this.selectionCorners);
  gl.deleteTexture(this.texture);gl.deleteProgram(this.fillProgram);gl.deleteProgram(this.lineProgram);
 }
 replaceGeometry(provinces:Province[],edges:Float32Array){
  if(provinces.length!==this.ids.length||provinces.some((p,i)=>p.id!==this.ids[i]))throw Error('Province identity changed');
  const gl=this.gl,data:number[]=[],next:DrawBatch[]=[];
  const release=(b:DrawBatch)=>{gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.corners);};
  for(const [i,p] of provinces.entries())for(const [x,y,w,h] of rectangles(p.path,p.area))data.push(x,y,w,h,i);
  try{
   for(const b of batchInstances(new Float32Array(data),'fill'))next.push({...b,...this.buffer(b.data,5,1)});
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL geometry upload failed');
   this.replaceEdges(edges);
  }catch(err){for(const b of next)release(b);throw err;}
  for(const b of this.fills)release(b);this.fills=next;this.rectangles=data.length/5;this.checkedDraw=false;
 }
 replaceEdges(edges:Float32Array){
  const gl=this.gl,next:DrawBatch[]=[];
  const release=(b:DrawBatch)=>{gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.corners);};
  try{for(const b of batchInstances(edges,'edge'))next.push({...b,...this.buffer(b.data,6,2)});if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL border upload failed');}
  catch(err){for(const b of next)release(b);throw err;}
  for(const b of this.lines)release(b);this.lines=next;this.edges=edges.length/6;this.checkedDraw=false;
 }
 setPalette(color:(id:number)=>string,restricted:(id:number)=>boolean,selected:Set<number>){for(const [i,id] of this.ids.entries()){const n=parseInt(color(id).slice(1),16),o=i*4;this.pixels[o]=n>>16;this.pixels[o+1]=n>>8;this.pixels[o+2]=n;this.pixels[o+3]=(restricted(id)?1:0)|(selected.has(id)?2:0)|(this.hovered.has(id)?4:0);}const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,this.paletteHeight,gl.RGBA,gl.UNSIGNED_BYTE,this.pixels);}
 setHover(ids:Set<number>){
  const old=this.hovered;
  if(old.size===ids.size&&[...old].every(id=>ids.has(id)))return;
  for(const id of old){const i=this.slots.get(id);if(i!==undefined)this.pixels[i*4+3]&=~4;}
  for(const id of ids){const i=this.slots.get(id);if(i!==undefined)this.pixels[i*4+3]|=4;}
  this.hovered=ids;const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,this.paletteHeight,gl.RGBA,gl.UNSIGNED_BYTE,this.pixels);
 }
 setSelection(path:string){const data:number[]=[];segments(path,256,data);this.selectedCount=data.length/6;const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.selectionBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);}
 pick(x:number,y:number):number|null{for(const batch of this.fills){if(!contains(batch.bounds,x,y))continue;const mesh=batch.data;for(let i=0;i<mesh.length;i+=5){const a=mesh[i],b=mesh[i+1];if(x>=a&&x<a+mesh[i+2]&&y>=b&&y<b+mesh[i+3])return this.ids[mesh[i+4]];}}return null;}
 private uniform(program:WebGLProgram,name:string){let u=this.uniforms.get(program);if(!u){u=new Map();this.uniforms.set(program,u);}if(!u.has(name))u.set(name,this.gl.getUniformLocation(program,name));return u.get(name)!;}
 draw(view:number[],width:number,height:number,mask:number):number{
  const start=performance.now(),gl=this.gl;if(width<=0||height<=0||gl.isContextLost())return 0;
  const dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  const p=projection(view,width,height),v=visibleBox(view,width,height),margin=2/p.scale;
  const box:Bounds=[v[0]-margin,v[1]-margin,v[2]+margin,v[3]+margin];
  this.submittedRects=0;this.submittedEdges=0;gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
  const use=(program:WebGLProgram)=>{gl.useProgram(program);gl.uniform3f(this.uniform(program,'camera'),p.scale,p.x,p.y);gl.uniform2f(this.uniform(program,'size'),width,height);};
  gl.disable(gl.BLEND);use(this.fillProgram);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.uniform1i(this.uniform(this.fillProgram,'palette'),0);gl.uniform1i(this.uniform(this.fillProgram,'hatch'),mask&64?1:0);gl.uniform1f(this.uniform(this.fillProgram,'dpr'),dpr);for(const b of this.fills){if(!overlaps(b.bounds,box))continue;gl.bindVertexArray(b.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,b.count);this.submittedRects+=b.count;}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);use(this.lineProgram);gl.uniform1i(this.uniform(this.lineProgram,'enabled'),mask|256);for(const b of this.lines){if(!(b.mask&mask)||!overlaps(b.bounds,box))continue;gl.bindVertexArray(b.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,b.count);this.submittedEdges+=b.count;}if(this.selectedCount){gl.bindVertexArray(this.selection);gl.drawArraysInstanced(gl.TRIANGLES,0,6,this.selectedCount);}gl.bindVertexArray(null);
  if(!this.checkedDraw){this.checkedDraw=true;const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('Initial WebGL draw failed: '+err);}
  return performance.now()-start;
 }
}
