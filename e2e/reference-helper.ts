import {expect,type Page} from '@playwright/test';

/** Retain the study attribution without advertising an unpublished campaign as a live resource. */
export async function expectRetainedReference(page:Page,name:string){
 await expect(page.locator('main')).toContainText(name);
 await expect(page.getByRole('link',{name,exact:true})).toHaveCount(0);
}
