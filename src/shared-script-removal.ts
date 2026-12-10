// Text-only removal preview. No claim of native override, reference safety, or persistence.
import {parseScript} from './script-document.ts';
import {scanSharedScripts,type SharedScriptRecord} from './shared-script-catalog.ts';
export function previewSharedRemoval(raw:string,record:SharedScriptRecord):string{
 if(record.domain==='on_actions')throw Error('On-action removal semantics are unverified');
 const scan=scanSharedScripts([{layerId:record.layerId,path:record.path,raw}]);
 const matches=scan.records.filter(r=>r.domain===record.domain&&r.id.toLowerCase()===record.id.toLowerCase());
 if(!scan.complete||matches.length!==1||matches[0].id!==record.id||matches[0].start!==record.start||matches[0].end!==record.end||matches[0].raw!==record.raw)throw Error('Ambiguous or stale source record');
 const next=raw.slice(0,record.start)+raw.slice(record.end);
 parseScript(next);
 return next;
}
