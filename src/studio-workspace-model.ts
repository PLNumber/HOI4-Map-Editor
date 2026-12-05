// Pure workspace lifecycle. Map is permanent; only unapplied UI state may be discarded on reload.
export class WorkspaceTabs{
 active='map';readonly opened=new Set<string>(['map']);readonly stale=new Set<string>();
 activate(id:string){this.opened.add(id);this.active=id;}
 close(id:string){if(id==='map')return;this.opened.delete(id);this.stale.delete(id);if(this.active===id)this.active='map';}
 invalidate(except?:string){for(const id of this.opened)if(id!=='map'&&id!==except)this.stale.add(id);}
 refresh(id:string){this.stale.delete(id);}
 canPrepare(id:string){return this.opened.has(id)&&!this.stale.has(id);}
 canEdit(id:string){return this.active===id&&this.canPrepare(id);}
}
