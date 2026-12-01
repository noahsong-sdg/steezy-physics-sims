import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mountSelectMenu} from '../src/select-menu.js';

for(const implicit of [false,true])test(`a ${implicit?'wrapping':'separate'} label focuses the visible menu without opening a native popup`,()=>{
 const options='<select id="beam"><option value="a">Alpha</option><option value="b">Beta</option></select>';
 const dom=new JSDOM(implicit?`<label>Beam ${options}</label>`:`<label for="beam">Beam</label>${options}`,{pretendToBeVisual:true});
 try{
  const {document,MouseEvent,KeyboardEvent}=dom.window,select=document.querySelector('select')!,label=document.querySelector('label')!;
  let nativeClicks=0;select.addEventListener('click',()=>nativeClicks++);mountSelectMenu(select);
  const button=document.querySelector('button')!;
  const click=new MouseEvent('click',{bubbles:true,cancelable:true});label.dispatchEvent(click);
  assert.equal(click.defaultPrevented,true);assert.equal(nativeClicks,0);assert.equal(document.activeElement,button);
  assert.equal(button.getAttribute('aria-expanded'),'false');
  button.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));
  assert.equal(button.getAttribute('aria-expanded'),'true');
  button.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  button.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  assert.equal(select.value,'b');assert.equal(button.textContent,'Beta');assert.equal(button.getAttribute('aria-expanded'),'false');
  // Clicks on the visible button inside a wrapping label must retain their action.
  button.click();assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(nativeClicks,0);
 }finally{dom.window.close();}
});
