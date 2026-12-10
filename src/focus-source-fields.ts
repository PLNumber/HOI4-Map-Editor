import {parseScript} from './script-document.ts';
export type FocusFieldRow={key:string;raw:string;group:string;ordinal:number};
const groups:Readonly<Record<string,readonly string[]>>={
 'Identity and presentation':['id','icon','alternate_icon','text','text_icon','overlay','complete_tooltip','search_filters','shortcut','alternate_icon_set','inlay_window','continuous_focus_position','initial_show_position','position'],
 'Layout and relationships':['x','y','relative_position_id','offset','prerequisite','mutually_exclusive','shared_focus','joint_focus'],
 'Country and availability':['country','default','reset_on_civilwar','available','bypass','allow_branch','available_if_capitulated','cancel_if_invalid','continue_if_invalid','cancel','cancelable','enable_automatic_bypass','bypass_if_unavailable','dynamic','allowed_is_joint','joint_trigger','enable'],
 'Costs and effects':['cost','completion_reward','completion_reward_joint_originator','completion_reward_joint_member','select_effect','bypass_effect','will_lead_to_war_with','daily_cost','modifier','idea','cancel_effect'],
 'AI behavior':['ai_will_do','historical_ai','supports_ai_strategy'],
};
export function focusSourceFields(raw:string):FocusFieldRow[]{
 const roots=parseScript(raw),root=roots[0];
 if(roots.length!==1||!root?.children||!['focus_tree','focus','shared_focus','joint_focus','continuous_focus_palette'].includes(root.key??''))throw Error('Expected one focus definition');
 const rows:FocusFieldRow[]=[],counts=new Map<string,number>();
 for(const node of root.children){
  if((root.key==='focus_tree'||root.key==='continuous_focus_palette')&&node.key==='focus')continue;
  const key=node.key??'?',ordinal=(counts.get(key)??0)+1;counts.set(key,ordinal);
  const group=Object.entries(groups).find(([,keys])=>keys.includes(key))?.[0]??'Other source fields';
  rows.push({key,ordinal,group,raw:raw.slice(node.start,node.end)});
 }
 return rows;
}
