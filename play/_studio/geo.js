import { countries } from './countries.js';
import { shuffle } from './ui.js';

export const pairs = [
  ['ro','td','Romania has a brighter blue stripe. Chad uses a darker navy.'],
  ['id','pl','Indonesia has red above white. Poland puts white on top.'],
  ['ie','ci','Ireland starts with green at the pole. Côte d’Ivoire starts with orange.'],
  ['ml','gn','Mali starts with green. Guinea reverses that order and starts with red.'],
  ['au','nz','New Zealand has four red stars. Australia has white stars, including one below the Union Jack.'],
  ['nl','lu','Look at the bottom band. Luxembourg uses sky blue and the Netherlands uses a deeper blue.'],
  ['bh','qa','Bahrain has five white points against red. Qatar has nine against maroon.'],
  ['it','mx','Mexico has an eagle in the middle. Italy leaves the white stripe empty.'],
  ['at','lv','Latvia has darker red and a narrower white stripe than Austria.'],
  ['sn','ml','Senegal adds a green star to the yellow stripe. Mali leaves it plain.'],
  ['de','be','Germany has horizontal stripes. Belgium has vertical stripes.'],
  ['si','sk','Slovenia shows a mountain. Slovakia shows a double cross.'],
  ['no','is','Norway has a red field. Iceland has a blue field.'],
  ['br','ar','Brazil has a yellow diamond. Argentina has a sun between blue stripes.'],
  ['jp','bd','Japan has a white background. Bangladesh has a green background.'],
  ['hn','ni','Honduras has five stars. Nicaragua has a triangular emblem.'],
  ['us','lr','Liberia has just one large white star in the blue corner.'],
  ['cn','vn','Vietnam has one yellow star in the middle. China has five in the upper corner.'],
  ['co','ec','Ecuador has a coat of arms. Colombia has three plain bands.'],
  ['in','ne','India has a blue wheel in the middle. Niger has an orange disc.']
];
// The cropped 4:3 artwork loses the native aspect ratio of Indonesia and Monaco.
export function choices(target,random){
  const pair=pairs.find(p=>p.slice(0,2).includes(target.code));
  const buddy=countries.find(c=>c!==target && pair?.slice(0,2).includes(c.code));
  const pool=shuffle(countries.filter(c=>c!==target && c!==buddy &&
    ![target.code,c.code].every(k=>['id','mc'].includes(k))),random);
  const distractors=[...new Set([buddy,...pool.filter(c=>c.region===target.region),...pool].filter(Boolean))].slice(0,3);
  return shuffle([target,...distractors],random);
}
export function comparisons(metric,random){
  const pool=shuffle(countries.filter(c=>c[metric]>0),random);
  // A reveal becomes the next reference. Never ask a tie.
  const stack=[pool.pop()];
  while(pool.length){
    const i=pool.findIndex(c=>c[metric]!==stack.at(-1)[metric]);
    if(i<0)break;
    stack.push(pool.splice(i,1)[0]);
  }
  return stack;
}
