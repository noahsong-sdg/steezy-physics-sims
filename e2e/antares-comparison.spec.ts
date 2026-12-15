import {test,expect} from '@playwright/test';

test('selected transport calculation exposes both paths and updates with the record',async({page})=>{
 await page.goto('/antares-materials.html#material-heat-flow');
 const select=page.locator('#transport-select');
 await expect(select).toBeEnabled({timeout:30000});
 await page.locator('#transport-worked-calculation > summary').click();
 const terms=page.locator('#transport-worked-terms');
 await expect(terms).toContainText('1 eV/ps = 1.602176634 × 10⁻⁷ W');
 await expect(terms).toContainText('Path 1:');
 await expect(terms).toContainText('Path 2:');
 await expect(terms).toContainText('P/(2A)');
 await expect(page.locator('#transport-download')).toHaveAttribute('href','/data/antares-sic-transport-l12-1920ps.json');
 await expect(terms).toContainText('Mean κ = (κ1 + κ2)/2 = 4.227 W/(m K)');
 await select.selectOption('l12vacancy1920');
 await expect(select).toBeEnabled({timeout:30000});
 await expect(page.locator('#transport-download')).toHaveAttribute('href','/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json');
 await expect(terms).toContainText('4.386');
 await expect(terms).toContainText('mean of the two estimates, not their gradients');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});


test('a failed transport selection preserves the kept record and withholds stale comparisons until recovery',async({page})=>{
 await page.goto('/antares-materials.html#material-heat-flow');
 const select=page.locator('#transport-select');
 await expect(select).toBeEnabled({timeout:30000});
 const comparison=page.locator('#transport-comparison');
 await comparison.locator('summary').first().click();
 const keep=comparison.getByRole('button',{name:'Keep the current full profile',exact:true});
 await keep.click();
 let failRequest!:()=>void;
 const held=new Promise<void>(resolve=>{failRequest=resolve;});
 const vacancy='**/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json';
 await page.route(vacancy,async route=>{await held;await route.fulfill({status:503,body:'Unavailable'});});
 await select.selectOption('l12vacancy1920');
 await expect(keep).toBeDisabled();
 await expect(comparison.getByRole('status')).toContainText('Loading the current record. Kept:');
 await expect(comparison.getByRole('img',{name:'Full mean temperature profiles on common angstrom and kelvin axes'})).toBeHidden();
 failRequest();
 await expect(select).toBeEnabled({timeout:30000});
 await expect(comparison.getByRole('status')).toContainText('The current record could not be loaded. Kept:');
 await expect(keep).toBeDisabled();
 await expect(comparison.getByRole('img',{name:'Full mean temperature profiles on common angstrom and kelvin axes'})).toBeHidden();
 await select.selectOption('l12extended');
 await expect(select).toBeEnabled({timeout:30000});
 await expect(comparison.getByRole('img',{name:'Full mean temperature profiles on common angstrom and kelvin axes'})).toBeVisible();
 const conditions=comparison.getByRole('region',{name:'Record conditions and source hashes. Scroll horizontally on narrow screens'});
 await expect(conditions.getByRole('table')).toContainText('1,920 ps');
 await expect(conditions.getByRole('table')).toContainText('480 ps');
 await conditions.getByText('Kept source record and hashes',{exact:true}).click();
 await conditions.getByText('Current source record and hashes',{exact:true}).click();
 await expect(conditions.getByRole('link',{name:'Download Perfect crystal · 1,920 ps'})).toHaveAttribute('href','/data/antares-sic-transport-l12-1920ps.json');
 await expect(conditions.getByRole('link',{name:'Download Perfect crystal · 480 ps'})).toHaveAttribute('href','/data/antares-sic-transport-l12-480ps.json');
 await comparison.getByRole('button',{name:'Clear the kept profile',exact:true}).click();
 await expect(comparison.getByRole('img',{name:'Full mean temperature profiles on common angstrom and kelvin axes'})).toBeHidden();
 await expect(comparison.getByRole('button',{name:'Clear the kept profile',exact:true})).toBeDisabled();
});
