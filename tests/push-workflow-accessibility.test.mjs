import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const html=await readFile(new URL('../admin/index.html',import.meta.url),'utf8');
const js=await readFile(new URL('../admin/admin.js',import.meta.url),'utf8');
const css=await readFile(new URL('../admin/admin.css',import.meta.url),'utf8');

test('push workflow uses ordinary labeled buttons with announced pressed state',()=>{
  const nav=html.match(/<nav class="push-workflow"[\s\S]*?<\/nav>/)?.[0]||'';
  assert.match(nav,/aria-label=/);
  assert.equal((nav.match(/data-push-view-tab=/g)||[]).length,3);
  assert.equal((nav.match(/aria-pressed=/g)||[]).length,3);
  assert.doesNotMatch(nav,/role="(?:tablist|tab)"|aria-selected=/);
  assert.match(js,/tab\.setAttribute\('aria-pressed'/);
  assert.doesNotMatch(js,/setAttribute\('aria-selected'/);
});

test('workflow navigation avoids sticky overlap with the mobile admin header',()=>{
  assert.match(css,/@media\(max-width:560px\)\{[^}]*\.push-workflow\{position:static/);
  assert.doesNotMatch(css,/\.push-workflow\{[^}]*position:sticky/);
});
