import {test, expect} from '@playwright/test';
test('SMES four lazy views, live design handoffs and phone layout', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/smes.html#explorer');
  const views = page.getByRole('navigation', {name:'SMES views'});
  const waveform = page.getByRole('img', {name:'Synchronized cluster load, grid demand, signed storage power and stored energy'});
  await expect(waveform).toBeVisible();
  const before = await waveform.innerHTML();
  await page.getByRole('slider', {name:'Smoothing corner', exact:true}).press('Home');
  await expect.poll(() => waveform.innerHTML()).not.toBe(before);
  const costs = page.getByLabel('Twenty year cost comparison');
  const originalCost = await costs.innerHTML();
  await page.getByRole('slider', {name:'REBCO tape price',exact:true}).press('Home');
  await expect.poll(() => costs.innerHTML()).not.toBe(originalCost);
  for (const name of ['Explorer','Magnet designs','Economic possibilities','Course']) {
    await views.getByRole('link',{name,exact:true}).click();
    await expect(page.getByRole('heading',{level:2}).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await views.getByRole('link',{name:'Magnet designs',exact:true}).click();
  await page.getByRole('button',{name:'Solenoid',exact:true}).click();
  await page.getByRole('button',{name:'MgB₂ solenoid, 10 K',exact:true}).click();
  await page.getByRole('button',{name:'NbTi solenoid, 4.2 K',exact:true}).click();
  await page.getByRole('combobox',{name:'Gallery magnet cost basis'}).selectOption('built-median');
  await page.getByRole('button',{name:'Explore this design',exact:true}).click();
  await expect(page.getByRole('slider',{name:'Peak field',exact:true})).toHaveValue('5.5');
  await expect(page.getByRole('button',{name:'Built-magnet median',exact:true})).toHaveAttribute('aria-pressed','true');
  expect(errors).toEqual([]);
});

test('SMES presentation rail, keyboard, NI limit and frontier', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/smes.html#win-1');
  const rail = page.getByRole('navigation',{name:'Presentation progress'});
  await expect(rail).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#win-2$/);
  await page.keyboard.press('4');
  await expect(page).toHaveURL(/#win-4$/);
  const tau = page.getByRole('slider',{name:'Contact time constant',exact:true}).last();
  await tau.press('End');
  await tau.press('ArrowLeft');
  await expect(page).toHaveURL(/#win-4$/);
  await tau.press('End');
  await expect(page.getByRole('meter')).toHaveAttribute('value','92');
  await page.keyboard.press('PageDown');
  await expect(page).toHaveURL(/#win-5$/);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button',{name:'5 % quantile',exact:true}).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  await page.getByRole('button',{name:'Median',exact:true}).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  for (const key of ['1','2','3','4','5','6','7']) {
    await page.keyboard.press(key);
    await expect(page).toHaveURL(new RegExp(`#win-${key}$`));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.keyboard.press('1');
  await page.getByRole('slider',{name:'Corner frequency',exact:true}).press('Home');
  await page.getByRole('button',{name:'Explore this case →',exact:true}).click();
  expect(Number(await page.getByRole('slider',{name:'Smoothing corner',exact:true}).inputValue())).toBeCloseTo(Math.log(.01),10);
  expect(errors).toEqual([]);
});

test('SMES course predicts before formula and restores answers and notes', async ({page}) => {
  await page.goto('/smes.html#course');
  await expect(page.getByRole('heading',{name:'Where does the missing power go?',exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:'Your prediction',exact:true}).fill('Twice as long needs twice the energy.');
  await page.getByRole('button',{name:'Reveal the relation',exact:true}).click();
  await page.getByRole('spinbutton',{name:'Numerical answer',exact:true}).fill('24');
  await page.getByRole('combobox').selectOption('second');
  await page.getByRole('button',{name:'Check changed case',exact:true}).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('atom-planetarium.smes.v1')!).lessons[0].passed)).toBe(true);
  await page.getByRole('textbox',{name:'Reflection notes',exact:true}).fill('Energy is the area under power.');
  await page.reload();
  await expect(page.getByRole('textbox',{name:'Your prediction',exact:true})).toHaveValue('Twice as long needs twice the energy.');
  await expect(page.getByRole('textbox',{name:'Reflection notes',exact:true})).toHaveValue('Energy is the area under power.');
});
