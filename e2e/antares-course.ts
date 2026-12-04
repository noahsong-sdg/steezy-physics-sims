import {expect,type Page} from '@playwright/test';
export async function openAntaresComponent(page:Page,id:string){
 if(!/antares-reactor(?:\.html)?$/.test(new URL(page.url()).pathname))await page.goto('/antares-reactor.html');
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#reactor-component').selectOption(id);
 await expect(page.locator('#reactor-component')).toHaveValue(id);
}

export async function openMaterialsChapter(page:Page,name:string){
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('navigation',{name:'Materials chapters'}).getByRole('link',{name,exact:true}).click();
}
