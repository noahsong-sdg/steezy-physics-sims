import type {TestContext} from 'node:test';

/** Browser modules and their fixtures must create events in the same realm. */
export function bindDOMEvents(t:Pick<TestContext,'after'>,document:Document){
 const template=document.getElementById('beam-template') as HTMLTemplateElement|null;
 if(template)document.getElementById('beam-host')!.append(template.content.cloneNode(true));
 const previous=Object.getOwnPropertyDescriptor(globalThis,'Event');
 Object.defineProperty(globalThis,'Event',{value:document.defaultView!.Event,configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'Event',previous);else Reflect.deleteProperty(globalThis,'Event');});
}
