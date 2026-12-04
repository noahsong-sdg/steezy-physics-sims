/** Closed, constant-property ideal-gas cycle. SI units; generic teaching inputs. */
export type CycleInput={coldK:number;hotK:number;pressurePa:number;ratio:number;massKgS:number;compressorEfficiency:number;turbineEfficiency:number;effectiveness:number;recuperatorLoss:number;heaterLoss:number;coolerLoss:number;sourceResistance:number;materialLimitK:number};
export const NITROGEN={cp:1040,gamma:1.4} as const;
export const DEFAULT_CYCLE:CycleInput={coldK:300,hotK:1000,pressurePa:300000,ratio:3,massKgS:.1,compressorEfficiency:.8,turbineEfficiency:.85,effectiveness:.75,recuperatorLoss:.02,heaterLoss:.02,coolerLoss:.02,sourceResistance:.002,materialLimitK:1200};

export function recuperatedCycle(p:CycleInput){
 const positive=['coldK','hotK','pressurePa','massKgS','materialLimitK'] as const;
 for(const key of positive)if(!Number.isFinite(p[key])||p[key]<=0)throw new RangeError(`${key} must be positive.`);
 if(!Number.isFinite(p.ratio)||p.ratio<=1)throw new RangeError('Compressor pressure ratio must exceed one.');
 for(const key of ['compressorEfficiency','turbineEfficiency'] as const)if(!Number.isFinite(p[key])||p[key]<=0||p[key]>1)throw new RangeError(`${key} must be in (0, 1].`);
 if(!Number.isFinite(p.effectiveness)||p.effectiveness<0||p.effectiveness>1)throw new RangeError('Effectiveness must be in [0, 1].');
 for(const key of ['recuperatorLoss','heaterLoss','coolerLoss'] as const)if(!Number.isFinite(p[key])||p[key]<0||p[key]>=1)throw new RangeError(`${key} must be in [0, 1).`);
 if(!Number.isFinite(p.sourceResistance)||p.sourceResistance<0)throw new RangeError('Source resistance must be nonnegative.');
 const {cp,gamma}=NITROGEN,a=(gamma-1)/gamma;
 const pressure=[p.pressurePa,p.pressurePa*p.ratio,0,0,0,0];
 pressure[2]=pressure[1]*(1-p.recuperatorLoss);
 pressure[3]=pressure[2]*(1-p.heaterLoss);
 pressure[5]=pressure[0]/(1-p.coolerLoss);
 pressure[4]=pressure[5]/(1-p.recuperatorLoss);
 if(pressure[3]<=pressure[4])throw new RangeError('Pressure losses leave no turbine expansion.');
 const compressorK=p.coldK+(p.coldK*p.ratio**a-p.coldK)/p.compressorEfficiency;
 if(compressorK>=p.hotK)throw new RangeError('Heater inlet must be colder than turbine inlet. Reduce pressure ratio or increase hot-side temperature.');
 const turbineK=p.hotK-p.turbineEfficiency*(p.hotK-p.hotK*(pressure[4]/pressure[3])**a);
 const recoveredK=p.effectiveness*Math.max(0,turbineK-compressorK);
 const temperatures=[p.coldK,compressorK,compressorK+recoveredK,p.hotK,turbineK,turbineK-recoveredK];
 const capacity=p.massKgS*cp,compressorW=capacity*(compressorK-p.coldK),turbineW=capacity*(p.hotK-turbineK);
 const heatW=capacity*(temperatures[3]-temperatures[2]),rejectedW=capacity*(temperatures[5]-temperatures[0]),netW=turbineW-compressorW;
 const resistanceTemperatureK=p.hotK+heatW*p.sourceResistance;
 const gasConstant=cp*(1-1/gamma);
 const states=temperatures.map((temperatureK,i)=>({number:i+1,temperatureK,pressurePa:pressure[i],enthalpyJKg:cp*temperatureK,entropyJKgK:cp*Math.log(temperatureK/p.coldK)-gasConstant*Math.log(pressure[i]/p.pressurePa)}));
 return {states,compressorW,turbineW,netW,heatW,rejectedW,recoveredW:capacity*recoveredK,recuperationAvailable:turbineK>compressorK,efficiency:netW/heatW,carnotBound:1-p.coldK/p.hotK,balanceW:heatW-rejectedW-netW,resistanceTemperatureK,materialMarginK:p.materialLimitK-resistanceTemperatureK};
}
