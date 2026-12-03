import {openMaterialsChapter} from './antares-course.js';
import {test,expect} from '@playwright/test';

test('transport selection offers atoms only for the matching recorded trajectory',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html#material-heat-flow');
 const records=page.getByRole('combobox',{name:'Compare completed records',exact:true});
 await expect(records).toBeEnabled({timeout:30000});
 const atoms=page.getByRole('region',{name:'Selected transport record',exact:true}).getByRole('button',{name:'View selected record atoms',exact:true});
 await expect(atoms).not.toBeVisible();
 await records.click();await page.getByRole('option',{name:'Perfect crystal · 480 ps',exact:true}).click();await expect(records).toBeEnabled({timeout:30000});
 await atoms.click();
 await expect(page.getByRole('button',{name:'Transport reference / 480 ps',exact:true})).toHaveAttribute('aria-pressed','true');
 await openMaterialsChapter(page,'Derive and measure heat flow');
 await records.click();await page.getByRole('option',{name:'Carbon vacancy · 1,920 ps',exact:true}).click();await expect(records).toBeEnabled({timeout:30000});
 await atoms.click();
 await expect(page.getByRole('button',{name:'Carbon vacancy / 1920 ps',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(errors).toEqual([]);
});

test('exact numeric entry opens from the keyboard and cancels without changing the slider',async({page})=>{
 await page.goto('/marathon.html');
 const value=page.getByRole('button',{name:'Set the exact value of Axial magnetic field',exact:true});
 await value.focus();await page.keyboard.press('Enter');
 const entry=page.getByRole('spinbutton',{name:'Axial magnetic field (T)',exact:true});
 await expect(entry).toBeFocused();await entry.fill('1.234');await page.keyboard.press('Escape');
 await expect(entry).not.toBeVisible();await expect(value).toBeFocused();
});
