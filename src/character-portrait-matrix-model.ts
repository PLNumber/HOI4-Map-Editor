import {PORTRAIT_CATEGORIES,PORTRAIT_SIZES} from './character-portraits.ts';
export function portraitMatrixSlots<T extends {label:string}>(items:readonly T[]){
 const slots=PORTRAIT_SIZES.flatMap(size=>PORTRAIT_CATEGORIES.map(category=>{
  const label=category+'.'+size;return {category,size,label,items:items.filter(item=>item.label===label)};
 }));
 const labels=new Set(slots.map(slot=>slot.label));
 return {slots,other:items.filter(item=>!labels.has(item.label))};
}
