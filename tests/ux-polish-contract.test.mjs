import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(name)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('MOVA accessibility refinement stylesheet is loaded after existing styles',()=>{
  const layout=read('src/app/layout.tsx');
  const base=layout.indexOf("import './globals.css'");
  const polish=layout.indexOf("import './mova-ux.css'");
  assert.ok(base>=0&&polish>base);
  const css=read('src/app/mova-ux.css');
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/focus-visible/);
  assert.match(css,/\.results-mobile-tab\.is-active/);
  assert.match(css,/\.counter-actions button/);
});

test('Mobile results navigation retains all six existing destinations',()=>{
  const nav=read('src/components/ResultsNavigation.tsx');
  for(const id of ['flights','moving','housing','landing','local','money'])
    assert.match(nav,new RegExp("id:'"+id+"'"));
  assert.match(nav,/results-mobile-scroll/);
  assert.match(nav,/aria-current=\{active===id\?'page':undefined\}/);
  assert.match(nav,/onClick=\{\(\)=>onChange\(id\)\}/);
});

test('Location autocomplete associates its input with keyboard-navigable options',()=>{
  const search=read('src/components/LocationSearch.tsx');
  assert.match(search,/useId\(\)/);
  assert.match(search,/htmlFor=\{comboboxId\}/);
  assert.match(search,/role="combobox"/);
  assert.match(search,/aria-expanded=/);
  assert.match(search,/aria-activedescendant=/);
  assert.match(search,/role="listbox"/);
});

test('Chat opens with usable focus and restores focus to its launcher',()=>{
  const chat=read('src/components/AskMovaChat.tsx');
  assert.match(chat,/chatInput\.current\?\.focus\(\)/);
  assert.match(chat,/launcher\.current\?\.focus\(\)/);
  assert.match(chat,/e\.key==="Escape"/);
});

test('User-facing rental failure states avoid exposing infrastructure instructions',()=>{
  const plan=read('src/components/Planner.tsx');
  assert.doesNotMatch(plan,/The RealtyAPI key must be a Cloudflare Worker runtime Secret/);
  assert.match(plan,/We could not load apartment listings right now/);
});
