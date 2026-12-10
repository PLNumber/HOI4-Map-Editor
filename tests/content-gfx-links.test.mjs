import test from 'node:test';
import assert from 'node:assert/strict';
import {contentSpriteReferences,assertGfxRemovable,stagedSpriteOptions} from '../src/content-gfx-links.ts';
const drafts=[{changes:[{kind:'focus',field:'icon',value:'GFX_editor_import_a'},{kind:'idea',field:'picture',value:'b'},{kind:'idea',field:'cost',value:'2'}]}];
test('staged content references protect their sprite and retain idea naming convention',()=>{assert.deepEqual([...contentSpriteReferences(drafts)],['GFX_editor_import_a','GFX_idea_b']);assert.throws(()=>assertGfxRemovable(drafts,'GFX_editor_import_a'));assert.throws(()=>assertGfxRemovable(drafts,'GFX_idea_b'));assert.doesNotThrow(()=>assertGfxRemovable(drafts,'GFX_unused'));const sprites=[{name:'GFX_editor_import_a'},{name:'GFX_idea_b'},{name:'GFX_old',replacement:{}}];assert.deepEqual(stagedSpriteOptions(sprites,'idea','old'),[{name:'GFX_idea_b',value:'b'}]);assert.equal(stagedSpriteOptions(sprites,'focus','GFX_old').length,2);});
