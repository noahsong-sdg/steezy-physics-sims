import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('live fixed-source worker adds both radiation cases and rejects a changed source',async({page})=>{
 test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html?machine=source');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:30000});
 await page.getByRole('tab',{name:'Settings',exact:true}).click();
 for(const backing of ['copper','stainless316']){
  await page.locator('#coupled-radiation').selectOption(backing);
  await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:90000});
  const pending=page.waitForEvent('download');await page.locator('#coupled-export').click();
  const download=await pending,path=await download.path();expect(path).toBeTruthy();
  const result=JSON.parse(await readFile(path!,'utf8'));
  expect(result.config.radiationBacking).toBe(backing);expect(result.config.backingCells).toBe(64);
  expect(result.radiation.backing).toBe(backing);expect(result.radiation.maxRelativeSourceDrift).toBeLessThan(1e-6);
  expect(result.final.energy.transportDepositedJ).toBeCloseTo(10*result.radiation.totalW,10);
  expect(Math.abs(result.final.energy.thermalResidualJ)).toBeLessThan(1e-6);
  expect(Math.abs(result.final.energy.beamResidualJ)).toBeLessThan(1e-6);
 }
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#fusion-beamEnergyKeV').press('ArrowRight');
 await expect(page.locator('#coupled-export')).toBeDisabled();
 await expect(page.locator('#coupled-status')).toContainText('requires the recorded',{timeout:30000});
 expect(errors).toEqual([]);
});
