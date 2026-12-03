import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubCommonScale(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),props=hub.locator('.hub-properties'),button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1120,height:1100});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const doc=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document)),p=doc.pages[0];doc.pages=[p];delete doc.backup;doc.mode='separate';p.compact=true;
 p.widgets=[p.widgets[0],p.widgets[1],p.widgets[2],p.widgets[4],p.widgets[5],p.widgets[7],{...p.widgets[0],id:'fedcba0987654321',title:'Pet',kind:'pet',options:{variant:'pet-companion'}}];
 const coords=[[0,0,'2x2'],[2,0,'2x2'],[0,2,'4x2'],[2,4,'1x2'],[3,4,'1x2'],[0,4,'2x2'],[0,6,'4x2']];
 p.portrait=p.widgets.map((w,i)=>({id:w.id,x:coords[i][0],y:coords[i][1],size:coords[i][2]}));
 p.landscape=p.portrait.map(w=>{const [width,height]=w.size.split('x').map(Number);return {id:w.id,x:w.y,y:4-w.x-width,size:height+'x'+width};});
 p.widgets=p.widgets.map((w,i)=>({...w,title:'Scale card '+i,...p.landscape[i]}));
 await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.locator('.hub-text-toggle').click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);await button('保存并同步').click();
 const planId=await hub.getByLabel('方案',{exact:true}).inputValue(),tiles=hub.locator('.hub-preview-widget');
 const plan=()=>page.evaluate(id=>structuredClone(window.__hubLibrary.plans.find(plan=>plan.id===id)),planId);
 const sizes=()=>tiles.evaluateAll(elements=>elements.map(el=>{const b=el.getBoundingClientRect();return {width:b.width,height:b.height,scale:el.querySelector('.hub-widget-design').style.transform};}));
 function same(before,after,except=-1){before.forEach((b,i)=>{if(i===except)return;assert(Math.abs(b.width-after[i].width)<.1&&Math.abs(b.height-after[i].height)<.1,'move changed the dimensions of card '+i);assert.equal(after[i].scale,b.scale,'move changed the content scale of card '+i);});}
 for(const device of ['phone','tall','tablet'])for(const wide of [false,true]){
  await hub.getByLabel('预览尺寸',{exact:true}).selectOption(device);await button(wide?'横屏 8×4':'竖屏 4×8').click();await tiles.nth(3).click();
  const clipped=await tiles.evaluateAll(els=>{const c=els[0].closest('.hub-canvas').getBoundingClientRect();return els.some(el=>{const r=el.getBoundingClientRect();return r.left<c.left-1||r.right>c.right+1||r.top<c.top-1||r.bottom>c.bottom+1;});});assert(!clipped,'cards exceed the preview viewport');
  assert(await hub.locator('.hub-canvas').evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1),'board has an unexpected scroll range');
  const baseline=await sizes(),from=await tiles.nth(3).boundingBox(),to=await tiles.nth(2).boundingBox();
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:8});
  await expect(hub.locator('.hub-drop-target')).toBeVisible();await expect(hub.locator('.hub-drop-target')).not.toHaveClass(/blocked/);await page.mouse.up();same(baseline,await sizes());
  await button('保存并同步').click();const moved=await plan(),placements=wide?moved.document.pages[0].landscape:moved.document.pages[0].portrait;
  same(baseline,await sizes());for(const [i,w] of placements.entries()){const [columns,rows]=w.size.split('x').map(Number),b=(await sizes())[i],design=await tiles.nth(i).evaluate(el=>{const d=el.querySelector('.hub-widget-design');return {width:parseFloat(d.style.width),height:parseFloat(d.style.height)};}),logicalGap=columns>1?(design.width-columns*100)/(columns-1):rows>1?(design.height-rows*100)/(rows-1):0,gap=logicalGap*b.width/design.width;assert(Math.abs((b.width+gap)/columns-(b.height+gap)/rows)<.15,'widget lost grid spans');}assert.equal(new Set((await sizes()).map(b=>b.scale)).size,1,'content scale differs between widgets');
  await page.screenshot({path:join(output,`common-scale-${device}-${wide?'landscape':'portrait'}.png`),fullPage:true});
  await props.getByLabel('组件尺寸',{exact:true}).selectOption('1x1');same(baseline,await sizes(),3);await button('撤销修改').click();same(baseline,await sizes());
  await button('撤销修改').click();same(baseline,await sizes());await button('保存并同步').click();
 }
 checks.push('mixed-size-full-board-keeps-every-widget-dimension-and-content-scale-after-dropping-saving-resizing-and-undo-in-six-viewports');
 await hub.getByLabel('预览尺寸',{exact:true}).selectOption('phone');await button('竖屏 4×8').click();
 const original=await plan();await writeFile(join(output,'common-scale-before.json'),JSON.stringify({version:1,revision:0,plans:[original]}));
 const baseline=await sizes(),a=await tiles.nth(3).boundingBox(),b=await tiles.nth(2).boundingBox();await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:5});await page.mouse.up();same(baseline,await sizes());await button('保存并同步').click();
 await writeFile(join(output,'common-scale-after.json'),JSON.stringify({version:1,revision:0,plans:[await plan()]}));checks.push('saved-before-and-after-layouts-retain-size-fields-for-native-sync-verification');
 const mixed=structuredClone(original.document),mp=mixed.pages[0],template=mp.widgets[0];mixed.pages=[mp];delete mixed.backup;
 const specifications=[['system','system-split',0,0,'2x2'],['pet','pet-stage',2,0,'3x4'],['metric','metric-spark',5,0,'2x2'],['volume','volume-column',7,0,'1x2'],['launcher','launch-grid',0,2,'2x2'],['action','action-keys',5,2,'2x2'],['metric','metric-value',7,2,'1x2']];
 mp.widgets=specifications.map(([kind,variant,x,y,size],i)=>({...template,id:(i+1).toString(16).padStart(16,'0'),kind,title:'Aligned '+kind,size,x,y,showLabel:true,presentation:kind==='metric'&&i===2?'history':'value',steps:kind==='action'?[{command:{type:'desktop'},delay:0}]:[],options:{variant,followBoardColors:true}}));
 mp.landscape=mp.widgets.map(w=>({id:w.id,size:w.size,x:w.x,y:w.y}));mp.portrait=mp.widgets.map(w=>{const [wcols,wrows]=w.size.split('x').map(Number);return {id:w.id,size:wrows+'x'+wcols,x:4-w.y-wrows,y:w.x};});mp.compact=true;
 mixed.appearances={portrait:{preset:'paper',density:'standard',gap:8},landscape:{preset:'paper',density:'standard',gap:8}};delete mixed.appearance;
 await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.locator('.hub-text-toggle').click();await dialog.getByRole('textbox').fill(JSON.stringify(mixed));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);await button('保存并同步').click();
 const alignedId=await hub.getByLabel('方案',{exact:true}).inputValue(),saved=await page.evaluate(id=>structuredClone(window.__hubLibrary.plans.find(plan=>plan.id===id)),alignedId);await writeFile(join(output,'large-aligned-plan.json'),JSON.stringify(saved));
 for(const device of ['phone','tall','tablet'])for(const wide of [false,true]){
  await hub.getByLabel('预览尺寸',{exact:true}).selectOption(device);await button(wide?'横屏 8×4':'竖屏 4×8').click();
  const rects=await tiles.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};})),[small,large,,,,]=rects,last=rects[4];
  if(wide){assert(Math.abs(large.top-small.top)<1);assert(Math.abs(large.bottom-last.bottom)<1);assert(Math.abs((large.left-small.right)-(rects[2].left-large.right))<1);}
  else{assert(Math.abs(large.right-small.right)<1);assert(Math.abs(large.left-last.left)<1);assert(Math.abs((large.top-last.bottom)-(rects[2].top-large.bottom))<1);}
  assert.equal(new Set((await sizes()).map(b=>b.scale)).size,1);await page.screenshot({path:join(output,`large-aligned-${device}-${wide?'landscape':'portrait'}.png`),fullPage:true});
 }
 checks.push('three-by-four-card-aligns-with-stacked-two-by-two-cards-and-all-content-shares-one-scale-in-six-viewports');
 return checks;
}
