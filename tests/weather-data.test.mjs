import test from 'node:test';
import assert from 'node:assert/strict';
import {weather} from '../src/weather-data.ts';
const wrap=s=>'strategic_region={id=1 weather={'+s+'}}';
test('period order, zero-based date strings and signed temperatures are preserved',()=>{
 const w=weather(wrap('period={between={0.1 27.1} temperature={-7 12} rain_light=1 snow=0} period={between={0.10 29.10} temperature={-1 15} mud=.3}'));
 assert.equal(w.periods.length,2);assert.deepEqual(w.periods[0].temperature,[-7,12]);assert.deepEqual(w.periods[1].between,['0.10','29.10']);assert.equal(w.periods[0].weights.snow,0);assert.equal(w.periods[1].weights.rain_light,undefined);assert.equal(w.issues.length,0);
});
test('duplicate and invalid values are unresolved, not guessed',()=>{
 const w=weather(wrap('period={between={0.12 30.12} temperature={20 -5} snow=1 snow=2 mud=-1}'));
 assert.equal(w.periods[0].temperature,null);assert.equal(w.periods[0].weights.snow,null);assert.equal(w.periods[0].weights.mud,null);assert.equal(w.issues.length,4);
});
test('missing or duplicated weather block does not invent periods',()=>{
 assert.equal(weather('strategic_region={id=1}').periods.length,0);assert.equal(weather('strategic_region={weather={} weather={}}').issues.length,1);
});
