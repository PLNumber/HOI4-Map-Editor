import {parseScript,type ScriptNode} from './script-document.ts';
import {previewFocusChange,type FocusPreviewChange} from './focus-preview-edit.ts';
export function previewFocusFileChange(raw:string,treeId:string,focusId:string,change:FocusPreviewChange):string{
 const roots=parseScript(raw),candidates:ScriptNode[]=[];
 for(const n of roots.filter(n=>n.key==='focus_tree')){
  if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported focus tree root');
  const ids=n.children.filter(c=>c.key==='id');
  if(ids.length!==1||ids[0].operator!=='='||ids[0].children)throw Error('Ambiguous focus tree identity');
  if(raw.slice(ids[0].valueStart,ids[0].valueEnd).toLowerCase()===treeId.toLowerCase())candidates.push(n);
 }
 if(candidates.length!==1)throw Error('Unique exact focus tree required');
 const n=candidates[0],id=n.children!.find(c=>c.key==='id')!;
 if(raw.slice(id.valueStart,id.valueEnd)!==treeId)throw Error('Unique exact focus tree required');
 const next=previewFocusChange(raw.slice(n.start,n.end),focusId,change);
 const result=raw.slice(0,n.start)+next+raw.slice(n.end);parseScript(result);return result;
}
// Only temporary full-file previews; no native IO, checkpoint or export.
export class SourcePreviewFiles{
 private originals=new Map<string,string>();private edited=new Map<string,string>();
 load(sources:readonly {path:string;raw:string}[]){const seen=new Set<string>();for(const s of sources){const key=s.path.toLowerCase();if(seen.has(key))throw Error('Ambiguous preview path');seen.add(key);}this.originals=new Map(sources.map(s=>[s.path,s.raw]));this.edited.clear();}
 current(path:string){const raw=this.edited.get(path)??this.originals.get(path);if(raw===undefined)throw Error('Missing preview source');return raw;}
 dirty(path:string){return this.edited.has(path);}
 count(){return this.edited.size;}
 update(path:string,expected:string,next:string){if(this.current(path)!==expected)throw Error('Stale preview source');parseScript(next);if(next===this.originals.get(path))this.edited.delete(path);else this.edited.set(path,next);}
 rebase(path:string,raw:string){if(!this.originals.has(path))throw Error('Missing preview source');parseScript(raw);this.originals.set(path,raw);this.edited.delete(path);}
 reset(path:string){this.edited.delete(path);}
 clear(){this.originals.clear();this.edited.clear();}
}
