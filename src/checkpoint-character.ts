import {checkpointSummary} from './checkpoint-preview.ts';
import {validateCharacterDrafts,type CharacterDraft} from './character-create.ts';
import {characterCatalog,type CharacterSource} from './character-catalog.ts';
import {validateOriginalCharacterDrafts,type OriginalCharacterDraft} from './character-original-edit.ts';
import {validateRuntimeInitialAssignments} from './character-runtime.ts';
import {validateIndependentRecruitments,type RefDraft} from './country-initial-refs.ts';
import {planCountryCheckpoint} from './checkpoint-country.ts';
export type CharacterRestorePlan={drafts:CharacterDraft[];originals:OriginalCharacterDraft[];references:RefDraft[]};
export function characterCheckpoint(raw:string,tags:ReadonlySet<string>,composite=false):CharacterRestorePlan|undefined{
 checkpointSummary(raw);const value=JSON.parse(raw) as Record<string,unknown>;
 const drafts=value.characterDrafts as CharacterDraft[],originals=value.originalCharacterDrafts as OriginalCharacterDraft[];
 if(!drafts.length&&!originals.length)return undefined;
 if(drafts.length>500||originals.length>4000)throw Error('Too many character checkpoint records');
 for(const [key,v] of Object.entries(value))if(!['characterDrafts','originalCharacterDrafts','countryReferences'].includes(key)&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Restore characters separately from unrelated edits');
 validateCharacterDrafts([],drafts);validateOriginalCharacterDrafts(originals);
 const references=planCountryCheckpoint(JSON.stringify({...value,characterDrafts:[],originalCharacterDrafts:[]}),tags,new Set<number>())?.references??[];
 const ids=new Set(drafts.map(d=>d.id));
 if(!composite&&references.some(d=>d.changes.some(c=>c.kind!=='recruit_character'||!c.enabled||!ids.has(c.key))))throw Error('Only recruitment of restored characters may accompany character checkpoint');
 validateIndependentRecruitments(drafts,references);validateRuntimeInitialAssignments(drafts,references);
 return {drafts,originals,references};
}
export function validateCharacterCheckpointSources(plan:CharacterRestorePlan,sources:readonly CharacterSource[]):string[]{
 const catalog=characterCatalog(sources);
 if(!sources.length||catalog.diagnostics.length)throw Error('Incomplete original character source catalog');
 const ids=catalog.records.map(r=>r.id),byPath=new Map(sources.map(s=>[s.path,s.raw]));
 validateCharacterDrafts(ids,plan.drafts);validateOriginalCharacterDrafts(plan.originals);
 for(const d of plan.originals){if(byPath.get(d.path)!==d.original)throw Error('Stale original character source');for(const c of d.changes){const matches=catalog.records.filter(r=>r.id.toLowerCase()===c.id.toLowerCase());if(matches.length!==1||matches[0].id!==c.id||matches[0].path!==d.path)throw Error('Ambiguous original character identity');}}
 return ids;
}
