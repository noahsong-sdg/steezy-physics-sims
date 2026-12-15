import {setupGuideReader} from '../../src/studies/marathon/course/guide-reader.js';
import {captureGuideDefaults} from '../../src/studies/marathon/course/guide-examples.js';
const check=(value:unknown,message:string)=>{if(!value)throw new Error(message);};

export async function checkReaderProtocol(){
 const frame=document.createElement('iframe');
 const html='<main><p id="reader-status" role="status"></p><ol><li><a href="/marathon.html?level=2&try=coils" data-guide-action="coils">Show coils</a></li><li><a href="/marathon.html?level=2&try=look" data-guide-action="look">Look</a></li></ol><a id="external" href="https://example.org/evidence" rel="noreferrer">Evidence</a><a id="local" href="/guide.html">Guide</a><a id="fragment" href="#part">Section</a><a id="email" href="mailto:example@example.org">Email</a></main>';
 frame.src=location.href;
 const loaded=new Promise<void>(resolve=>frame.addEventListener('load',()=>resolve(),{once:true}));document.body.append(frame);await loaded;
 const reader=frame.contentWindow!,doc=reader.document;doc.body.innerHTML=html;
 const packets:{type:string;requestId?:string;action?:string}[]=[];
 const listener=(event:MessageEvent)=>{if(event.source===reader)packets.push(event.data);};window.addEventListener('message',listener);
 try{
  // Run the reader in its own realm so real postMessage identifies the iframe as sender.
  const script=doc.createElement('script');script.textContent=[...document.scripts].find(script=>script.textContent?.includes('AtomBrowserFixture'))!.textContent;doc.head.append(script);
  const status=()=>doc.getElementById('reader-status')!.textContent;
  const nextPacket=async()=>{for(let i=0;i<50&&packets.length===0;i++)await new Promise(resolve=>setTimeout(resolve,10));check(packets.length,'Reader did not message its actual parent');return packets.shift()!;};
  const reply=(requestId:string,status:string,source:Window=window,origin=location.origin,message?:string)=>reader.dispatchEvent(new MessageEvent('message',{source,origin,data:{type:'mass-spinner:guide-result',requestId,status,message}}));
  const click=(action:string)=>doc.querySelector<HTMLAnchorElement>(`[data-guide-action="${action}"]`)!.click();
  check(packets.length===0,'Reader must not handshake on startup');
  reply('','rejected',window,location.origin,'Unsolicited receipt');check(status()==='','Unsolicited receipt acquired a request');
  const readerURL=reader.location.href;click('coils');const first=await nextPacket();
  check(first.type==='mass-spinner:guide-action'&&first.action==='coils'&&first.requestId,'Action identity missing');
  reply(first.requestId!,'waiting');const waiting=status();check(waiting?.includes('Waiting'),'Waiting receipt ignored');
  check(doc.getElementById('reader-status')!.closest('li'),'Feedback escaped its instruction');
  reply(first.requestId!,'executed',reader);reply(first.requestId!,'executed',window,'https://other.example');reply('stale','executed');
  check(status()===waiting,'Untrusted receipt replaced current feedback');
  click('look');const second=await nextPacket();check(second.requestId!==first.requestId,'Request IDs reused');check(status()==='','New action retained previous feedback');
  reply(second.requestId!,'not-a-status',window,location.origin,'Invalid outcome');check(status()==='','Invalid status acquired feedback');
  reply(second.requestId!,'waiting');reply(first.requestId!,'rejected',window,location.origin,'Old rejection');check(status()===waiting,'Stale action overwrote newer feedback');
  reply(second.requestId!,'rejected',window,location.origin,'Unavailable');reply(second.requestId!,'executed');reply(second.requestId!,'waiting');check(status()==='Unavailable','Late receipt reopened completed request');
  click('coils');const third=await nextPacket();check(status()==='','New action retained previous rejection');
  reply(third.requestId!,'rejected');check(status()==='The simulator cannot apply this action.','Default rejection missing');
  click('look');const fourth=await nextPacket();reply(fourth.requestId!,'waiting');check(status()?.includes('calculated run'),'Waiting outcome lost its calculation state');
  reply(fourth.requestId!,'executed');reply(fourth.requestId!,'waiting');check(status()==='','Successful action reopened after late waiting receipt');
  reader.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data:{type:'mass-spinner:guide-ready',capability:'old-capability',instance:'old-receiver'}}));
  await new Promise(resolve=>setTimeout(resolve,10));check(packets.length===0,'Old readiness handshake replayed an action');
  check(reader.location.href===readerURL,'Embedded action navigated its reader');
  check((doc.getElementById('external') as HTMLAnchorElement).target==='_blank','Embedded citation must open separately');
  check((doc.getElementById('external') as HTMLAnchorElement).rel==='noreferrer noopener','Citation lost opener isolation');
  for(const id of ['local','fragment','email'])check((doc.getElementById(id) as HTMLAnchorElement).target==='','Local reading link intercepted');
  const modified:boolean[]=[];doc.addEventListener('click',event=>{modified.push(event.defaultPrevented);event.preventDefault();});
  const link=doc.querySelector<HTMLAnchorElement>('[data-guide-action="look"]')!;
  for(const key of ['ctrlKey','metaKey','shiftKey','altKey'])link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,[key]:true}));
  check(modified.length===4&&modified.every(value=>!value),'Modified click lost native behavior');
  const escape=new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});doc.dispatchEvent(escape);
  check(escape.defaultPrevented,'Embedded Escape retained native handling');check((await nextPacket()).type==='mass-spinner:guide-close','Embedded Escape did not close reader');
  check(packets.length===0&&reader.location.href===readerURL,'Escape navigated or duplicated simulator messages');
  return {emailTarget:(doc.getElementById('email') as HTMLAnchorElement).target};
 }finally{window.removeEventListener('message',listener);frame.remove();}
}

export function checkInactiveDefaults(){
 document.body.innerHTML='<input id="fuel-currentA" type="number" value="0.03"><input id="fuel-durationS" type="number" value="1"><input id="fuel-thermal-thicknessMm" type="number" value="1" disabled><input id="fuel-thermal-gasConductivityWMK" type="number" value="0.1" disabled><select id="fuel-thermal-resolution" disabled><option value="interactive">Interactive</option></select>';
 const {controls}=captureGuideDefaults(document);
 check(controls['fuel-thermal-thicknessMm']===1&&controls['fuel-thermal-gasConductivityWMK']===.1&&controls['fuel-thermal-resolution']==='interactive','Inactive spatial inputs disappeared from captured defaults');
}

export function standaloneCitation(){
 const link=document.createElement('a');link.href='https://example.org/evidence';link.rel='noreferrer';link.textContent='Evidence';document.body.append(link);
 setupGuideReader(window);
 const observed={target:link.target,rel:link.rel};link.remove();return observed;
}
