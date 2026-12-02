import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyBorder } from '../src/boundaries.ts';
const states={1:{base_owner:'AAA',impassable:null},2:{base_owner:'AAA',impassable:'yes'},3:{base_owner:'BBB',impassable:'yes'}};
const land=(state,region=1)=>({kind:'land',state,region});
const sea=(region=1)=>({kind:'sea',state:null,region});
const lake=state=>({kind:'lake',state,region:1});
const cases=[
 ['same state',land(1),land(1),['province']],
 ['same impassable state',land(2),land(2),['province']],
 ['state boundary with same owner',land(1),land(2),['province','state','impassable']],
 ['adjacent impassable states',land(2),land(3,2),['province','state','country','region']],
 ['land-water coast',land(1),sea(),['coast']],
 ['impassable coast',sea(),land(2),['coast','impassable']],
 ['lake in same impassable state',land(2),lake(2),['coast']],
 ['water region boundary',sea(1),sea(2),['water','region']],
 ['world exterior',undefined,land(2),['coast','impassable']],
 ['normal lake outside impassable state',land(2),lake(null),['coast','impassable']],
 ['normal outside on either side',land(3),land(1),['province','state','country','impassable']],
];
for(const [name,a,b,expected] of cases)test(name,()=>assert.deepEqual(classifyBorder(a,b,states),expected));
