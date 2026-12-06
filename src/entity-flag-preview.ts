import {FLAG_SIZES,encodeFlagTga} from './country-flags.ts';
import type {CountryCreate} from './country-create.ts';
// Match the native new_country_flag's bottom-origin row selection exactly.
export function newCountryFlagPreview(input:Pick<CountryCreate,'color'|'flagTemplate'>):number[][]{
 if(input.flagTemplate)return input.flagTemplate.original.map(b=>b.slice());
 if(!/^#[0-9a-f]{6}$/i.test(input.color))throw Error('Invalid country flag color');
 const rgb=[1,3,5].map(i=>parseInt(input.color.slice(i,i+2),16));
 return FLAG_SIZES.map(({width,height})=>{const rgba=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const nativeY=height-1-y,c=nativeY>=Math.floor(height/3)&&nativeY<Math.floor(2*height/3)?[240,240,240]:rgb;rgba.set([...c,255],(y*width+x)*4);}
  return Array.from(encodeFlagTga({width,height,rgba}));
 });
}
