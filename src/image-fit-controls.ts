import type {ImageFit} from './image-import.ts';
// Preparation controls only. The caller owns cancellation and journal staging.
export function imageFitControls(label:(key:string)=>string,initial:ImageFit['fit'],changed:()=>void){
 const root=document.createElement('div');root.className='studio-country-refbar';
 const mode=document.createElement('select');mode.setAttribute('aria-label',label('Image fit'));
 for(const [value,key] of [['contain','Fit with padding'],['cover','Crop to fill'],['stretch','Stretch to fit']])mode.add(new Option(label(key),value));
 const anchors=document.createElement('div');anchors.style.display='flex';anchors.style.flexWrap='wrap';anchors.style.gap='8px';
 function axis(key:string){const l=document.createElement('label'),input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.step='5';input.value='50';input.setAttribute('aria-label',label(key));l.append(label(key),input);anchors.append(l);input.addEventListener('change',changed);return input;}
 const x=axis('Horizontal alignment'),y=axis('Vertical alignment');
 function sync(){anchors.hidden=mode.value==='stretch';anchors.style.display=anchors.hidden?'none':'flex';}
 mode.addEventListener('change',()=>{sync();changed();});root.append(mode,anchors);
 function reset(){mode.value=initial;x.value=y.value='50';sync();}
 reset();
 return {root,read():ImageFit{return {fit:mode.value as ImageFit['fit'],anchorX:Number(x.value)/100,anchorY:Number(y.value)/100};},reset,disabled(value:boolean){mode.disabled=x.disabled=y.disabled=value;}};
}
