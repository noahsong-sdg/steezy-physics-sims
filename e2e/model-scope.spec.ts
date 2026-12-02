import {test,expect} from '@playwright/test';

test('beam-target scope separates numerical verification from hardware calibration',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html?machine=source');await expect(page.locator('#fusion-apparatus canvas')).toBeVisible({timeout:30_000});
 await page.getByRole('button',{name:'Scope & trust',exact:true}).click();
 const scope=page.getByRole('dialog',{name:'Scope and trust',exact:true});await expect(scope).toBeVisible();
 await expect(scope).toContainText('Rust/WASM');await expect(scope).toContainText('3D beam hot spots');
 await expect(scope).toContainText('Measured neutron yield curves');
 for(const heading of ['What this solves','Numerical verification','What is omitted','What would calibrate it'])await expect(scope.getByRole('heading',{name:heading,exact:true})).toBeVisible();
 expect(await scope.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);expect(errors).toEqual([]);
});
