import {scanSharedScripts,type SharedScriptRecord} from './shared-script-catalog.ts';
import {previewSharedRecord} from './shared-script-references.ts';
export type SharedExportRequest={path:string;id:string;original:string;replacement:string;expected:string};
export function sharedExportRequest(source:string,record:SharedScriptRecord,replacement:string):SharedExportRequest{
 if(record.layerId!=='vanilla'||record.domain==='on_actions'||!/^common\/(?:scripted_effects|scripted_triggers|dynamic_modifiers)\/[A-Za-z0-9_. -]+\.txt$/i.test(record.path)||!/^[A-Za-z0-9_]+$/.test(record.id))throw Error('Standalone export requires a supported original vanilla record');
 const scan=scanSharedScripts([{layerId:'vanilla',path:record.path,raw:source}]);
 const matches=scan.candidates(record.domain,record.id);
 if(!scan.complete||matches.length!==1||matches[0].start!==record.start||matches[0].end!==record.end)throw Error('Ambiguous or stale source record');
 const expected=previewSharedRecord(source,record,replacement);
 if(expected===source)throw Error('No changes');
 return {path:record.path,id:record.id,original:source,replacement,expected};
}
