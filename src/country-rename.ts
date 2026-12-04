import {validRenameTag} from './country-lifecycle.ts';
export type RenameReviewCandidate={id:string;path:string;token:string;count:number;retained:boolean};
export type NativeRenamePreview={source:string;target:string;files:string[];file_count:number;history_files:number;blockers:string[];blocker_count:number;digest:string|null;review_candidates?:RenameReviewCandidate[]};
export function canExportRename(p:NativeRenamePreview|undefined,source:string,target:string,clean:boolean):p is NativeRenamePreview&{digest:string}{
 return !!p&&clean&&p.source===source&&p.target===target&&source!==target&&/^[A-Z0-9]{3}$/.test(source)&&validRenameTag(target)&&p.blocker_count===0&&p.blockers.length===0&&Number.isSafeInteger(p.file_count)&&p.file_count>0&&Number.isSafeInteger(p.history_files)&&p.history_files>0&&p.history_files<=p.file_count&&typeof p.digest==='string'&&/^[0-9a-f]{64}$/.test(p.digest);
}
