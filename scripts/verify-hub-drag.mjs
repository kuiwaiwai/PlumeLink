import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubDrag(page,output){
 const hub=page.locator('.hub-workspace'),checks=[];
 await page.setViewportSize({width:1120,height:1000});
 await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 const button=name=>hub.getByRole('button',{name,exact:true});
 await button('新建方案').first().click();await button('保存并同步').click();
 const doc=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document));
 const p=doc.pages[0];doc.pages=[p];p.compact=true;p.widgets=p.widgets.slice(0,3).map(w=>({...w,size:'2x2',x:0,y:0}));
 p.portrait=p.widgets.map((w,i)=>({id:w.id,size:'2x2',x:i===1?2:0,y:i===2?6:0}));
 p.landscape=p.widgets.map((w,i)=>({id:w.id,size:'2x2',x:i===1?2:i===2?6:0,y:i===2?2:0}));
 await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();
 const dialog=page.getByRole('dialog');await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();
 const tiles=hub.locator('.hub-preview-widget'),canvas=hub.locator('.hub-canvas');
 const geometry=()=>tiles.evaluateAll(elements=>elements.map(el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,transform:el.querySelector('.hub-widget-design').style.transform};}));
 const unchanged=(before,after)=>before.forEach((box,i)=>{for(const key of ['x','y','width','height'])assert(Math.abs(box[key]-after[i][key])<.6,`card ${i} ${key}: ${box[key]} → ${after[i][key]}`);assert.equal(box.transform,after[i].transform);});
 for(const device of ['phone','tall','tablet'])for(const wide of [false,true]){
  await hub.getByLabel('预览尺寸',{exact:true}).selectOption(device);await button(wide?'横屏 8×4':'竖屏 4×8').click();
  const before=await geometry(),origin=before[0],from={x:origin.x+origin.width*.6,y:origin.y+origin.height*.6};
  const board=await canvas.boundingBox(),top=Math.min(...before.map(b=>b.y)),bottom=Math.max(...before.map(b=>b.y+b.height));
  if(bottom-top<board.height-18)assert(Math.abs((top-board.y)-(board.y+board.height-bottom))<1.5,`${device}/${wide}: compact content is not vertically centered`);
  const toggle=hub.locator('.hub-grid-toggle'),toggleWidth=(await toggle.boundingBox()).width;
  for(let round=0;round<2;round++){
   await toggle.click();await expect(canvas).not.toHaveClass(/flow/);
   const edit=await geometry(),editBoard=await canvas.boundingBox();
   for(const key of ['x','y','width','height'])assert(Math.abs(editBoard[key]-board[key])<.6,`${device}/${wide}: mode switch moved the canvas ${key}`);
   before.forEach((box,i)=>{for(const key of ['width','height'])assert(Math.abs(box[key]-edit[i][key])<.6,`${device}/${wide}: mode switch resized widget ${i}`);assert.equal(box.transform,edit[i].transform);});
   assert(Math.abs((await toggle.boundingBox()).width-toggleWidth)<.6,'mode toggle changed toolbar width');
   await toggle.click();await expect(canvas).toHaveClass(/flow/);unchanged(before,await geometry());
  }
  await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(from.x+8,from.y,{steps:2});
  await expect(hub.locator('.hub-drop-target')).toBeVisible();await expect(canvas).toHaveClass(/flow/);unchanged(before,await geometry());
  await page.screenshot({path:join(output,`drag-stable-${device}-${wide?'landscape':'portrait'}.png`),fullPage:true});
  await page.keyboard.press('Escape');await page.mouse.up();await expect(hub.locator('.hub-drop-target')).toHaveCount(0);unchanged(before,await geometry());
 }
 checks.push('compact-drag-start-and-cancel-preserve-all-card-geometry-and-content-scale-in-six-device-orientation-combinations');
 await hub.getByLabel('预览尺寸',{exact:true}).selectOption('phone');await button('竖屏 4×8').click();
 const start=await tiles.first().boundingBox(),end=await tiles.nth(2).boundingBox();
 await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:10});await page.mouse.up();
 await expect(tiles.first()).toHaveCSS('grid-row-start','7');await button('撤销修改').click();await expect(tiles.first()).toHaveCSS('grid-row-start','1');
 checks.push('drop-onto-visible-card-targets-original-cell-across-collapsed-gaps-and-undo-restores-layout');
 await tiles.first().click();const handle=tiles.first().locator('.hub-resize'),r=await handle.boundingBox(),before=await geometry();
 await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2-8,r.y+r.height/2);
 await expect(hub.locator('.hub-drop-target')).toBeVisible();unchanged(before,await geometry());await page.keyboard.press('Escape');await page.mouse.up();
 checks.push('resize-start-does-not-switch-the-whole-board-to-fixed-grid');
 await tiles.first().focus();await page.keyboard.press('Alt+ArrowRight');await expect(canvas).toHaveClass(/flow/);await button('撤销修改').click();
 checks.push('keyboard-position-adjustment-keeps-the-current-preview-mode');
 for(const width of [760,480]){
  await page.setViewportSize({width,height:1000});await expect(canvas).toHaveClass(/flow/);
  const baseline=await geometry(),r=baseline[0];await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2+8,r.y+r.height/2);
  await expect(hub.locator('.hub-drop-target')).toBeVisible();unchanged(baseline,await geometry());await page.keyboard.press('Escape');await page.mouse.up();
 }
 checks.push('scaled-compact-preview-stays-stable-at-760-and-480-pixel-window-widths');
 await button('保存并同步').click();await writeFile(join(output,'drag-saved-library.json'),JSON.stringify(await page.evaluate(()=>window.__hubLibrary)));
 return checks;
}
