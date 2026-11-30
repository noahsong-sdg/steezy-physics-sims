import {expect,type Page} from '@playwright/test';
const components=['core','drums','pipes','exchanger','cycle','power','shield'];
export async function openAntaresComponent(page:Page,id:string){
 const target=components.indexOf(id)+1;
 if(target===0)throw new Error(`Unknown component: ${id}`);
 const current=Number((await page.locator('#onboarding-current').innerText()).split(' / ')[0]);
 for(let step=current;step!==target;step+=step<target?1:-1)await page.locator(step<target?'#onboarding-next':'#onboarding-back').click();
 if(await page.locator('#assembly').isVisible())await page.locator('#assembly').click();
 await expect(page.locator('#onboarding-current')).toContainText(`${target} / 11`);
}
