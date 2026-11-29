import type {CoulombIon} from './coulomb.js';
import type {Particle,Vec} from './physics.js';
import type {DoublewellModel} from './doublewell-orbits.js';
import {instantiateParticles,type CoulombBatchKernel} from './rust-coulomb.js';
type Ion=CoulombIon&Particle&{active:boolean};
export interface ResidentSteps {
 readonly statistics:{bulkParticleSteps:number;boundaryParticleSteps:number;stateBytes:number};
 attach(ions:Ion[]):void;
 advance(dt:number,model:DoublewellModel,periodic:boolean):Float64Array;
 write(ion:Ion,particle:Particle):void;
 deactivate(ion:Ion):void;
}
/** Bind one ensemble for this kernel's lifetime. Views expire on disposal. */
export async function createResidentParticles(bytes:Uint8Array,source:string,binarySHA256:string):Promise<CoulombBatchKernel>{
 const e=await instantiateParticles(bytes,source);
 let disposed=false,bound=false,pending=false,n=0,state=0,work=0,output=0,control=0,flags=0,count=0;
 let indices=new WeakMap<CoulombIon,number>();
 const alive=()=>{if(disposed)throw new Error('The resident particle kernel is disposed.');};
 const check=(code:number)=>{if(code)throw new Error('Rust rejected a resident particle step or collision.');};
 const view=(pointer:number,length:number)=>new Float64Array(e.memory.buffer,pointer,length);
 const index=(ion:CoulombIon)=>{const i=indices.get(ion);if(i===undefined)throw new Error('The ion does not belong to this resident ensemble.');return i;};
 const kernel:CoulombBatchKernel={provenance:{backend:'rust-wasm-resident-v1',binarySHA256},
  resident:{
   get statistics(){alive();if(!bound)throw new Error('Bind particles before reading resident statistics.');const s=view(flags,n+2);return {bulkParticleSteps:s[n],boundaryParticleSteps:s[n+1],stateBytes:9*n*8};},
   attach(ions){
    alive();if(bound)throw new Error('A resident kernel binds one ensemble.');
    if(new Set(ions).size!==ions.length)throw new Error('Resident particles must be distinct.');
    n=ions.length;state=e.mass_particles_alloc(9*n);work=e.mass_particles_alloc(3+5*Math.floor(n/2));
    output=e.mass_particles_alloc(7*Math.floor(n/2));control=e.mass_particles_alloc(7);flags=e.mass_particles_alloc(n+2);bound=true;
    const data=view(state,9*n);
    ions.forEach((p,i)=>{
     indices.set(p,i);data.set([p.massU,p.chargeState,...p.position,...p.velocity,Number(p.active)],9*i);
     p.position=view(state+8*(9*i+2),3) as unknown as Vec;p.velocity=view(state+8*(9*i+5),3) as unknown as Vec;
    });
   },
   advance(dt,m,periodic){
    alive();if(!bound||pending)throw new Error('Bind particles and commit collisions before a resident step.');
    view(control,7).set([dt,m.radius,m.length,m.magneticT,m.voltage,m.quadraticShape,Number(periodic)]);
    check(e.mass_resident_advance(state,9*n,control,7,flags,n+2));return view(flags,n);
   },
   write(ion,p){alive();const i=index(ion),position=view(state+8*(9*i+2),3),velocity=view(state+8*(9*i+5),3);position.set(p.position);velocity.set(p.velocity);ion.position=position as unknown as Vec;ion.velocity=velocity as unknown as Vec;},
   deactivate(ion){alive();view(state,9*n)[9*index(ion)+8]=0;},
  },
  scatter(ions,order,density,log,dt,random){
   alive();if(!bound||pending)throw new Error('Bind particles and commit the preceding resident collision.');
   count=Math.floor(order.length/2);if(count>Math.floor(n/2))throw new Error('The resident collision batch exceeds its ensemble.');
   const input=view(work,3+5*count),result=view(output,7*count);input.set([density,log,dt]);
   for(let i=0;i<count;i++)input.set([index(ions[order[2*i]]),index(ions[order[2*i+1]]),0,0,0],3+5*i);
   check(e.mass_resident_collide(state,9*n,work,input.length,output,result.length,0));
   for(let i=0;i<count;i++)if(result[7*i+6]!==0)for(let j=0;j<3;j++){
    const u=random();if(!Number.isFinite(u)||u<0||u>=1)throw new Error('Collision RNG must return uniform values in [0,1).');input[3+5*i+2+j]=u;
   }
   check(e.mass_resident_collide(state,9*n,work,input.length,output,result.length,1));pending=true;return result;
  },
  commit(){alive();if(!pending)throw new Error('There is no resident collision to commit.');check(e.mass_resident_collide(state,9*n,work,3+5*count,output,7*count,2));pending=false;},
  dispose(){if(disposed)return;if(bound)for(const [p,length]of [[state,9*n],[work,3+5*Math.floor(n/2)],[output,7*Math.floor(n/2)],[control,7],[flags,n+2]])e.mass_particles_free(p,length);indices=new WeakMap();disposed=true;},
 };
 return kernel;
}
