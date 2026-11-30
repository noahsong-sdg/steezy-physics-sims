import {test,expect,type Page} from '@playwright/test';
async function visibleSelector(page:Page,value:string){
 const select=page.getByRole('combobox',{name:'Select a machine',exact:true});
 await expect(select).toHaveCount(1);await expect(select).toHaveValue(value);
 expect(await select.evaluate(element=>{const r=element.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&element===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);})).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 return select;
}
test('one machine selector opens each workspace with its learning material',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares.html');let select=await visibleSelector(page,'antares');
 await expect(page.locator('.workbench aside, #components, #particle, #atoms, [data-route-stage], [data-route-component]')).toHaveCount(0);
 await expect(page.getByText('01 / Explore the system',{exact:true})).toHaveCount(0);
 await expect(page.locator('#onboarding-current')).toContainText('1 / 11');
 await page.locator('#onboarding-next').click();await expect(page.locator('#lesson-title')).toHaveText('Reactivity control drums');
 await page.locator('#onboarding-back').click();await expect(page.locator('#lesson-title')).toHaveText('Graphite core and TRISO fuel');
 await page.evaluate(()=>scrollTo(0,0));await info.attach('simple-antares-navigation',{body:await page.screenshot(),contentType:'image/png'});
 await select.selectOption('laurelin');await page.waitForURL('**/laurelin.html');select=await visibleSelector(page,'laurelin');
 await expect(page.locator('.pulse-learning')).toHaveCount(1);
 await select.selectOption('source');await page.waitForURL('**/?level=2&machine=source');select=await visibleSelector(page,'source');
 await expect(page.locator('#marathon-apparatus')).toHaveValue('source');
 await page.getByRole('button',{name:'Docs & tutorials',exact:true}).click();
 await expect(page.locator('#window-guide')).toBeVisible();
 await expect(page.frameLocator('#physics-guide-frame').locator('.machine-selector')).toHaveCount(0);
 await select.selectOption('centrifuge');await expect(page.locator('#marathon-apparatus')).toHaveValue('centrifuge');
 await visibleSelector(page,'centrifuge');expect(errors).toEqual([]);
});
test('direct lesson links keep the guided position and standalone documents expose machine selection',async({page})=>{
 await page.goto('/antares.html#thermal-tradeoff');await expect(page.locator('#onboarding-current')).toContainText('11 / 11');
 await page.goto('/antares.html#accelerator-foundations');await expect(page.locator('#onboarding-current')).toContainText('8 / 11');
 await page.goto('/antares.html#material-investigation');await expect(page.locator('#onboarding-current')).toContainText('10 / 11');
 await page.goto('/learn.html');const select=await visibleSelector(page,'');
 await select.selectOption('antares');await page.waitForURL('**/antares.html');await visibleSelector(page,'antares');
});
