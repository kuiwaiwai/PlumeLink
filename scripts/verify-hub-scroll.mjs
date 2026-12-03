import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
export async function verifyHubScroll(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),canvas=hub.locator('.hub-canvas'),tiles=hub.locator('.hub-preview-widget');
 const button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1120,height:1200});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const template=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document));
 for(const [count,large] of [[1,false],[32,false],[2,true]])for(const compact of [true,false]){
  const doc=structuredClone(template),p=doc.pages[0];doc.pages=[p];delete doc.backup;doc.mode='separate';if(compact)p.compact=true;else delete p.compact;
  p.widgets=Array.from({length:count},(_,i)=>({...p.widgets[3],id:(i+1).toString(16).padStart(16,'0'),kind:'metric',title:'Fit '+i,size:large?'4x4':'1x1',x:0,y:0,options:{variant:'metric-value'}}));
  p.portrait=p.widgets.map((w,i)=>({id:w.id,size:w.size,x:large?0:i%4,y:large?i*4:Math.floor(i/4)}));
  p.landscape=p.widgets.map((w,i)=>({id:w.id,size:w.size,x:large?i*4:i%8,y:large?0:Math.floor(i/8)}));
  await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.locator('.hub-text-toggle').click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);await button('保存并同步').click();
  for(const device of ['phone','tall','tablet'])for(const wide of [false,true]){
   await hub.getByLabel('预览尺寸',{exact:true}).selectOption(device);await button(wide?'横屏 8×4':'竖屏 4×8').click();
   assert(await canvas.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1),'board has an unexpected scroll range');
   assert(await tiles.evaluateAll(els=>{const c=els[0].closest('.hub-canvas').getBoundingClientRect();return els.every(el=>{const r=el.getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1;});}),'widget is outside the board');
   await canvas.evaluate(el=>{el.scrollTop=10000;el.scrollLeft=10000;});assert.deepEqual(await canvas.evaluate(el=>[el.scrollLeft,el.scrollTop]),[0,0]);
  }
  checks.push(`${compact?'compact':'fixed'}-${count}-${large?'large':'small'}-widgets-fit-both-orientations-in-three-device-previews-without-scroll`);
 }
 await page.screenshot({path:join(output,'fitted-canvas-final.png'),fullPage:true});return checks;
}
