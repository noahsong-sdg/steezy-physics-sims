import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_DOUBLEWELL,simulateDoublewell} from '../src/apps/marathon/reference/doublewell-dynamics.js';
import {isInfo,isReduced,coreModes,showLaboratory,setupLaboratory} from '../src/ui/plots/laboratory.js';

// Source-unit execution of the actual control builder and config adapter. This
// does not exercise a browser, CSS layout, network or GPU.
class Element {
 private identifier='';private inputValue='';private minimum='';private maximum='';private increment='';type='';
 get value(){return this.inputValue;}set value(value:string|number){this.inputValue=String(value);}
 get min(){return this.minimum;}set min(value:string|number){this.minimum=String(value);}
 get max(){return this.maximum;}set max(value:string|number){this.maximum=String(value);}
 get step(){return this.increment;}set step(value:string|number){this.increment=String(value);}
 hidden=false;disabled=false;textContent='';className='';htmlFor='';open=false;dataset:Record<string,string>={};
 children:Element[]=[];options:Element[]=[];listeners=new Map<string,(()=>void)[]>();
 set id(id:string){this.identifier=id;registry.set(id,this);}get id(){return this.identifier;}
 append(...children:Element[]){this.children.push(...children);}
 add(element:Element){this.options.push(element);}
 replaceChildren(...children:Element[]){this.children=children;}
 addEventListener(type:string,handler:()=>void){this.listeners.set(type,[...(this.listeners.get(type)??[]),handler]);}
 fire(type:string){for(const handler of this.listeners.get(type)??[])handler();}
 querySelector(){return this.children[0]?.children[0];}
}
const registry=new Map<string,Element>();
const ions=[{massU:40,chargeState:1},{massU:84,chargeState:1}];

test('control fixture coerces numeric DOMString property assignments like browser inputs',()=>{
 const element=new Element();
 for(const property of ['value','min','max','step'] as const){element[property]=.5;assert.equal(element[property],'0.5');}
});
