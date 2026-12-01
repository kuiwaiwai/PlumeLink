import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
export async function verifyHubScroll(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),props=hub.locator('.hub-properties'),canvas=hub.locator('.hub-canvas'),tiles=hub.locator('.hub-preview-widget');
 const button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1120,height:1200});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const template=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document));
 async function fixture(count,large=false){
  const doc=structuredClone(template),p=doc.pages[0];doc.pages=[p];delete doc.backup;doc.mode='separate';p.compact=true;
  p.widgets=Array.from({length:count},(_,i)=>({...p.widgets[3],id:(i+1).toString(16).padStart(16,'0'),kind:'metric',title:'Scroll '+i,size:large?'4x4':'1x1',x:0,y:0,options:{variant:'metric-value'}}));
  p.portrait=p.widgets.map((w,i)=>({id:w.id,size:w.size,x:large?0:i%4,y:large?i*4:Math.floor(i/4)}));p.landscape=[];
  await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);await hub.getByLabel('预览尺寸',{exact:true}).selectOption('tablet');await button('保存并同步').click();
  assert(await canvas.evaluate(el=>el.scrollHeight>el.clientHeight+100),'fixture must overflow its viewport');
 }
 const settled=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const scroll=async value=>{await canvas.evaluate((el,value)=>el.scrollTop=value,value);await settled();};
 await fixture(32);await scroll(10000);
 let source=await tiles.nth(24).boundingBox(),target=await tiles.nth(28).boundingBox(),bounds=await canvas.boundingBox();
 for(const rect of [source,target])assert(rect.y>=bounds.y&&rect.y+rect.height<=bounds.y+bounds.height+1,'test card must be visible');
 const before=await tiles.evaluateAll(els=>els.map(el=>{const b=el.getBoundingClientRect();return [b.width,b.height];}));
 await page.mouse.move(source.x+source.width/2,source.y+source.height/2);await page.mouse.down();await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:5});await expect(hub.locator('.hub-drop-target')).not.toHaveClass(/blocked/);await page.mouse.up();
 await expect(tiles.nth(24)).toHaveCSS('grid-row-start','8');const after=await tiles.evaluateAll(els=>els.map(el=>{const b=el.getBoundingClientRect();return [b.width,b.height];}));before.forEach((dimensions,i)=>dimensions.forEach((value,axis)=>assert(Math.abs(value-after[i][axis])<.1,'scrolled move changed card dimensions')));await button('撤销修改').click();await expect(tiles.nth(24)).toHaveCSS('grid-row-start','7');
 checks.push('drag-on-a-scrolled-tablet-canvas-targets-the-visible-row-and-preserves-all-widget-dimensions');
 await scroll(0);source=await tiles.nth(16).boundingBox();await page.mouse.move(source.x+source.width/2,source.y+source.height/2);await page.mouse.down();await page.mouse.move(source.x+source.width/2+8,source.y+source.height/2);await expect(hub.locator('.hub-drop-target')).toBeVisible();
 const oldTop=await hub.locator('.hub-drop-target').evaluate(el=>parseFloat(el.style.top));await scroll(200);
 await expect.poll(()=>hub.locator('.hub-drop-target').evaluate(el=>parseFloat(el.style.top))).toBeGreaterThan(oldTop+50);await page.mouse.up();await expect(tiles.nth(16)).toHaveCSS('grid-row-start','6');await button('撤销修改').click();
 checks.push('scrolling-during-drag-updates-the-drop-outline-without-a-new-pointer-move');
 await fixture(30);await scroll(0);await tiles.nth(20).click();await scroll(0);
 let handle=await tiles.nth(20).locator('.hub-resize').boundingBox();await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2+8);await expect(hub.locator('.hub-drop-target b')).toHaveText('1 × 1');await scroll(200);await expect(hub.locator('.hub-drop-target b')).toHaveText('1 × 2');await expect(hub.locator('.hub-drop-target')).not.toHaveClass(/blocked/);await page.mouse.up();await expect(props.getByLabel('组件尺寸',{exact:true})).toHaveValue('1x2');await button('撤销修改').click();
 checks.push('scroll-assisted-resize-includes-content-movement-and-remains-one-undo-step');
 const size=props.getByLabel('组件尺寸',{exact:true});await size.evaluate(el=>{el.add(new Option('invalid','9x9'));el.value='9x9';el.dispatchEvent(new Event('change',{bubbles:true}));});await expect(size).toHaveValue('1x1');
 checks.push('invalid-size-events-recover-the-current-shape-without-a-render-exception');
 await fixture(2,true);await scroll(10000);source=await tiles.first().boundingBox();bounds=await canvas.boundingBox();assert(source.y<bounds.y&&source.y+source.height>bounds.y,'test card must be partially clipped');
 const originalScroll=await canvas.evaluate(el=>el.scrollTop),y=(Math.max(source.y,bounds.y+10)+Math.min(source.y+source.height,bounds.y+bounds.height-10))/2;
 await page.mouse.move(source.x+source.width/2,y);await page.mouse.down();await settled();assert.equal(await canvas.evaluate(el=>el.scrollTop),originalScroll,'pointer focus scrolled the canvas');await page.keyboard.press('Escape');await page.mouse.up();
 checks.push('pressing-a-partially-visible-widget-does-not-scroll-or-start-an-unrequested-move');
 await page.screenshot({path:join(output,'scrolled-canvas-final.png'),fullPage:true});return checks;
}
