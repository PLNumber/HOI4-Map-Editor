import test from 'node:test';
import assert from 'node:assert/strict';
import {victoryPointSlot,patchVictoryPoint} from '../src/victory-point-edit.ts';
import {victoryNameLanguage,parseStateNames,updateNames} from '../src/state-localisation.ts';
const p={id:10,kind:'land',coastal:'no'};
const raw='\ufeffstate={\r\n id=1\r\n provinces={10 11}\r\n history={ victory_points={10 3} # keep\r\n victory_points={11 7} 1939.1.1={victory_points={10 9}} }\r\n}\r\n';
const patch=(value,source=raw,target=p)=>patchVictoryPoint(source,1,target,value);
test('replace only the selected score; preserve dates, comments, BOM, CRLF',()=>assert.equal(patch('25'),raw.replace('{10 3}','{10 25}')));
test('insert missing history or repeated directive; zero differs from absent',()=>{
 const a=patch('0','state={id=1 provinces={10}}');assert.equal(victoryPointSlot(a,1,p).value,'0');
 assert.equal(victoryPointSlot(patch(null,a),1,p).value,null);
 const b=patch('5',raw.replace('victory_points={10 3}',''));assert.equal(victoryPointSlot(b,1,p).value,'5');assert.ok(b.includes('victory_points={11 7}'));
});
test('remove only selected assignment and retain adjacent comment',()=>assert.ok(patch(null).includes('# keep\r\n victory_points={11 7}')));
test('reject invalid membership and non-land targets',()=>{
 for(const target of [{...p,id:99},{...p,kind:'sea'},{...p,kind:'lake'}])assert.throws(()=>patch('1',raw,target));
 assert.throws(()=>patch('1',raw.replace('10 11','10 10')));
});
test('reject duplicate or unresolved selected values and unsafe removal',()=>{
 for(const source of [raw.replace('{10 3}','{10 3} victory_points={10 4}'),raw.replace('{10 3}','{10 @value}'),raw.replace('{10 3}','{ @province 3 }')])assert.throws(()=>patch('1',source));
 assert.throws(()=>patch(null,raw.replace('{10 3}','{10 # inside\r\n 3}')),/comment/);
});
test('reject invalid new values and preserve exact no-op',()=>{
 for(const v of ['-1','1.5','2147483648','1 # injected',''])assert.throws(()=>patch(v));
 assert.equal(patch('3'),raw);
});
test('victory point localisation namespace is separate and multilingual',()=>{
 assert.equal(victoryNameLanguage('localisation/japanese/victory_points_l_japanese.yml'),'japanese');
 const cat=parseStateNames('\ufeffl_japanese:\n VICTORY_POINTS_10:0 "東京"\n STATE_10:0 "別"\n','japanese','VICTORY_POINTS');
 assert.equal(cat.get(10),'東京');
 assert.deepEqual(updateNames({}, {japanese:'大阪'},new Map([['japanese',cat]]),10),{japanese:'大阪'});
});
