import {test,expect} from '@playwright/test';

test('the shared shell opens active machines, preserves each run, and follows browser history',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');const nav=page.getByRole('navigation',{name:'Primary navigation',exact:true});
 await nav.getByRole('link',{name:'Centrifuge',exact:true}).click();await expect(page).toHaveURL(/\/marathon(?:\.html)?$/);
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 const control=page.locator('#fuel-currentA'),initial=await control.inputValue();
 await control.press('ArrowRight');await expect(control).not.toHaveValue(initial);
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const current=await control.inputValue();
 await nav.getByRole('link',{name:'Beam Target',exact:true}).click();await expect(page).toHaveURL(/machine=source/);
 await expect(page.locator('#fusion-apparatus canvas')).toBeVisible();
 await nav.getByRole('link',{name:'Centrifuge',exact:true}).click();await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 await page.goBack();await expect(page.locator('#fusion-apparatus canvas')).toBeVisible();
 await page.goBack();await expect(page.locator('#fuel-render canvas')).toBeVisible();await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 await nav.getByRole('link',{name:'SMES',exact:true}).click();await expect(page).toHaveURL(/\/smes(?:\.html)?(?:#explorer)?$/);
 await expect(page.getByRole('navigation',{name:'SMES views',exact:true})).toBeVisible();
 await expect(page.getByRole('slider',{name:'Smoothing corner',exact:true})).toBeVisible();
 await nav.getByRole('link',{name:'Antares',exact:true}).click();await expect(page.locator('.antares-subjects article')).toHaveCount(3);
 await page.getByRole('link',{name:'Reactor',exact:true}).click();await expect(page.locator('.study-model canvas')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
 await info.attach('active-machine-navigation',{body:await page.screenshot(),contentType:'image/png'});
});

test('legacy simulator links reach the active machine and the scope drawer remains keyboard accessible',async({page})=>{
 await page.goto('/?level=2&machine=source');await expect(page).toHaveURL(/\/marathon(?:\.html)?\?level=2&machine=source$/);
 await expect(page.locator('#fusion-apparatus canvas')).toBeVisible({timeout:30_000});
 const trigger=page.getByRole('button',{name:'Scope & trust',exact:true});await trigger.focus();await trigger.press('Enter');
 const dialog=page.getByRole('dialog',{name:'Scope and trust',exact:true});await expect(dialog).toBeVisible();
 for(const name of ['What this solves','Numerical verification','What is omitted','What would calibrate it'])await expect(dialog.getByRole('heading',{name,exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await expect(dialog).toBeHidden();
 await page.goto('/antares.html#thermal-tradeoff');await expect(page).toHaveURL(/antares-materials(?:\.html)?#thermal-tradeoff$/);
 await expect(page.locator('.study-reading #thermal-tradeoff')).toBeVisible();
 await page.goto('/antares.html#accelerator-foundations');await expect(page.getByRole('img',{name:'Schematic: charged particles bend; neutral particles continue straight',exact:true})).toBeVisible();
});
