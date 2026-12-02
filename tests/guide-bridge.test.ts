import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {setupGuideReader} from '../src/apps/marathon/course/guide-reader.js';
import {setupPreciseControls} from '../src/ui/controls/precise-controls.js';
import {setupFuelCentrifuge} from '../src/apps/marathon/centrifuge/fuel-centrifuge-ui.js';

const origin='https://example.org';
type Packet={type:string;capability?:string;instance?:string;requestId?:string;action?:string;status?:string;message?:string};
function peer(){
 const packets:Packet[]=[];
 const window={closed:false,postMessage:(data:Packet,target:string)=>{assert.equal(target,origin);packets.push(data);},focus(){}} as unknown as Window;
 return {window,packets};
}
function reader(t:TestContext){
 const dom=new JSDOM('<body><a href="/?level=2&try=spin" data-guide-action="spin">Spin</a><a href="/?level=2&try=current" data-guide-action="current">Current</a><p id="reader-status"></p></body>',{url:`${origin}/guide.html`});t.after(()=>dom.window.close());
 const simulator=peer(),opener=peer();Object.defineProperty(dom.window,'parent',{value:simulator.window});Object.defineProperty(dom.window,'opener',{value:opener.window});
 dom.window.open=()=>{throw new Error('Embedded actions must not open a tab');};setupGuideReader(dom.window);
 const click=(action:string)=>dom.window.document.querySelector<HTMLAnchorElement>(`[data-guide-action="${action}"]`)!.click();
 const receive=(data:Packet,source=simulator.window,from=origin)=>dom.window.dispatchEvent(new dom.window.MessageEvent('message',{source,data,origin:from}));
 return {dom,simulator,opener,click,receive,status:()=>dom.window.document.getElementById('reader-status')!.textContent};
}

test('embedded reader sends each action once to its exact parent without a readiness handshake',t=>{
 const f=reader(t);assert.equal(f.status(),'');assert.equal(f.simulator.packets.length,0);
 f.click('spin');f.click('current');
 assert.deepEqual(f.simulator.packets.map(packet=>[packet.type,packet.action]),[['mass-spinner:guide-action','spin'],['mass-spinner:guide-action','current']]);
 const [first,second]=f.simulator.packets;assert.ok(first.requestId);assert.ok(second.requestId);assert.notEqual(first.requestId,second.requestId);
 assert.deepEqual(f.opener.packets,[],'the standalone page opener is not the active simulator');
 f.receive({type:'mass-spinner:guide-ready',capability:'old-capability',instance:'old-receiver'});
 assert.equal(f.simulator.packets.length,2,'an old handshake cannot replay an action');
 assert.equal(f.dom.window.location.pathname,'/guide.html');assert.equal(f.status(),'');
});

test('embedded reader ignores unsolicited, foreign and stale action receipts',t=>{
 const f=reader(t);
 f.receive({type:'mass-spinner:guide-result',requestId:'',status:'rejected',message:'Unsolicited receipt'});
 assert.equal(f.status(),'','a receipt needs an active nonempty request');
 f.click('spin');const older=f.simulator.packets.at(-1)!;
 f.receive({type:'mass-spinner:guide-result',requestId:older.requestId,status:'waiting'});assert.match(f.status()!,/calculated run/);
 f.click('current');const current=f.simulator.packets.at(-1)!;assert.equal(f.status(),'');
 f.receive({type:'mass-spinner:guide-result',requestId:older.requestId,status:'rejected',message:'Older request'});assert.equal(f.status(),'');
 const waiting={type:'mass-spinner:guide-result',requestId:current.requestId,status:'waiting'};
 f.receive(waiting,peer().window);f.receive(waiting,f.simulator.window,'https://wrong.example');f.receive(waiting,f.opener.window);
 assert.equal(f.status(),'','only the exact same-origin parent can report an action outcome');
 f.receive({...waiting,status:'not-a-status',message:'Invalid outcome'});assert.equal(f.status(),'');
 f.receive(waiting);assert.match(f.status()!,/calculated run/);
 f.receive({...waiting,status:'executed'});assert.equal(f.status(),'','success leaves the reading view clear');
 f.receive(waiting);assert.equal(f.status(),'','a late waiting receipt cannot reopen a completed request');
});

test('embedded reader preserves rejection details and ignores later receipts for that request',t=>{
 const f=reader(t);f.click('current');const request=f.simulator.packets.at(-1)!;
 const rejection='Select an atomic feed before thermal evolution.';
 f.receive({type:'mass-spinner:guide-result',requestId:request.requestId,status:'waiting'});assert.match(f.status()!,/calculated run/);
 f.receive({type:'mass-spinner:guide-result',requestId:request.requestId,status:'rejected',message:rejection});assert.equal(f.status(),rejection);
 f.receive({type:'mass-spinner:guide-result',requestId:request.requestId,status:'executed'});assert.equal(f.status(),rejection);
 f.click('spin');assert.equal(f.status(),'','a new action clears the previous rejection');
 const next=f.simulator.packets.at(-1)!;
 f.receive({type:'mass-spinner:guide-result',requestId:next.requestId,status:'rejected'});
 assert.equal(f.status(),'The simulator cannot apply this action.');
});

test('embedded reader Escape closes reading without navigating or opening another simulator',t=>{
 const f=reader(t),event=new f.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});
 f.dom.window.document.dispatchEvent(event);
 assert.equal(event.defaultPrevented,true);assert.deepEqual(f.simulator.packets,[{type:'mass-spinner:guide-close'}]);
 assert.equal(f.dom.window.location.pathname,'/guide.html');assert.deepEqual(f.opener.packets,[]);
});
