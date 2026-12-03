import {expect,type Page} from '@playwright/test';

/** Wait for a validated selected record before checking its numerical output. */
export async function waitForTransportRecord(page:Page,key:string,expectedFile:string){
 const select=page.locator('#transport-select');
 await expect(select).toBeEnabled({timeout:30000});
 await expect(select).toHaveValue(key,{timeout:30000});
 await expect(page.locator('#transport-record')).toBeVisible({timeout:30000});
 await expect(page.locator('#transport-download')).toHaveAttribute('href',`/data/${expectedFile}`,{timeout:30000});
}

export async function selectTransportRecord(page:Page,key:string,expectedFile:string){
 await page.locator('#transport-select').selectOption(key);
 await waitForTransportRecord(page,key,expectedFile);
}
