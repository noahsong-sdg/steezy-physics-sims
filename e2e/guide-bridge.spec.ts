import {test,expect} from '@playwright/test';

test('machine navigation preserves the accepted centrifuge state and inspector keyboard navigation',async({page,context})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const current=await page.locator('#fuel-currentA').inputValue(),duration=await page.locator('#fuel-durationS').inputValue();
 await page.locator('#fuel-motion-time').press('End');
 const time=await page.locator('#fuel-motion-time').inputValue(),pages=context.pages().length;
 await page.getByRole('tab',{name:'Controls',exact:true}).focus();
 await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toBeFocused();
 await expect(page.getByRole('tabpanel',{name:'Plots',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Beam Target',exact:true}).click();
 await expect(page).toHaveURL(/marathon\.html\?machine=source$/);
 await expect(page.locator('#fusion-apparatus canvas')).toBeVisible();
 await page.getByRole('link',{name:'Plasma Centrifuge',exact:true}).click();
 await expect(page.locator('#fuel-render canvas')).toBeVisible();
 await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 await expect(page.locator('#fuel-durationS')).toHaveValue(duration);
 await expect(page.locator('#fuel-motion-time')).toHaveValue(time);
 await expect(page.locator('#fuel-export')).toBeEnabled();
 expect(context.pages()).toHaveLength(pages);expect(errors).toEqual([]);
});
