import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mountMachineNavigation} from '../src/machine-navigation.js';

test('the current machine selector keeps focus through selection refresh and resize',t=>{
 const {window}=new JSDOM('<nav></nav>'),host=window.document.querySelector('nav')!;
 t.after(()=>window.close());
 const chosen:string[]=[];const navigation=mountMachineNavigation(host,'centrifuge',id=>chosen.push(id));
 const machine=host.querySelector('select')!;machine.focus();
 navigation.select('centrifuge');window.dispatchEvent(new window.Event('resize'));
 assert.equal(window.document.activeElement,machine);assert.equal(machine.value,'centrifuge');
 machine.value='source';machine.dispatchEvent(new window.Event('change'));
 assert.deepEqual(chosen,['source']);assert.equal(window.document.activeElement,machine);
 assert.equal(host.querySelectorAll('select').length,1);
});
