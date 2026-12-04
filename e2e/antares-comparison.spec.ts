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
