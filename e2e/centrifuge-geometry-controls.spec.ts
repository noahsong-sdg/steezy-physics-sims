import {test,expect} from '@playwright/test';

test.use({deviceScaleFactor:1});

test('geometry changes keep the 3D vessel and plot guidance usable',async({page},info)=>{
 test.setTimeout(240_000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/?level=2');
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('button',{name:'Controls',exact:true}).click();
 const section=page.locator('#fuel-controls details').filter({has:page.locator('summary').filter({hasText:'Geometry & gas'})});
 await section.locator('summary').click();
 for(const [name,value]of [['Vessel radius','.22'],['Vessel length','1.55'],['Vessel radius','.23']] as const){
  await page.getByRole('button',{name:`Set the exact value of ${name}`,exact:true}).click();
  const control=page.getByRole('spinbutton',{name:`${name} (m)`,exact:true});await control.fill(value);await control.press('Enter');
  await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
  await expect(page.locator('#fuel-render .apparatus-frame canvas')).toBeVisible();
  await expect(page.locator('#fuel-render')).not.toContainText('3D unavailable');
 }
 await page.getByRole('button',{name:'Close Controls',exact:true}).click();
 await page.locator('#fuel-motion-time').press('End');
 for(const checked of [false,true]){
  await page.locator('#fuel-equilibrium-reference').setChecked(checked);
  await expect(page.locator('#fuel-motion-time')).toHaveValue('1');
 }
 await page.getByRole('button',{name:'Plots',exact:true}).click();
 await page.locator('#fuel-plot').selectOption('profile');
 await expect(page.locator('#fuel-plot-control-help')).toContainText('Feed fraction does not directly scale');
 await page.locator('#fuel-plot').selectOption('gasPressure');
 await expect(page.locator('#fuel-plot-control-help')).toContainText('ideal-gas law');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await info.attach('geometry-and-plot-guidance',{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});
