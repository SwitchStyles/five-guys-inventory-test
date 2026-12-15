import {test,expect} from '@playwright/test';
const nav=p=>p.locator('#bottomNav');
const key='fg-test-inventory-v1';
test.beforeEach(async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/')});
test('bottom navigation exposes four destinations and preserves count, tare, and history',async({page})=>{
 const n=nav(page);await expect(n.getByRole('button')).toHaveCount(4);
 await expect(n.locator('[aria-current=page]')).toHaveAttribute('id','calcTab');
 await page.locator('#weight').fill('14.8');await expect(page.locator('#result')).toHaveText('100 EA');
 const before=await page.evaluate(k=>localStorage.getItem(k),key);
 await n.getByRole('button',{name:'History',exact:true}).click();await expect(page.locator('#history')).toBeVisible();await expect(n.locator('[aria-current=page]')).toHaveAttribute('id','historyTab');
 await n.getByRole('button',{name:'Calibration',exact:true}).click();await expect(page.locator('#manager')).toBeVisible();await expect(n.locator('[aria-current=page]')).toHaveAttribute('id','managerTab');
 await n.getByRole('button',{name:'Standard',exact:true}).click();await expect(page.locator('#result')).toHaveText('100 EA');
 expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(before);
 await page.locator('#resultsTab').click();await expect(page.locator('#results')).toBeVisible();await expect(n.locator('[aria-current=page]')).toHaveAttribute('id','calcTab');
 await n.getByRole('button',{name:'Quick Count',exact:true}).click();await expect(page.locator('#quickPanel')).toBeVisible();await expect(n.locator('[aria-current=page]')).toHaveAttribute('id','quickNav');await expect(page.locator('#result')).toHaveText('100 EA');
 await n.getByRole('button',{name:'Standard',exact:true}).click();await expect(page.locator('#quickPanel')).toBeHidden();await expect(page.locator('#result')).toHaveText('100 EA');
});
for(const mode of ['light','dark'])test('Modern Professional '+mode+' tokens and active navigation remain legible',async({page},info)=>{
 if(await page.locator('html').getAttribute('data-theme')===mode)await page.locator('#themeToggle').click();await page.locator('#themeToggle').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme',mode);
 const colors=await page.evaluate(()=>{const nodes=['body','header','#calc','#countResult','#bottomNav','#calcTab'];return nodes.map(s=>{const c=getComputedStyle(document.querySelector(s));return [c.backgroundColor,c.color,c.borderRadius]})});
 expect(colors[0][0]).toBe(mode==='light'?'rgb(245, 246, 248)':'rgb(16, 18, 22)');
 expect(colors[1][0]).toBe(mode==='light'?'rgb(255, 255, 255)':'rgb(26, 29, 35)');
 expect(colors[2][0]).toBe(colors[1][0]);expect(colors[3][0]).not.toBe(colors[2][0]);expect(colors[4][0]).toBe(colors[1][0]);expect(colors[5][1]).toBe(mode==='light'?'rgb(179, 22, 41)':'rgb(255, 129, 144)');
 await info.attach('inventory-'+mode,{body:await page.screenshot(),contentType:'image/png'});
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme',mode);
});
test('navigation fits narrow iPhone, landscape and desktop without covering the final control',async({page})=>{
 for(const [width,height] of [[320,667],[375,667],[390,844],[430,932],[844,390],[1024,768]]){
  await page.setViewportSize({width,height});
  for(const id of ['calcTab','historyTab','managerTab']){
   await page.locator('#'+id).click();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   const buttons=await nav(page).locator('button').all();let end=0;
   for(const b of buttons){const box=await b.boundingBox();expect(box.x).toBeGreaterThanOrEqual(end-1);expect(box.x+box.width).toBeLessThanOrEqual(width+1);expect(box.height).toBeGreaterThanOrEqual(44);end=box.x+box.width}
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   expect(await page.evaluate(()=>document.querySelector('#buildFooter').getBoundingClientRect().bottom<=document.querySelector('#bottomNav').getBoundingClientRect().top+1)).toBe(true);
  }
 }
});
test('Quick Count bottom navigation disappears during keyboard compression and reappears without losing focus',async({page})=>{
 await page.locator('#quickNav').click();await page.locator('#weight').fill('14.8');
 await page.evaluate(()=>{Object.defineProperty(window,'visualViewport',{configurable:true,value:{height:460,width:390,offsetTop:0,offsetLeft:0,scale:1}});qkeyboardLayout();updateKeyboardNav()});
 await expect(nav(page)).toBeHidden();await expect(page.locator('#weight')).toBeFocused();
 await page.locator('#next').click();await expect(page.locator('#weight')).toBeFocused();await expect(page.locator('#name')).toHaveText('32 oz Lids');await expect(nav(page)).toBeHidden();
 await page.evaluate(()=>{visualViewport.height=844;qkeyboardLayout();updateKeyboardNav()});await expect(nav(page)).toBeVisible();await expect(nav(page).locator('[aria-current=page]')).toHaveAttribute('id','quickNav');
});
test('keyboard can activate bottom destinations with accessible focus and no page exceptions',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.locator('#historyTab').focus();await page.keyboard.press('Enter');await expect(page.locator('#history')).toBeVisible();await expect(page.locator('#historyTab')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('#managerTab')).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('#manager')).toBeVisible();expect(errors).toEqual([]);
});
