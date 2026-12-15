import {test,expect} from '@playwright/test';
const key='fg-test-inventory-appearance';
const appearance=p=>p.locator('#appearance');
const toggle=p=>p.locator('#themeToggle');
const theme=p=>p.locator('html');

test('Order-style header toggle is a single compact touch target in both themes',async({page},info)=>{
 await page.emulateMedia({colorScheme:'light'});
 await page.goto('/');
 for(const [width,height] of [[320,667],[375,667],[390,844],[430,932],[844,390]]){
  await page.setViewportSize({width,height});
  await expect(page.locator('header select')).toHaveCount(0);
  await expect(page.locator('header #themeToggle')).toHaveCount(1);
  const layout=await page.evaluate(()=>{const b=document.querySelector('#themeToggle'),r=b.getBoundingClientRect(),h=document.querySelector('header').getBoundingClientRect(),label=document.querySelector('.brand-row>div:not(.app-mark)').getBoundingClientRect(),css=getComputedStyle(b);return {width:r.width,height:r.height,right:r.right,headerRight:h.right,top:r.top,bottom:r.bottom,headerBottom:h.bottom,labelRight:label.right,left:r.left,radius:css.borderRadius,bg:css.backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth}});
  expect(layout.width).toBe(44);expect(layout.height).toBe(44);expect(layout.right).toBeLessThan(layout.headerRight);expect(layout.bottom).toBeLessThan(layout.headerBottom);expect(layout.labelRight).toBeLessThan(layout.left);expect(layout.radius).toBe('12px');expect(layout.overflow).toBe(false);
  expect(layout.bg).toBe('rgb(241, 242, 245)');
  await expect(toggle(page)).toHaveText('☾');await expect(toggle(page)).toHaveAccessibleName('Switch to dark mode');
  await toggle(page).click();await expect(theme(page)).toHaveAttribute('data-theme','dark');await expect(toggle(page)).toHaveText('☀');await expect(toggle(page)).toHaveAccessibleName('Switch to light mode');
  expect(await toggle(page).evaluate(b=>getComputedStyle(b).backgroundColor)).toBe('rgb(37, 41, 49)');
  if(width===390)await info.attach('header-dark',{body:await page.screenshot(),contentType:'image/png'});
  await toggle(page).click();await expect(theme(page)).toHaveAttribute('data-theme','light');
  if(width===390)await info.attach('header-light',{body:await page.screenshot(),contentType:'image/png'});
 }
});
test('existing explicit light and dark preferences load and toggle without changing inventory',async({page})=>{
 await page.emulateMedia({colorScheme:'dark'});await page.goto('/');
 await page.locator('#weight').fill('14.8');
 const before=await page.evaluate(()=>localStorage.getItem('fg-test-inventory-v1'));
 await page.evaluate(k=>localStorage.setItem(k,'light'),key);await page.reload();await expect(theme(page)).toHaveAttribute('data-theme','light');await expect(toggle(page)).toHaveText('☾');
 await toggle(page).click();await expect(theme(page)).toHaveAttribute('data-theme','dark');expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('dark');
 await page.reload();await expect(toggle(page)).toHaveText('☀');await expect(page.locator('#result')).toHaveText('100 EA');
 expect(await page.evaluate(()=>localStorage.getItem('fg-test-inventory-v1'))).toBe(before);
});
test('System preference is retained; switching from it makes an explicit choice',async({page})=>{
 await page.emulateMedia({colorScheme:'light'});await page.goto('/');
 await page.evaluate(k=>localStorage.setItem(k,'system'),key);await page.reload();await expect(theme(page)).toHaveAttribute('data-theme','light');
 await page.emulateMedia({colorScheme:'dark'});await expect(theme(page)).toHaveAttribute('data-theme','dark');await expect(toggle(page)).toHaveText('☀');
 await toggle(page).click();await expect(theme(page)).toHaveAttribute('data-theme','light');expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('light');
 await page.locator('#appearancePreferences summary').click();await expect(appearance(page)).toBeVisible();await expect(appearance(page)).toHaveValue('light');await appearance(page).selectOption('system');
 await expect(theme(page)).toHaveAttribute('data-theme','dark');await expect(toggle(page)).toHaveText('☀');expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('system');
 await page.emulateMedia({colorScheme:'light'});await expect(theme(page)).toHaveAttribute('data-theme','light');await page.reload();await expect(theme(page)).toHaveAttribute('data-theme','light');await expect(toggle(page)).toHaveText('☾');
});
test('theme button works with keyboard and across navigation destinations',async({page})=>{
 await page.emulateMedia({colorScheme:'light'});await page.goto('/');
 await toggle(page).focus();await page.keyboard.press('Enter');await expect(theme(page)).toHaveAttribute('data-theme','dark');await expect(toggle(page)).toBeFocused();
 await page.keyboard.press('Space');await expect(theme(page)).toHaveAttribute('data-theme','light');
 await page.locator('#historyTab').click();await expect(toggle(page)).toBeVisible();await toggle(page).click();await expect(theme(page)).toHaveAttribute('data-theme','dark');await expect(page.locator('#history')).toBeVisible();
 await page.locator('#managerTab').click();await expect(toggle(page)).toBeVisible();await expect(page.locator('#manager')).toBeVisible();await page.locator('#quickNav').click();await expect(toggle(page)).toBeHidden();await expect(theme(page)).toHaveAttribute('data-theme','dark');await page.locator('#quickExit').click();await expect(toggle(page)).toBeVisible();await expect(toggle(page)).toHaveText('☀');
});
