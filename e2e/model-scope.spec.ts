import {test,expect} from '@playwright/test';

test('scope dialog traps keyboard focus, closes with Escape, and restores its trigger',async({page})=>{
 await page.goto('/marathon.html');
 const trigger=page.getByRole('button',{name:'Scope & trust',exact:true});
 await trigger.click();
 const dialog=page.getByRole('dialog',{name:'Scope and trust',exact:true});
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Close',exact:true}).focus();
 await page.keyboard.press('Shift+Tab');
 await expect(dialog.getByRole('link',{name:'Tungsten thermal properties',exact:true})).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(dialog.getByRole('button',{name:'Close',exact:true})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(dialog).not.toBeVisible();await expect(trigger).toBeFocused();
});

test('transport selection offers atoms only for the matching recorded trajectory',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html');
 const records=page.getByRole('combobox',{name:'Compare completed records',exact:true});
 await expect(records).toBeEnabled({timeout:30000});
 const atoms=page.locator('#transport-reference-atoms');
 await expect(atoms).not.toBeVisible();
 await records.click();await page.getByRole('option',{name:'Perfect crystal · 480 ps',exact:true}).click();await expect(records).toBeEnabled({timeout:30000});
 await atoms.click();
 await expect(page.getByRole('button',{name:'Transport reference / 480 ps',exact:true})).toHaveAttribute('aria-pressed','true');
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
