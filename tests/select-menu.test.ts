import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mountSelectMenu} from '../src/select-menu.js';

// A label click must not activate the hidden select. On Linux, Chromium opens its own list for that select.
test('a label click focuses the styled menu and does not activate the hidden select',()=>{
 const page=new JSDOM('<label for="part">Study a component</label><select id="part"><option>A</option><option>B</option></select><label>Wrapped <select id="wrapped"><option>C</option></select></label>');
 const doc=page.window.document;
 try{
  for(const id of ['part','wrapped']){
   const select=doc.getElementById(id) as HTMLSelectElement;mountSelectMenu(select);
   let activations=0;select.addEventListener('click',()=>{activations++;});
   const label=select.labels[0]!,button=select.parentElement!.querySelector('button')!;
   label.click();
   assert.equal(activations,0,id);
   assert.equal(doc.activeElement,button,id);
   assert.equal(button.getAttribute('aria-expanded'),'false',id);
   // The styled button inside a wrapping label still opens its list.
   button.click();
   assert.equal(button.getAttribute('aria-expanded'),'true',id);
  }
 }finally{page.window.close();}
});
