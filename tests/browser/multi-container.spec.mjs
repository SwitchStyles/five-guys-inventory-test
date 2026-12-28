import {test,expect} from '@playwright/test';
const result=(page,value)=>expect(page.locator('#result')).toHaveText(value);
const entry=(page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('fg-test-inventory-v1')).entries[0]);
const add=(page)=>page.locator('#addContainer').click();
test.beforeEach(async({page})=>{await page.goto('/')});
test('standard running total, no duplicate taps, extra once, and undo',async({page})=>{
 await expect(page.locator('#addContainer')).toBeDisabled();
 await page.locator('#weight').fill('23.9');await result(page,'252 EA');await add(page);
 await expect(page.locator('#weight')).toHaveValue('');await expect(page.locator('#addContainer')).toBeDisabled();await result(page,'252 EA');
 await expect(page.locator('#containerSummary')).toContainText('1 added');
 await page.locator('#weight').fill('20.8');await result(page,'452 EA');
 await page.locator('#extra').fill('10');await result(page,'462 EA');await add(page);await result(page,'462 EA');
 await expect(page.locator('#containerSummary')).toContainText('2 added');await page.locator('#containerSummary').click();
 await expect(page.locator('#containerRows')).toContainText('23.9 oz − 8.8 oz tare');
 await page.locator('#undoContainer').click();await expect(page.locator('#weight')).toHaveValue('20.8');await result(page,'462 EA');
 await page.locator('#containerSummary').click(); // if still open after undo, close; reopen below if necessary
 if(!(await page.locator('#containerDetails').evaluate(e=>e.open)))await page.locator('#containerSummary').click();
 page.once('dialog',d=>d.accept());await page.locator('#undoContainer').click();await result(page,'210 EA');
 await expect(page.locator('#weight')).toHaveValue('20.8');await expect(page.locator('#containerDetails')).toBeHidden();
});
test('all eligible controls follow actual tare and preserve positions',async({page})=>{
 const items=await page.evaluate(()=>data.map((d,i)=>({i,eligible:d[2]>0})));
 for(const {i,eligible} of items){await page.evaluate(i=>select(i),i);if(eligible)await expect(page.locator('#addContainer')).toBeVisible();else await expect(page.locator('#addContainer')).toBeHidden()}
 await page.evaluate(()=>{select(9);state.altTares[9]=null});await page.locator('#boxType').selectOption('without');await expect(page.locator('#addContainer')).toBeHidden();
 await page.locator('#boxType').selectOption('with');await expect(page.locator('#addContainer')).toBeVisible();
});
test('persistence, item isolation, mode switching, history and backup',async({page})=>{
 await page.locator('#weight').fill('23.9');await add(page);await page.locator('#extra').fill('10');
 const saved=await entry(page);expect(saved.containers).toHaveLength(1);
 await page.locator('#next').click();await result(page,'—');await expect(page.locator('#containerDetails')).toBeHidden();
 await page.locator('#prev').click();await result(page,'262 EA');
 await page.locator('#quickStart').click();await result(page,'262 EA');await page.reload();await expect(page.locator('#quickPanel')).toBeVisible();await result(page,'262 EA');
 await page.locator('#quickExit').click();await result(page,'262 EA');expect(await entry(page)).toEqual(saved);
 page.once('dialog',d=>d.accept());await page.locator('#archive').click();
 expect(await page.evaluate(()=>state.history[0].items[0].quantity)).toBe(262);
 expect(await page.evaluate(()=>state.history[0].items[0].containers.length)).toBe(1);
 const dl=page.waitForEvent('download');await page.locator('#backup').click();const download=await dl;
 const path=await download.path();page.once('dialog',d=>d.dismiss());await page.locator('#clear').click();await result(page,'262 EA');
 page.once('dialog',d=>d.accept());await page.locator('#clear').click();await result(page,'—');
 page.once('dialog',d=>d.accept());await page.locator('#file').setInputFiles(path);await result(page,'262 EA');expect(await entry(page)).toEqual(saved);
 await page.locator('#historyTab').click();await page.locator('#history summary').filter({hasText:/counted/}).first().click();await expect(page.locator('#history')).toContainText('21 oz Lids: 262 EA');
});
test('invalid partial input remains pending and malformed backup is rejected',async({page})=>{
 await page.locator('#weight').fill('23.9');await add(page);await page.locator('#weight').fill('8');
 await result(page,'—');await expect(page.locator('#copy')).toBeDisabled();await expect(page.locator('#addContainer')).toBeDisabled();
 const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('fg-test-inventory-v1')));
 const bad=structuredClone(original);bad.entries[0].containers[0].tareOz=-1;
 await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
 await expect(page.locator('#notice')).toHaveText('Invalid backup file.');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('fg-test-inventory-v1')))).toEqual(original);
 await page.locator('#weight').fill('');await result(page,'252 EA');
 page.once('dialog',d=>d.accept());await page.locator('#reset').click();await result(page,'—');expect((await entry(page)).containers).toBeUndefined();
});
test('offline multi-container count and compact mobile layout',async({page,context})=>{
 await page.setViewportSize({width:375,height:667});await page.locator('#quickStart').click();
 await page.locator('#weight').fill('23.9');await add(page);
 await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready});
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();await result(page,'252 EA');
 await page.locator('#weight').fill('20.8');await result(page,'452 EA');
 await page.evaluate(()=>{Object.defineProperty(window,'visualViewport',{configurable:true,value:{height:400,width:375,offsetTop:0,offsetLeft:0,scale:1}});qkeyboardLayout();window.scrollTo(0,0)});
 await expect(page.locator('body')).toHaveClass(/compact-entry/);
 const rects=await page.evaluate(()=>['name','addContainer','result','weight','extra','copy','prev','next'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,x:r.x,y:r.y,w:r.width,h:r.height}}));
 for(const r of rects){expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.w).toBeLessThanOrEqual(375);expect(r.y+r.h).toBeLessThanOrEqual(400)}
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];expect(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y),a.id+' overlaps '+b.id).toBe(false)}
 await add(page);await result(page,'452 EA');await context.setOffline(false);
});
test('Quick Count copies the accumulated total before advancing',async({page})=>{
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=t}}}));
 await page.locator('#quickStart').click();expect(await page.locator('#addContainer').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(24);await page.locator('#weight').fill('23.9');await add(page);
 await expect(page.locator('#weight')).toBeFocused();await page.locator('#weight').fill('20.8');await page.locator('#extra').fill('10');await result(page,'462 EA');
 await page.locator('#copy').click();await expect(page.locator('#name')).toHaveText('32 oz Lids');
 expect(await page.evaluate(()=>window.copied)).toBe('462');await page.locator('#prev').click();await result(page,'462 EA');
});
