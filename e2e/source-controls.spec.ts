import {test,expect} from '@playwright/test';
import {mountBrowserFixture} from './browser-modules.js';
const state=(page:import('@playwright/test').Page)=>page.evaluate(()=>AtomBrowserFixture.modules.fixture.state());
test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/source-controls.ts');await page.evaluate(()=>AtomBrowserFixture.modules.fixture.mount());});
test('physical source ranges preserve stored setpoints when beam and target switch off',async({page})=>{
 const current=page.getByRole('slider',{name:'D⁺ beam current'});
 await expect(current).toHaveAttribute('aria-valuetext','0.01 A');await current.fill('-1');expect((await state(page)).config.beamCurrentA).toBe(.1);
 await expect(current).toHaveAttribute('aria-valuetext','0.1 A');
 const area=page.getByRole('slider',{name:'Beam area on target'});await area.fill('-3');await expect(area).toHaveAttribute('aria-valuetext','0.001 m²');
 await page.getByRole('checkbox',{name:'Beam enabled'}).uncheck();expect((await state(page)).result.beamPowerW).toBe(0);await expect(current).toBeDisabled();
 await page.getByRole('checkbox',{name:'Beam enabled'}).check();expect((await state(page)).config.beamCurrentA).toBe(.1);
 await page.getByRole('checkbox',{name:'Target enabled'}).uncheck();const off=await state(page);expect(off.result.neutronRateS).toBe(0);expect(off.result.beamPowerW).toBeGreaterThan(0);
});
test('source errors invalidate export and recover to the current accepted result',async({page})=>{
 await page.getByRole('slider',{name:'D⁺ laboratory energy'}).fill('500');await page.getByRole('slider',{name:'Li/T formula-unit column density'}).fill('23');expect((await state(page)).result).not.toBeNull();
 await page.getByRole('slider',{name:'D⁺ laboratory energy'}).fill('20');expect((await state(page)).result).toBeNull();await expect(page.getByRole('status',{name:'Source calculation'})).not.toBeEmpty();await expect(page.getByRole('button',{name:'Export source'})).toBeDisabled();
 await page.getByRole('slider',{name:'Li/T formula-unit column density'}).fill('21');expect((await state(page)).result.neutronRateS).toBeGreaterThan(0);await expect(page.getByRole('status',{name:'Source calculation'})).toBeEmpty();await expect(page.getByRole('button',{name:'Export source'})).toBeEnabled();
});
test('one relocated exposure control drives source totals',async({page})=>{
 const exposure=page.getByRole('region',{name:'Exposure'}).getByRole('slider',{name:'Exposure duration'});await expect(page.getByRole('slider',{name:'Exposure duration'})).toHaveCount(1);
 const rate=(await state(page)).result.neutronRateS;await exposure.fill('25');const after=await state(page);expect(after.config.exposureS).toBe(25);expect(after.result.totalNeutrons).toBe(rate*25);await expect(exposure).toHaveAttribute('aria-valuetext','25 s');
});
test('material stopping couples loading and retains the separate linear setpoints',async({page})=>{
 const model=page.getByRole('combobox',{name:'Stopping model'});await model.selectOption('linear');
 const column=page.getByRole('slider',{name:'Tritium column density',exact:true});await column.fill('22.3');await page.getByRole('slider',{name:'Specified energy-loss fraction'}).fill('0.35');
 await expect(page.getByRole('slider',{name:'Li/T formula-unit column density'})).toBeHidden();await model.selectOption('geant4-bragg');await expect(column).toBeHidden();
 await page.getByRole('slider',{name:'Initial tritium site fraction'}).fill('0.25');let current=await state(page);expect(current.result.config.targetColumnM2).toBe(2.5e20);expect(current.result.siteColumnM2).toBe(1e21);expect(current.config).not.toHaveProperty('tritiumSiteFraction');
 const exit=current.result.exitEnergyKeV;await page.getByRole('checkbox',{name:'Target enabled'}).uncheck();current=await state(page);expect(current.result.exitEnergyKeV).toBe(exit);expect(current.result.siteColumnM2).toBe(1e21);await expect(page.getByRole('slider',{name:'Initial tritium site fraction'})).toBeDisabled();
 await page.getByRole('checkbox',{name:'Target enabled'}).check();await model.selectOption('linear');current=await state(page);expect(current.config.targetColumnM2).toBe(10**22.3);expect(current.config.stoppingFraction).toBe(.35);
});
test('beam energy and current controls drive computed power',async({page})=>{
 const before=(await state(page)).result.beamPowerW;await page.getByRole('slider',{name:'D⁺ beam current'}).fill('-1');const changed=(await state(page)).result.beamPowerW;expect(changed).not.toBe(before);await page.getByRole('slider',{name:'D⁺ laboratory energy'}).fill('200');expect((await state(page)).result.beamPowerW).not.toBe(changed);expect((await state(page)).config.beamEnergyKeV).toBe(200);
});
test('export contains the accepted current source calculation',async({page})=>{
 await page.getByRole('slider',{name:'D⁺ beam current'}).fill('-1');const expected=(await state(page)).result;const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export source'}).click();const download=await pending;const {readFile}=await import('node:fs/promises');const exported=JSON.parse(await readFile((await download.path())!,'utf8'));expect(exported).toEqual({schemaVersion:1,...expected});
});

test('constant scientific plots retain SI magnitude including the Gaussian inertia diagnostic',async({page})=>{
 for(const value of [2e-23,-2e-23,null]){
  const result=await page.evaluate(value=>AtomBrowserFixture.modules.fixture.constantPlot(value),value);
  expect(new Set(result.values).size).toBe(1);expect(result.ticks).toHaveLength(5);const actual=result.values[0];
  for(const tick of result.ticks)expect(Math.abs(tick-actual)).toBeLessThan(.2*Math.abs(actual));
 }
 const zero=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.constantPlot(0));expect(zero.ticks).toEqual([-1,-.5,0,.5,1]);
});
