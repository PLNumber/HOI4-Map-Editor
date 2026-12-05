// Presentation adapter for existing native row formats. Validation of references/geometry remains in transport-edit.
export type TransportFormKind='rail'|'supply'|'adjacency';
export type TransportFormValues=Record<string,string>;
export function decodeTransportForm(kind:TransportFormKind,raw:string):TransportFormValues{
 if(kind==='adjacency'){const a=raw.split(';');return {from:a[0]??'',to:a[1]??'',type:a[2]??'',through:a[3]??'-1',startX:a[4]??'-1',startY:a[5]??'-1',stopX:a[6]??'-1',stopY:a[7]??'-1',rule:a[8]??'',comment:a.slice(9).join(';')};}
 const a=raw.trim().split(/\s+/);
 return kind==='rail'?{level:a[0]??'',route:a.slice(2).join(' ')}:{level:a[0]??'',province:a[1]??''};
}
export function encodeTransportForm(kind:TransportFormKind,v:TransportFormValues):string{
 const scalar=(key:string)=>{const value=(v[key]??'').trim();if(/[\r\n\0#;]/.test(value))throw Error('Invalid transport field: '+key);return value;};
 const id=(key:string,minus=false)=>{const value=scalar(key);if(!(minus?/^(?:-1|\d+)$/:/^\d+$/).test(value)||!Number.isSafeInteger(Number(value)))throw Error('Invalid integer: '+key);return value;};
 if(kind==='rail'){
  const level=id('level'),route=(v.route??'').trim();
  if(!route||!/^\d+(?:[\s,]+\d+)*$/.test(route))throw Error('Enter province IDs separated by spaces or commas');
  const ids=route.split(/[\s,]+/);if(ids.length<2||ids.length>1000||ids.some(x=>!Number.isSafeInteger(Number(x))))throw Error('Railway route requires 2–1000 valid IDs');
  if(Number(level)<1||Number(level)>5)throw Error('Railway level must be 1–5');
  return [level,String(ids.length),...ids].join(' ');
 }
 if(kind==='supply'){if(id('level')!=='1')throw Error('Supply node level must be 1');return '1 '+id('province');}
 const type=scalar('type'),rule=scalar('rule'),comment=(v.comment??'').trim();
 if(!['','sea','impassable'].includes(type)||/[\r\n\0]/.test(comment))throw Error('Unsupported adjacency type or comment');
 return [id('from'),id('to'),type,id('through',true),id('startX',true),id('startY',true),id('stopX',true),id('stopY',true),rule,comment].join(';');
}
