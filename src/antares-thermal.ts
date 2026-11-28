/** Generic steady slab and reversible heat-engine teaching model. */
export const THERMAL_ASSUMPTIONS={heatW:50_000,lengthM:.01,areaM2:.1,sinkK:300,limitK:1100} as const;

export function thermalCase(conductivity:number,hotK:number){
 if(!Number.isFinite(conductivity)||conductivity<10||conductivity>100)throw new RangeError('Conductivity must be 10–100 W/(m K).');
 if(!Number.isFinite(hotK)||hotK<500||hotK>1100)throw new RangeError('Hot-side temperature must be 500–1100 K.');
 const a=THERMAL_ASSUMPTIONS,dropK=a.heatW*a.lengthM/(conductivity*a.areaM2);
 const fuelK=hotK+dropK,efficiencyBound=1-a.sinkK/hotK,workBoundW=a.heatW*efficiencyBound;
 return {dropK,fuelK,marginK:a.limitK-fuelK,efficiencyBound,workBoundW,rejectedMinimumW:a.heatW-workBoundW};
}
