// Pure in-memory project overlay. Native IO and game-specific key resolution are separate.
export type SourceLayer = { id:string; files:ReadonlyMap<string,string>; replacePaths?:readonly string[] };
export type ResolvedFile = { path:string; source:string; text:string };
export type FileEdit = { path:string; before:string|null; after:string };
export function nativePath(path:string):string {
  if (!path || /[\\:\x00-\x1f]/.test(path) || path.split('/').some(p=>!p||p==='.'||p==='..'||/[. ]$/.test(p))) throw Error('Invalid relative path: '+path);
  return path;
}
function canonical(path:string):string {return nativePath(path).toLowerCase();}
// Layer order is explicit, low to high precedence. replace_path masks only lower layers.
// Does not infer dependency order, localisation precedence or script-level merge semantics.
export function resolveFiles(layers:readonly SourceLayer[]):Map<string,ResolvedFile> {
  const result = new Map<string,ResolvedFile>(); const ids = new Set<string>();
  for (const layer of layers) {
    if (!layer.id || ids.has(layer.id)) throw Error('Duplicate or empty layer ID');
    ids.add(layer.id);
    for (const path of layer.replacePaths??[]) {
      const prefix = canonical(path)+'/';
      for (const k of result.keys()) if (k.startsWith(prefix)) result.delete(k);
    }
    const seen = new Set<string>();
    for (const [path,text] of layer.files) {
      const k = canonical(path);
      if (seen.has(k)) throw Error('Case-colliding source path: '+path);
      seen.add(k); result.set(k,{path,source:layer.id,text});
    }
  }
  return result;
}
export class ProjectFiles {
  private readonly base:Map<string,ResolvedFile>;
  private draft = new Map<string,ResolvedFile>();
  private past:Map<string,ResolvedFile>[] = [];
  private future:Map<string,ResolvedFile>[] = [];
  constructor(layers:readonly SourceLayer[]) {this.base=resolveFiles(layers);}
  get(path:string):ResolvedFile|undefined {
    const k=canonical(path); const f=this.draft.get(k)??this.base.get(k); return f&&{...f};
  }
  apply(edits:readonly FileEdit[]):void {
    if (!edits.length) throw Error('Empty transaction');
    const next=new Map(this.draft),seen=new Set<string>();
    for (const e of edits) {
      const k=canonical(e.path); if(seen.has(k)) throw Error('Duplicate transaction path'); seen.add(k);
      const current=this.get(e.path);
      if ((current?.text??null)!==e.before) throw Error('Stale source: '+e.path);
      if (e.after===e.before) continue;
      const base=this.base.get(k);
      if (base?.text===e.after) next.delete(k);
      else next.set(k,{path:current?.path??e.path,source:'project',text:e.after});
    }
    if (next.size===this.draft.size && [...next].every(([k,v])=>this.draft.get(k)===v)) return;
    this.past.push(this.draft);this.draft=next;this.future=[];
  }
  undo():boolean {const p=this.past.pop();if(!p)return false;this.future.push(this.draft);this.draft=p;return true;}
  redo():boolean {const p=this.future.pop();if(!p)return false;this.past.push(this.draft);this.draft=p;return true;}
  changes():FileEdit[] {
    return [...this.draft.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>({path:v.path,before:this.base.get(k)?.text??null,after:v.text}));
  }
}
