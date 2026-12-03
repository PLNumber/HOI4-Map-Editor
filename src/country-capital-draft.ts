import {countryScalar,patchCountryCapital,type CountryEntry} from './country-catalog.ts';
export type CountryCapitalChange={tag:string;path:string;original:string;modified:string;state:number};
export function capitalDraft(entry:CountryEntry,raw:string,previous:CountryCapitalChange|undefined,state:number,states:ReadonlySet<number>):CountryCapitalChange|undefined{
 if(!entry.history||entry.issues.length||!/^[A-Z0-9]{3}$/.test(entry.tag))throw Error('Country history is unresolved');
 if(previous&&(previous.path!==entry.history||previous.tag!==entry.tag||previous.modified!==raw))throw Error('Stale country draft');
 const original=previous?.original??raw,before=countryScalar(original,'capital');
 if(before.issue||before.value===null||!/^\d+$/.test(before.value))throw Error('Existing direct capital required');
 if(!Number.isSafeInteger(state)||state<=0||!states.has(state))throw Error('Unknown capital state');
 if(Number(before.value)===state)return undefined;
 const modified=patchCountryCapital(original,state,states);
 return {tag:entry.tag,path:entry.history,original,modified,state};
}
