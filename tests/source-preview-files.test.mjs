import test from 'node:test';
import assert from 'node:assert/strict';
import {SourcePreviewFiles,previewFocusFileChange} from '../src/source-preview-files.ts';
import {ideaPreviewFields,previewIdeaChange} from '../src/idea-preview-edit.ts';
test('focus full-file replacement preserves BOM, comments, other trees and shared roots',()=>{
 const raw='\uFEFF# head\r\nfocus_tree={id=t focus={id=a x=1 y=0 cost=5}}\r\nfocus_tree={id=u focus={id=b x=0 y=0 cost=9}}\r\nshared_focus={id=z x=0 y=0}';
 assert.equal(previewFocusFileChange(raw,'t','a',{x:2,y:0,cost:'6'}),raw.replace('x=1 y=0 cost=5','x=2 y=0 cost=6'));
 assert.throws(()=>previewFocusFileChange(raw.replace('id=u','id=T'),'t','a',{x:2,y:0,cost:'6'}));
});
test('idea numeric preview preserves unknown blocks and repeated keys',()=>{
 const raw='\uFEFFideas={country={spirit={cost=10 # comment\r\n removal_cost=5 modifier={a=-0.1 b=2 b=3 dynamic=@x} allowed={always=yes}} other={cost=4}} laws={law={cost=9}}}';
 assert.deepEqual(ideaPreviewFields(raw,'country','spirit'),[{key:'cost',value:'10'},{key:'removal_cost',value:'5'},{key:'modifier.a',value:'-0.1'}]);
 assert.equal(previewIdeaChange(raw,'country','spirit','modifier.a','0.25'),raw.replace('a=-0.1','a=0.25'));
 for(const [key,value] of [['cost','-1'],['modifier.b','2'],['modifier.dynamic','1'],['cost','1 } foo={']])assert.throws(()=>previewIdeaChange(raw,'country','spirit',key,value));
 assert.throws(()=>previewIdeaChange(raw.replace('other={','SPIRIT={'),'country','spirit','cost','2'));
});
test('full-file preview store accumulates independent files and rejects stale updates',()=>{
 const store=new SourcePreviewFiles(),a='a=1',b='b=2';store.load([{path:'a',raw:a},{path:'b',raw:b}]);store.update('a',a,'a=2');store.update('b',b,'b=3');assert.equal(store.count(),2);assert.equal(store.current('a'),'a=2');assert.throws(()=>store.update('a',a,'a=4'));store.reset('a');assert.equal(store.current('a'),a);assert.equal(store.count(),1);store.clear();assert.throws(()=>store.current('b'));
});
