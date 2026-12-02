import {test,expect} from '@playwright/test';

test('SALAMANDER is a fixed-condition scope comparison, separate from live beam controls',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html?machine=source');
 await page.getByRole('button',{name:'Scope & trust',exact:true}).click();
 const scope=page.getByRole('dialog',{name:'Scope and trust',exact:true});
 await expect(scope).toContainText('Fixed-condition SALAMANDER numerical comparison: 100 keV, 10 mA over 0.01 m²');
 await expect(scope).toContainText('copper 314.150510 K; stainless steel 316 314.150510 K');
 await scope.getByRole('button',{name:'Close',exact:true}).click();
 await expect(page.getByRole('combobox',{name:'Radiation heating',exact:true})).toHaveCount(0);
 const response=await page.request.get('/marathon-reference/salamander-beam-target.json');expect(response.ok()).toBe(true);
 const data=await response.json();expect(data.cases).toHaveLength(2);
 expect(errors).toEqual([]);
});
