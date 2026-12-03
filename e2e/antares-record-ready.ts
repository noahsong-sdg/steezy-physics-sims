import {openMaterialsChapter} from './antares-course.js';
import {expect,type Page} from '@playwright/test';

/** Wait for a validated selected record before checking its numerical output. */
export async function selectTransportRecord(page:Page,key:string,expectedFile:string){
 await openMaterialsChapter(page,'Derive and measure heat flow');
 const select=page.locator('#transport-select');
 await select.selectOption(key);
 await expect(select).toBeEnabled({timeout:30000});
 await expect(page.locator('#transport-record')).toBeVisible({timeout:30000});
 await expect(page.locator('#transport-download')).toHaveAttribute('href',`/data/${expectedFile}`);
}
