import {test,expect} from '@playwright/test';

test('SALAMANDER is a fixed-condition comparison, separate from live beam controls',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html?machine=source');
 await expect(page.getByRole('combobox',{name:'Radiation heating',exact:true})).toHaveCount(0);
 const response=await page.request.get('/marathon-reference/salamander-beam-target.json');expect(response.ok()).toBe(true);
 const data=await response.json();expect(data.cases).toHaveLength(2);
 expect(errors).toEqual([]);
});
