import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubManipulation(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1120,height:1600});
 await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const template=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document));
 const tiles=hub.locator('.hub-preview-widget'),canvas=hub.locator('.hub-canvas'),props=hub.locator('.hub-properties');
 async function fixture(points,compact=true,wide=false){
  const doc=structuredClone(template),p=doc.pages[0];doc.pages=[p];delete doc.backup;doc.mode='separate';if(compact)p.compact=true;else delete p.compact;
  p.widgets=points.map((point,i)=>({...structuredClone(p.widgets[0]),id:(i+1).toString(16).padStart(16,'0'),title:'Card '+i,kind:'metric',options:{variant:'metric-value'},size:point.size||'2x2',x:0,y:0}));
  const layout=points.map((point,i)=>({id:p.widgets[i].id,size:point.size||'2x2',x:point.x,y:point.y}));
  p.portrait=wide?[]:layout;p.landscape=wide?layout:[];
  await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await expect(dialog).toHaveCount(0);
  await button(wide?'横屏 8×4':'竖屏 4×8').click();await button('保存并同步').click();
  const id=await hub.getByLabel('方案',{exact:true}).inputValue();return async()=>{if(await button('保存并同步').isEnabled())await button('保存并同步').click();return page.evaluate(id=>structuredClone(window.__hubLibrary.plans.find(p=>p.id===id).document),id);};
 }
 const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
 async function startMove(index=0,target=1){const a=center(await tiles.nth(index).boundingBox()),b=center(await tiles.nth(target).boundingBox());await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:3});await expect(hub.locator('.hub-drop-target')).toBeVisible();}
 const packed=()=>Array.from({length:32},(_,i)=>({x:i%4,y:Math.floor(i/4),size:'1x1'}));
 const valid=doc=>{
  for(const p of doc.pages)for(const layout of [p.portrait,p.landscape]){
   const occupied=new Set();
   for(const w of layout){
    const [width,height]=w.size.split('x').map(Number),cols=layout===p.portrait?4:8,rows=layout===p.portrait?8:4;
    assert(w.x>=0&&w.y>=0&&w.x+width<=cols&&w.y+height<=rows);
    for(let y=w.y;y<w.y+height;y++)for(let x=w.x;x<w.x+width;x++){
     const key=x+':'+y;assert(!occupied.has(key));occupied.add(key);
    }
   }
  }
 };
 let read=await fixture([{x:0,y:0},{x:2,y:0}]),before=await read();
 await startMove();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();assert.deepEqual(await read(),before);
 checks.push('window-focus-loss-cancels-drag-without-applying-the-last-hover');
 await startMove();await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;});await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();assert.deepEqual(await read(),before);
 checks.push('hidden-editor-cancels-the-pointer-session-without-mutating-the-layout');

 await startMove();await canvas.dispatchEvent('pointercancel',{pointerId:99});await expect(hub.locator('.hub-drop-target')).toBeVisible();
 await canvas.dispatchEvent('lostpointercapture',{pointerId:99});await expect(hub.locator('.hub-drop-target')).toBeVisible();await canvas.dispatchEvent('pointercancel',{pointerId:1});await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();assert.deepEqual(await read(),before);
 checks.push('unrelated-pointer-cancellation-is-ignored-and-primary-cancellation-does-not-commit');
 await tiles.first().click();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Card 0');
 const second=center(await tiles.nth(1).boundingBox());await page.mouse.move(second.x,second.y);await page.mouse.down();await page.keyboard.press('Escape');await page.mouse.up();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Card 0');
 checks.push('escape-before-drag-threshold-suppresses-the-following-selection-click');
 await startMove();await page.mouse.move(15,15);await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();assert.deepEqual(await read(),before);
 checks.push('drop-outside-the-canvas-leaves-the-document-untouched');
 await startMove();await button('横屏 8×4').dispatchEvent('click');await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();await button('竖屏 4×8').click();assert.deepEqual(await read(),before);
 checks.push('orientation-change-cancels-the-old-pointer-session-synchronously');
 await startMove();await page.setViewportSize({width:1000,height:1600});await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();assert.deepEqual(await read(),before);await page.setViewportSize({width:1120,height:1600});
 checks.push('window-resize-cancels-drag-without-retaining-stale-scaled-coordinates');
 await tiles.first().click();await props.getByLabel('名称',{exact:true}).fill('Pending title');await startMove();await page.keyboard.press('Control+s');await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await page.mouse.up();const savedDraft=await read();assert.deepEqual(savedDraft.pages[0].portrait,before.pages[0].portrait);assert.equal(savedDraft.pages[0].widgets[0].title,'Pending title');
 checks.push('save-during-drag-saves-pending-properties-and-cancels-uncommitted-placement');
 read=await fixture([{x:0,y:0}],false);before=await read();await tiles.first().click();
 let r=await tiles.first().locator('.hub-resize').boundingBox(),c=await canvas.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(c.x+c.width+30,c.y+c.height+30,{steps:4});await expect(hub.locator('.hub-drop-target b')).toHaveText('4 × 8');await page.mouse.up();await expect(props.getByLabel('组件尺寸',{exact:true})).toHaveValue('4x8');valid(await read());await button('撤销修改').click();assert.deepEqual(await read(),before);await button('重做修改').click();await expect(props.getByLabel('组件尺寸',{exact:true})).toHaveValue('4x8');
 checks.push('resize-beyond-canvas-clamps-to-maximum-shape-and-is-one-undoable-operation');
 read=await fixture(packed(),false);before=await read();await tiles.first().click();
 r=await tiles.first().locator('.hub-resize').boundingBox();const tile=await tiles.first().boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2+tile.width+12,r.y+r.height/2+tile.height+12,{steps:3});await expect(hub.locator('.hub-drop-target')).toHaveClass(/blocked/);await page.mouse.up();assert.deepEqual(await read(),before);await expect(props.getByLabel('组件尺寸',{exact:true})).toHaveValue('1x1');
 checks.push('full-board-rejects-growth-without-moving-neighbors-or-losing-data');
 for(let i=0;i<16;i++){await startMove();await page.mouse.up();await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await expect(tiles.first()).toHaveCSS('grid-column-start',i%2?'1':'2');}
 const repeated=await read();valid(repeated);assert.equal(repeated.pages[0].widgets.length,32);assert.deepEqual(repeated.pages[0].portrait,before.pages[0].portrait);
 checks.push('sixteen-consecutive-occupied-swaps-have-no-stale-grip-duplicates-or-cumulative-drift');
 const touch=await page.context().newCDPSession(page),a=center(await tiles.first().boundingBox()),b=center(await tiles.nth(1).boundingBox());
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x,y:a.y,id:1}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:b.x,y:b.y,id:1}]});await expect(hub.locator('.hub-drop-target')).toBeVisible();await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect(hub.locator('.hub-drop-target')).toHaveCount(0);await expect(tiles.first()).toHaveCSS('grid-column-start','2');
 await button('撤销修改').click();assert.deepEqual(await read(),repeated);await touch.detach();
 checks.push('touchscreen-drag-commits-once-and-undo-restores-the-full-layout');

 await startMove();const benchmark=await canvas.evaluate(el=>{const b=el.getBoundingClientRect(),times=[];for(let i=0;i<256;i++){const t=performance.now();el.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:b.left+15+(i%4+.5)*(b.width-30)/4,clientY:b.top+15+(Math.floor(i/4)%8+.5)*(b.height-30)/8}));times.push(performance.now()-t);}times.sort((a,b)=>a-b);return {events:times.length,p95Ms:times[Math.floor(times.length*.95)],maximumMs:times.at(-1)};});await page.keyboard.press('Escape');await page.mouse.up();assert.deepEqual(await read(),repeated);assert(benchmark.p95Ms<100,'hover computation is blocking the editor');
 await writeFile(join(output,'manipulation-performance.json'),JSON.stringify(benchmark,null,2));checks.push('bounded-hover-burst-completes-without-mutation-or-blocked-interaction');
 read=await fixture([{x:2,y:0},{x:4,y:0},{x:6,y:0},{x:2,y:2}],true,true);await tiles.first().click();r=await tiles.first().locator('.hub-resize').boundingBox();const initial=await tiles.first().boundingBox();
 await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2+initial.width/2+3,r.y+r.height/2,{steps:3});await expect(hub.locator('.hub-drop-target')).not.toHaveClass(/blocked/);await expect(hub.locator('.hub-drop-target b')).toHaveText('3 × 2');const outline=await hub.locator('.hub-drop-target').boundingBox();await page.mouse.up();await expect(props.getByLabel('组件尺寸',{exact:true})).toHaveValue('3x2');const landed=await tiles.first().boundingBox();for(const key of ['x','y','width','height'])assert(Math.abs(outline[key]-landed[key])<1.5,`compact drop ${key} did not match final frame`);valid(await read());
 checks.push('compact-outline-matches-final-card-when-resizing-changes-global-fit');
 await page.screenshot({path:join(output,'manipulation-final.png'),fullPage:true});return checks;
}
